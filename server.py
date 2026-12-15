#!/usr/bin/env python3
"""
Mall Strike — Zero-dependency Python 3 asyncio HTTP + WebSocket FFA FPS Server.
Supports private rooms (code + optional password), instant hit/kill/respawn relay,
and serves static assets cleanly for localhost or Render free tier.
"""
import asyncio, base64, hashlib, json, mimetypes, os, pathlib, random, string, struct, time

ROOT = pathlib.Path(__file__).resolve().parent
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
}

rooms = {}


def ws_encode(text: str) -> bytes:
    data = text.encode("utf-8")
    n = len(data)
    if n < 126:
        return bytes([0x81, n]) + data
    if n < 65536:
        return bytes([0x81, 126]) + struct.pack("!H", n) + data
    return bytes([0x81, 127]) + struct.pack("!Q", n) + data


async def ws_read_frame(reader: asyncio.StreamReader):
    hdr = await reader.readexactly(2)
    opcode = hdr[0] & 0x0F
    masked = (hdr[1] & 0x80) != 0
    length = hdr[1] & 0x7F
    if length == 126:
        length = struct.unpack("!H", await reader.readexactly(2))[0]
    elif length == 127:
        length = struct.unpack("!Q", await reader.readexactly(8))[0]
    if length > 65536:
        raise ValueError("Frame too large")
    mask = await reader.readexactly(4) if masked else b"\x00\x00\x00\x00"
    payload = bytearray(await reader.readexactly(length))
    if masked:
        for i in range(length):
            payload[i] ^= mask[i & 3]
    return opcode, bytes(payload)


class Client:
    def __init__(self, writer: asyncio.StreamWriter):
        self.id = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
        self.writer = writer
        self.room = None
        self.name = "Operator"
        self.color = "#ef4444"
        self.kills = 0
        self.deaths = 0
        self.ready = False
        self.closed = False

    async def send(self, obj: dict):
        if self.closed:
            return
        try:
            self.writer.write(ws_encode(json.dumps(obj, separators=(",", ":"))))
            await self.writer.drain()
        except Exception:
            self.closed = True


class Room:
    def __init__(self, code: str, password: str, kill_limit: int, bot_count: int, host_id: str, weapon_mode: str = "ar"):
        self.code = code
        self.password = password
        self.kill_limit = max(5, min(50, kill_limit))
        self.bot_count = max(0, min(8, bot_count))
        self.weapon_mode = "sniper" if weapon_mode == "sniper" else "ar"
        self.host_id = host_id
        self.state = "lobby"
        self.clients = {}

    async def broadcast(self, obj: dict, exclude_id: str = None):
        dead = []
        for cid, c in list(self.clients.items()):
            if cid == exclude_id:
                continue
            await c.send(obj)
            if c.closed:
                dead.append(cid)
        for cid in dead:
            self.clients.pop(cid, None)

    def roster(self):
        return [
            {
                "id": c.id,
                "name": c.name,
                "color": c.color,
                "kills": c.kills,
                "deaths": c.deaths,
                "ready": c.ready,
            }
            for c in self.clients.values()
        ]

    def lobby_payload(self, mtype: str = "lobbyUpdate"):
        return {
            "type": mtype,
            "code": self.code,
            "hostId": self.host_id,
            "state": self.state,
            "killLimit": self.kill_limit,
            "bots": self.bot_count,
            "weaponMode": self.weapon_mode,
            "players": self.roster(),
        }

    def all_ready(self) -> bool:
        return len(self.clients) >= 1 and all(c.ready for c in self.clients.values())

    def reset_for_lobby(self):
        self.state = "lobby"
        for c in self.clients.values():
            c.kills = 0
            c.deaths = 0
            c.ready = False


def gen_code():
    for _ in range(50):
        c = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", k=4))
        if c not in rooms:
            return c
    return "MALL"


async def leave_room(client: Client):
    r = client.room
    if not r:
        return
    r.clients.pop(client.id, None)
    client.room = None
    client.ready = False
    if not r.clients:
        rooms.pop(r.code, None)
    else:
        if r.host_id == client.id:
            r.host_id = next(iter(r.clients))
        await r.broadcast({
            "type": "playerLeft",
            "id": client.id,
            "hostId": r.host_id,
            "state": r.state,
            "bots": r.bot_count,
            "killLimit": r.kill_limit,
            "players": r.roster(),
        })


async def handle_ws(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    client = Client(writer)
    await client.send({"type": "welcome", "id": client.id})
    try:
        while True:
            op, payload = await ws_read_frame(reader)
            if op == 0x8:
                break
            if op == 0x9:
                writer.write(bytes([0x8A, 0]))
                await writer.drain()
                continue
            if op != 0x1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                continue
            mtype = msg.get("type")

            if mtype == "createRoom":
                await leave_room(client)
                client.name = str(msg.get("name") or "Operator").strip()[:16] or "Operator"
                client.color = str(msg.get("color") or "#ef4444")[:12]
                client.kills = 0
                client.deaths = 0
                client.ready = False
                raw_bots = msg.get("bots")
                bot_count = 4 if raw_bots is None or raw_bots == "" else int(raw_bots)
                raw_kl = msg.get("killLimit")
                kill_limit = 20 if raw_kl is None or raw_kl == "" else int(raw_kl)
                raw_wm = str(msg.get("weaponMode") or "ar").lower()
                code = gen_code()
                r = Room(
                    code=code,
                    password=str(msg.get("password") or "")[:24],
                    kill_limit=kill_limit,
                    bot_count=bot_count,
                    host_id=client.id,
                    weapon_mode="sniper" if raw_wm == "sniper" else "ar",
                )
                r.clients[client.id] = client
                rooms[code] = r
                client.room = r
                await client.send(r.lobby_payload("roomJoined"))

            elif mtype == "joinRoom":
                await leave_room(client)
                code = str(msg.get("code") or "").strip().upper()[:4]
                pw = str(msg.get("password") or "")[:24]
                r = rooms.get(code)
                if not r:
                    await client.send({"type": "error", "message": f"Room {code} not found."})
                    continue
                if r.password and r.password != pw:
                    await client.send({"type": "error", "message": "Incorrect room password."})
                    continue
                if len(r.clients) >= 8:
                    await client.send({"type": "error", "message": "Room is full (max 8 players)."})
                    continue
                client.name = str(msg.get("name") or "Operator").strip()[:16] or "Operator"
                client.color = str(msg.get("color") or "#38bdf8")[:12]
                client.kills = 0
                client.deaths = 0
                client.ready = False
                r.clients[client.id] = client
                client.room = r
                await client.send(r.lobby_payload("roomJoined"))
                await r.broadcast(
                    {
                        "type": "playerJoined",
                        "player": {
                            "id": client.id,
                            "name": client.name,
                            "color": client.color,
                            "kills": 0,
                            "deaths": 0,
                            "ready": False,
                        },
                        "hostId": r.host_id,
                        "state": r.state,
                        "bots": r.bot_count,
                        "killLimit": r.kill_limit,
                        "weaponMode": r.weapon_mode,
                        "players": r.roster(),
                    },
                    exclude_id=client.id,
                )

            elif mtype == "setReady" and client.room:
                if client.room.state != "lobby":
                    continue
                client.ready = bool(msg.get("ready"))
                await client.room.broadcast(client.room.lobby_payload("lobbyUpdate"))

            elif mtype == "configure" and client.room:
                r = client.room
                if client.id != r.host_id or r.state != "lobby":
                    continue
                if "bots" in msg and msg["bots"] is not None:
                    r.bot_count = max(0, min(8, int(msg["bots"])))
                if "killLimit" in msg and msg["killLimit"] is not None:
                    r.kill_limit = max(5, min(50, int(msg["killLimit"])))
                if "weaponMode" in msg and msg["weaponMode"] is not None:
                    r.weapon_mode = "sniper" if str(msg["weaponMode"]).lower() == "sniper" else "ar"
                await r.broadcast(r.lobby_payload("lobbyUpdate"))

            elif mtype == "startMatch" and client.room:
                r = client.room
                if client.id != r.host_id:
                    await client.send({"type": "error", "message": "Only the host can start the match.", "fatal": False})
                    continue
                if r.state != "lobby":
                    continue
                if not r.all_ready():
                    await client.send({"type": "error", "message": "All players must be Ready before starting!", "fatal": False})
                    continue
                r.state = "playing"
                for c in r.clients.values():
                    c.kills = 0
                    c.deaths = 0
                await r.broadcast(r.lobby_payload("matchStarted"))

            elif mtype == "syncLobby" and client.room:
                await client.send(client.room.lobby_payload("lobbyUpdate"))

            elif mtype == "state" and client.room:
                msg["id"] = client.id
                await client.room.broadcast(msg, exclude_id=client.id)

            elif mtype == "shot" and client.room:
                msg["id"] = client.id
                await client.room.broadcast(msg, exclude_id=client.id)

            elif mtype == "hit" and client.room:
                target_id = msg.get("targetId")
                dmg = max(1, min(120, int(msg.get("damage") or 34)))
                hs = bool(msg.get("headshot"))
                kf = bool(msg.get("knife"))
                target = client.room.clients.get(target_id)
                if target:
                    await target.send({"type": "damaged", "fromId": client.id, "fromName": client.name, "damage": dmg, "headshot": hs, "knife": kf})

            elif mtype == "hitBot" and client.room:
                r = client.room
                host = r.clients.get(r.host_id)
                if host and host.id != client.id:
                    await host.send({
                        "type": "botDamaged",
                        "fromId": client.id,
                        "fromName": client.name,
                        "botId": str(msg.get("botId") or ""),
                        "damage": max(1, min(120, int(msg.get("damage") or 34))),
                        "headshot": bool(msg.get("headshot")),
                        "knife": bool(msg.get("knife")),
                    })

            elif mtype == "botHitPlayer" and client.room:
                r = client.room
                if client.id != r.host_id:
                    continue
                target = r.clients.get(msg.get("targetId"))
                if target:
                    await target.send({
                        "type": "damaged",
                        "fromId": str(msg.get("botId") or "bot"),
                        "fromName": str(msg.get("botName") or "Bot")[:16],
                        "damage": max(1, min(120, int(msg.get("damage") or 20))),
                        "headshot": bool(msg.get("headshot")),
                        "knife": False,
                    })

            elif mtype == "botKilled" and client.room:
                r = client.room
                if client.id != r.host_id:
                    continue
                killer_id = msg.get("killerId")
                killer = r.clients.get(killer_id)
                if killer:
                    killer.kills += 1
                await r.broadcast({
                    "type": "killFeed",
                    "killerId": killer_id,
                    "killerName": killer.name if killer else str(msg.get("killerName") or "Bot")[:16],
                    "victimId": str(msg.get("botId") or "bot"),
                    "victimName": str(msg.get("botName") or "Bot")[:16],
                    "headshot": bool(msg.get("headshot")),
                    "knife": bool(msg.get("knife")),
                    "bomber": bool(msg.get("bomber")),
                    "players": r.roster(),
                })
                if killer and killer.kills >= r.kill_limit:
                    await r.broadcast({
                        "type": "matchOver",
                        "winnerName": killer.name,
                        "winnerId": killer.id,
                        "players": r.roster(),
                    })
                    r.reset_for_lobby()

            elif mtype == "botWin" and client.room:
                r = client.room
                if client.id != r.host_id:
                    continue
                await r.broadcast({
                    "type": "matchOver",
                    "winnerName": str(msg.get("winnerName") or "AI Bot")[:16],
                    "winnerId": str(msg.get("winnerId") or "bot"),
                    "players": r.roster(),
                })
                r.reset_for_lobby()

            elif mtype == "killed" and client.room:
                r = client.room
                killer_id = msg.get("killerId")
                hs = bool(msg.get("headshot"))
                kf = bool(msg.get("knife"))
                bm = bool(msg.get("bomber"))
                client.deaths += 1
                killer = r.clients.get(killer_id)
                if killer and killer.id != client.id:
                    killer.kills += 1
                await r.broadcast({
                    "type": "killFeed",
                    "killerId": killer_id,
                    "killerName": killer.name if killer else str(msg.get("killerName") or "Bot"),
                    "victimId": client.id,
                    "victimName": client.name,
                    "headshot": hs,
                    "knife": kf,
                    "bomber": bm,
                    "players": r.roster(),
                })
                if killer and killer.kills >= r.kill_limit:
                    await r.broadcast({
                        "type": "matchOver",
                        "winnerName": killer.name,
                        "winnerId": killer.id,
                        "players": r.roster(),
                    })
                    r.reset_for_lobby()

            elif mtype == "streakUnlocked" and client.room:
                r = client.room
                tier = int(msg.get("tier") or 3)
                if tier in (3, 5, 8):
                    await r.broadcast({
                        "type": "streakUnlocked",
                        "ownerId": client.id,
                        "ownerName": client.name,
                        "tier": tier,
                    })

            elif mtype == "streakHeli" and client.room:
                r = client.room
                await r.broadcast({
                    "type": "streakHeli",
                    "heliId": str(msg.get("heliId") or f"heli-{client.id}")[:36],
                    "ownerId": client.id,
                    "ownerName": client.name,
                    "color": str(msg.get("color") or client.color)[:16],
                    "duration": max(10.0, min(40.0, float(msg.get("duration") or 26.0))),
                })

            elif mtype == "streakTurret" and client.room:
                r = client.room
                await r.broadcast({
                    "type": "streakTurret",
                    "turretId": str(msg.get("turretId") or f"tr-{client.id}")[:36],
                    "ownerId": client.id,
                    "ownerName": client.name,
                    "x": max(-17.5, min(17.5, float(msg.get("x") or 0))),
                    "y": max(0.0, min(6.0, float(msg.get("y") or 0))),
                    "z": max(-17.5, min(17.5, float(msg.get("z") or 0))),
                    "yaw": float(msg.get("yaw") or 0),
                    "color": str(msg.get("color") or client.color)[:16],
                    "duration": max(10.0, min(45.0, float(msg.get("duration") or 35.0))),
                })

            elif mtype == "streakBomber" and client.room:
                r = client.room
                await r.broadcast({
                    "type": "streakBomber",
                    "bomberId": str(msg.get("bomberId") or f"bm-{client.id}")[:36],
                    "ownerId": client.id,
                    "ownerName": client.name,
                })

            elif mtype == "streakDamage" and client.room:
                r = client.room
                stype = str(msg.get("streakType") or "")
                if stype in ("heli", "turret", "bomber"):
                    await r.broadcast({
                        "type": "streakDamage",
                        "streakType": stype,
                        "streakId": str(msg.get("streakId") or "")[:36],
                        "damage": max(1, min(120, int(msg.get("damage") or 34))),
                        "fromId": client.id,
                        "fromName": client.name,
                    })
    except Exception:
        pass
    finally:
        await leave_room(client)
        try:
            writer.close()
        except Exception:
            pass


async def handle_conn(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    try:
        req_line = await asyncio.wait_for(reader.readline(), timeout=10)
        if not req_line:
            writer.close()
            return
        parts = req_line.decode("latin-1").strip().split()
        if len(parts) < 2:
            writer.close()
            return
        method, raw_path = parts[0], parts[1]
        path = raw_path.split("?", 1)[0]
        headers = {}
        while True:
            line = await reader.readline()
            if not line or line in (b"\r\n", b"\n"):
                break
            if b":" in line:
                k, v = line.decode("latin-1").split(":", 1)
                headers[k.strip().lower()] = v.strip()

        if path == "/ws" and headers.get("upgrade", "").lower() == "websocket":
            key = headers.get("sec-websocket-key", "")
            accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
            resp = (
                "HTTP/1.1 101 Switching Protocols\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
            )
            writer.write(resp.encode())
            await writer.drain()
            await handle_ws(reader, writer)
            return

        if path == "/health":
            body = b'{"ok":true}'
            writer.write(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 11\r\n\r\n" + body)
            await writer.drain()
            writer.close()
            return

        rel = "index.html" if path == "/" else path.lstrip("/")
        fpath = (ROOT / rel).resolve()
        if not str(fpath).startswith(str(ROOT)) or not fpath.is_file():
            writer.write(b"HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\n\r\nNot Found")
            await writer.drain()
            writer.close()
            return

        data = fpath.read_bytes()
        ctype = MIME.get(fpath.suffix.lower()) or mimetypes.guess_type(str(fpath))[0] or "application/octet-stream"
        hdr = (
            f"HTTP/1.1 200 OK\r\nContent-Type: {ctype}\r\n"
            f"Content-Length: {len(data)}\r\nCache-Control: no-cache\r\n\r\n"
        )
        writer.write(hdr.encode() + (b"" if method == "HEAD" else data))
        await writer.drain()
        writer.close()
    except Exception:
        try:
            writer.close()
        except Exception:
            pass


async def main():
    port = int(os.environ.get("PORT", "8090"))
    server = await asyncio.start_server(handle_conn, "0.0.0.0", port)
    print(f"[INFO] Mall Strike FPS listening on http://0.0.0.0:{port} (ws: /ws)", flush=True)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
