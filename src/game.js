import * as THREE from './vendor/three.module.js';
import { buildMallMap, buildTrainingMap } from './mallMap.js';
import { createWeaponSystem } from './weapon.js';
import {
  streakAudio,
  createReconHelicopter,
  createSentryTurret,
  createBomberJet,
  createFallingBombMesh,
  spawnBomberExplosionFx,
  renderMinimap,
} from './killstreaks.js';

// ============================================================================
// CONSTANTS & GAME TUNING
// ============================================================================
const EYE_HEIGHT = 1.62;
const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT = 1.75;
const WALK_SPEED = 7.8;
const SPRINT_SPEED = 11.2;
const ADS_SPEED = 5.2;
const JUMP_VEL = 7.4;
const GRAVITY = -20.0;

const FOV_HIP = 78;
const FOV_ADS = 54;
const FOV_KNIFE_EXEC = 61;
const FIRE_INTERVAL = 0.08; // 750 RPM
const MAG_SIZE = 30;
const RELOAD_TIME = 1.35;

const DMG_HEAD = 100; // Instant 1-tap headshot
const DMG_BODY = 34;  // 3-shot kill
const DMG_LIMB = 25;  // 4-shot kill
const KNIFE_EXEC_RANGE = 2.65;
const KNIFE_SLASH_RANGE = 2.05;
const KNIFE_EXEC_DUR = 0.56;

const RESPAWN_TIME = 1.2;
const DUMMY_RESPAWN_TIME = 0.45;
const MAX_DECALS = 120;
const NET_STATE_INTERVAL = 0.05; // 20 Hz
const AIM_ASSIST_STRENGTH = 0.40; // Fixed 40% — cannot be raised past 40%

const SCOPES = {
  ar_reddot: { id: 'ar_reddot', weapon: 'ar', label: '1.4× RED DOT', fov: 56, sensMult: 0.72, overlay: false },
  ar_2x: { id: 'ar_2x', weapon: 'ar', label: '2× HOLO', fov: 42, sensMult: 0.56, overlay: false },
  ar_4x: { id: 'ar_4x', weapon: 'ar', label: '4× ACOG', fov: 28, sensMult: 0.38, overlay: 'acog' },
  sn_4x: { id: 'sn_4x', weapon: 'sniper', label: '4× TACTICAL', fov: 26, sensMult: 0.36, overlay: 'acog' },
  sn_8x: { id: 'sn_8x', weapon: 'sniper', label: '8× MIL-DOT', fov: 14, sensMult: 0.22, overlay: 'sniper' },
  sn_12x: { id: 'sn_12x', weapon: 'sniper', label: '12× BALLISTIC', fov: 9.5, sensMult: 0.15, overlay: 'sniper' },
};
const AR_SCOPE_ORDER = ['ar_reddot', 'ar_2x', 'ar_4x'];
const SNIPER_SCOPE_ORDER = ['sn_4x', 'sn_8x', 'sn_12x'];

let weaponMode = 'ar'; // 'ar' | 'sniper' (ONLY SNIPER MODE)
let selectedArScope = 'ar_reddot';
let selectedSniperScope = 'sn_8x';

function getWeaponStats() {
  if (weaponMode === 'sniper') {
    return {
      name: 'AWM-X BOLT SNIPER',
      magSize: 5,
      fireInterval: 1.05,
      reloadTime: 1.95,
      dmgHead: 150,
      dmgBody: 100,
      dmgLimb: 75,
    };
  }
  return {
    name: 'M4-X TACTICAL AR',
    magSize: MAG_SIZE,
    fireInterval: FIRE_INTERVAL,
    reloadTime: RELOAD_TIME,
    dmgHead: DMG_HEAD,
    dmgBody: DMG_BODY,
    dmgLimb: DMG_LIMB,
  };
}

function getActiveScope() {
  const id = weaponMode === 'sniper' ? selectedSniperScope : selectedArScope;
  return SCOPES[id] || (weaponMode === 'sniper' ? SCOPES.sn_8x : SCOPES.ar_reddot);
}

function applyWeaponAndScopeConfig() {
  const stats = getWeaponStats();
  const sc = getActiveScope();
  weapon.setWeaponMode?.(weaponMode);
  weapon.setScopeVisual?.(sc.id);
  if (DOM.hudWeaponName) DOM.hudWeaponName.textContent = stats.name;
  if (DOM.hudScopeBadge) DOM.hudScopeBadge.textContent = `${sc.label} · [C]`;
  if (DOM.scopeMagTag) DOM.scopeMagTag.textContent = sc.label;
  if (DOM.scopeOverlay) {
    DOM.scopeOverlay.classList.toggle('acog-style', sc.overlay === 'acog');
  }
}

function cycleActiveScope() {
  if (weaponMode === 'sniper') {
    const idx = SNIPER_SCOPE_ORDER.indexOf(selectedSniperScope);
    selectedSniperScope = SNIPER_SCOPE_ORDER[(idx + 1) % SNIPER_SCOPE_ORDER.length];
    if (DOM.inpSniperScope) DOM.inpSniperScope.value = selectedSniperScope;
  } else {
    const idx = AR_SCOPE_ORDER.indexOf(selectedArScope);
    selectedArScope = AR_SCOPE_ORDER[(idx + 1) % AR_SCOPE_ORDER.length];
    if (DOM.inpArScope) DOM.inpArScope.value = selectedArScope;
  }
  applyWeaponAndScopeConfig();
  const sc = getActiveScope();
  triggerKillBanner(`SCOPE: ${sc.label}`, false);
}

const BOT_CALLSIGNS = ['VIPER', 'REAPER', 'FROST', 'BLAZE', 'SPECTRE', 'KOBRA', 'HAWK', 'NOVA'];
const BOT_COLORS = ['#ef4444', '#f97316', '#a855f7', '#ec4899', '#eab308', '#14b8a6', '#f43f5e', '#84cc16'];

// ============================================================================
// DOM REFERENCES
// ============================================================================
const $ = (id) => document.getElementById(id);

const DOM = {
  canvas: $('game-canvas'),
  screenMenu: $('screen-menu'),
  screenLobby: $('screen-lobby'),
  screenGameOver: $('screen-gameover'),
  hud: $('hud'),

  inpName: $('inp-name'),
  inpColor: $('inp-color'),
  inpSens: $('inp-sens'),
  sensVal: $('sens-val'),
  inpBots: $('inp-bots'),
  botsVal: $('bots-val'),
  inpMpBots: $('inp-mp-bots'),
  mpBotsVal: $('mp-bots-val'),
  btnPlayFfa: $('btn-play-ffa'),
  btnPlaySniper: $('btn-play-sniper'),
  btnPlayTrain: $('btn-play-train'),
  inpWeaponMode: $('inp-weapon-mode'),
  inpArScope: $('inp-ar-scope'),
  inpSniperScope: $('inp-sniper-scope'),
  inpRoomCode: $('inp-room-code'),
  inpRoomPass: $('inp-room-pass'),
  btnCreateRoom: $('btn-create-room'),
  btnJoinRoom: $('btn-join-room'),
  menuStatus: $('menu-status'),

  lobbyCode: $('lobby-code'),
  lobbyCount: $('lobby-count'),
  btnLobbyCopy: $('btn-lobby-copy'),
  lobbyPlayers: $('lobby-players'),
  lobbyHostControls: $('lobby-host-controls'),
  lobbyBots: $('lobby-bots'),
  lobbyBotsVal: $('lobby-bots-val'),
  lobbyWeaponMode: $('lobby-weapon-mode'),
  lobbyKills: $('lobby-kills'),
  lobbyGuestSummary: $('lobby-guest-summary'),
  lobbyStatus: $('lobby-status'),
  btnLobbyReady: $('btn-lobby-ready'),
  btnLobbyStart: $('btn-lobby-start'),
  btnLobbyLeave: $('btn-lobby-leave'),

  hudModeBadge: $('hud-mode-badge'),
  hudRoomBadge: $('hud-room-badge'),
  hudRoomCode: $('hud-room-code'),
  btnCopyLink: $('btn-copy-link'),
  hudTrainStats: $('hud-train-stats'),
  trHits: $('tr-hits'),
  trHs: $('tr-hs'),
  trStreak: $('tr-streak'),
  hudKillfeed: $('hud-killfeed'),

  minimapWrap: $('minimap-wrap'),
  minimapCanvas: $('minimap-canvas'),
  minimapStatus: $('minimap-status'),
  streakAlert: $('streak-alert'),
  streakDock: $('streak-dock'),
  hudStreakVal: $('hud-streak-val'),
  streakSlotHeli: $('streak-slot-heli'),
  streakSlotTurret: $('streak-slot-turret'),
  streakSlotBomber: $('streak-slot-bomber'),
  skStateHeli: $('sk-state-heli'),
  skStateTurret: $('sk-state-turret'),
  skStateBomber: $('sk-state-bomber'),

  scopeOverlay: $('scope-overlay'),
  scopeMagTag: $('scope-mag-tag'),
  scopeRangeTag: $('scope-range-tag'),
  hudWeaponName: $('hud-weapon-name'),
  hudScopeBadge: $('hud-scope-badge'),
  crosshair: $('crosshair'),
  hitmarker: $('hitmarker'),
  knifePrompt: $('knife-prompt'),
  knifeTarget: $('knife-target'),
  damageFlash: $('damage-flash'),
  killBanner: $('kill-banner'),

  lockPrompt: $('lock-prompt'),
  lockTitle: $('lock-title'),
  lockSub: $('lock-sub'),
  btnResumePlay: $('btn-resume-play'),
  btnExitMenu: $('btn-exit-menu'),

  respawnBanner: $('respawn-banner'),
  respawnKiller: $('respawn-killer'),
  respawnSec: $('respawn-sec'),

  hudKills: $('hud-kills'),
  hudLimit: $('hud-limit'),
  hudHpFill: $('hud-hp-fill'),
  hudHpVal: $('hud-hp-val'),
  hudAmmo: $('hud-ammo'),
  hudReserve: $('hud-reserve'),
  hudReloadHint: $('hud-reload-hint'),

  scoreboard: $('scoreboard'),
  sbBody: $('sb-body'),

  goWinner: $('go-winner'),
  goTable: $('go-table'),
  btnPlayAgain: $('btn-play-again'),
  btnGoMenu: $('btn-go-menu'),
};

// ============================================================================
// UTILITY HELPERS
// ============================================================================
const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const lerp = (a, b, t) => a + (b - a) * t;

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isDescendantOrSame(obj, target) {
  if (!obj || !target) return false;
  let cur = obj;
  while (cur) {
    if (cur === target) return true;
    cur = cur.parent;
  }
  return false;
}

function setMenuStatus(text, isError = false) {
  DOM.menuStatus.textContent = text;
  DOM.menuStatus.style.color = isError ? '#f87171' : '#00e5ff';
}

// ============================================================================
// THREE.JS RENDERER, SCENE, CAMERA & WEAPON SYSTEM
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas: DOM.canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c1424);

const camera = new THREE.PerspectiveCamera(FOV_HIP, window.innerWidth / window.innerHeight, 0.05, 160);
camera.rotation.order = 'YXZ';
scene.add(camera);

const weapon = createWeaponSystem(camera);
weapon.setVisible(false);

const fallbackLights = new THREE.Group();
const fbHemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.9);
const fbDir = new THREE.DirectionalLight(0xffffff, 0.85);
fbDir.position.set(16, 26, 12);
fallbackLights.add(fbHemi, fbDir);
fallbackLights.visible = false;
scene.add(fallbackLights);

const fxGroup = new THREE.Group();
scene.add(fxGroup);

const entityGroup = new THREE.Group();
scene.add(entityGroup);

const decalGroup = new THREE.Group();
scene.add(decalGroup);

// Shared reusable temp math objects
const _raycaster = new THREE.Raycaster();
const _botRaycaster = new THREE.Raycaster();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// ============================================================================
// MAP NORMALIZATION & COLLISION / RAMP / MEZZANINE PHYSICS
// ============================================================================
let currentMap = null;
let currentMapKey = null;

function normalizeCollider(c) {
  if (!c) return null;
  if (c.min && c.max) {
    return {
      minX: Math.min(c.min.x, c.max.x),
      maxX: Math.max(c.min.x, c.max.x),
      minY: Math.min(c.min.y, c.max.y),
      maxY: Math.max(c.min.y, c.max.y),
      minZ: Math.min(c.min.z, c.max.z),
      maxZ: Math.max(c.min.z, c.max.z),
    };
  }
  if (c.minX !== undefined && c.maxX !== undefined) {
    return {
      minX: Math.min(c.minX, c.maxX),
      maxX: Math.max(c.minX, c.maxX),
      minY: Math.min(c.minY ?? 0, c.maxY ?? 4),
      maxY: Math.max(c.minY ?? 0, c.maxY ?? 4),
      minZ: Math.min(c.minZ, c.maxZ),
      maxZ: Math.max(c.minZ, c.maxZ),
    };
  }
  if (c.w !== undefined && c.h !== undefined && c.d !== undefined) {
    const x = c.x || 0, y = c.y || 0, z = c.z || 0;
    return {
      minX: x - c.w * 0.5,
      maxX: x + c.w * 0.5,
      minY: y - c.h * 0.5,
      maxY: y + c.h * 0.5,
      minZ: z - c.d * 0.5,
      maxZ: z + c.d * 0.5,
    };
  }
  return null;
}

function normalizeFloor(f) {
  if (!f) return null;
  if (f.min && f.max) {
    return {
      minX: Math.min(f.min.x, f.max.x),
      maxX: Math.max(f.min.x, f.max.x),
      minZ: Math.min(f.min.z, f.max.z),
      maxZ: Math.max(f.min.z, f.max.z),
      y: f.y ?? f.topY ?? f.max.y ?? 4.0,
    };
  }
  if (f.minX !== undefined && f.maxX !== undefined) {
    return {
      minX: Math.min(f.minX, f.maxX),
      maxX: Math.max(f.minX, f.maxX),
      minZ: Math.min(f.minZ, f.maxZ),
      maxZ: Math.max(f.minZ, f.maxZ),
      y: f.y ?? f.topY ?? f.maxY ?? f.height ?? 4.0,
    };
  }
  if (f.w !== undefined && f.d !== undefined) {
    const x = f.x || 0, z = f.z || 0;
    return {
      minX: x - f.w * 0.5,
      maxX: x + f.w * 0.5,
      minZ: z - f.d * 0.5,
      maxZ: z + f.d * 0.5,
      y: f.y ?? f.topY ?? 4.0,
    };
  }
  return null;
}

function normalizeRamp(r) {
  if (!r) return null;
  const minX = Math.min(r.minX ?? r.x0 ?? r.startX ?? (r.min ? r.min.x : 0), r.maxX ?? r.x1 ?? r.endX ?? (r.max ? r.max.x : 0));
  const maxX = Math.max(r.minX ?? r.x0 ?? r.startX ?? (r.min ? r.min.x : 0), r.maxX ?? r.x1 ?? r.endX ?? (r.max ? r.max.x : 0));
  const minZ = Math.min(r.minZ ?? r.z0 ?? r.startZ ?? (r.min ? r.min.z : 0), r.maxZ ?? r.z1 ?? r.endZ ?? (r.max ? r.max.z : 0));
  const maxZ = Math.max(r.minZ ?? r.z0 ?? r.startZ ?? (r.min ? r.min.z : 0), r.maxZ ?? r.z1 ?? r.endZ ?? (r.max ? r.max.z : 0));
  return { raw: r, minX, maxX, minZ, maxZ };
}

function sampleRampY(nr, x, z) {
  const r = nr.raw;
  if (typeof r.getY === 'function') return r.getY(x, z);
  if (typeof r.heightAt === 'function') return r.heightAt(x, z);

  // Explicit start/end coordinates
  if (r.startZ !== undefined && r.endZ !== undefined && Math.abs(r.endZ - r.startZ) > 1e-4) {
    const t = clamp((z - r.startZ) / (r.endZ - r.startZ), 0, 1);
    const y0 = r.startY ?? r.yStart ?? r.y0 ?? r.yMin ?? 0;
    const y1 = r.endY ?? r.yEnd ?? r.y1 ?? r.yMax ?? 4;
    return lerp(y0, y1, t);
  }
  if (r.startX !== undefined && r.endX !== undefined && Math.abs(r.endX - r.startX) > 1e-4) {
    const t = clamp((x - r.startX) / (r.endX - r.startX), 0, 1);
    const y0 = r.startY ?? r.yStart ?? r.y0 ?? r.yMin ?? 0;
    const y1 = r.endY ?? r.yEnd ?? r.y1 ?? r.yMax ?? 4;
    return lerp(y0, y1, t);
  }

  const y0 = r.y0 ?? r.yStart ?? r.startY ?? r.minY ?? r.yMin ?? r.lowY ?? 0;
  const y1 = r.y1 ?? r.yEnd ?? r.endY ?? r.maxY ?? r.yMax ?? r.highY ?? 4;

  const axisStr = String(r.axis ?? r.slopeAxis ?? r.dir ?? r.direction ?? r.slopeDir ?? r.highSide ?? 'z').toLowerCase();
  const isX = axisStr.includes('x') || axisStr === 'east' || axisStr === 'west';
  const span = isX ? Math.max(0.001, nr.maxX - nr.minX) : Math.max(0.001, nr.maxZ - nr.minZ);
  let t = isX ? clamp((x - nr.minX) / span, 0, 1) : clamp((z - nr.minZ) / span, 0, 1);

  if (
    axisStr === '-z' ||
    axisStr === '-x' ||
    axisStr === 'north' ||
    axisStr === 'west' ||
    r.dir === -1 ||
    r.slope === -1 ||
    r.invert === true
  ) {
    t = 1 - t;
  }
  return lerp(y0, y1, t);
}

function normalizeSpawn(s) {
  if (!s) return { x: 0, y: 0, z: 0, yaw: null };
  if (Array.isArray(s)) return { x: s[0] || 0, y: s[1] || 0, z: s[2] || 0, yaw: s[3] ?? null };
  if (s.pos) return { x: s.pos.x || 0, y: s.pos.y || 0, z: s.pos.z || 0, yaw: s.yaw ?? null };
  return { x: s.x || 0, y: s.y || 0, z: s.z || 0, yaw: s.yaw ?? null };
}

function getSupportY(x, z, feetY) {
  if (!currentMap) return 0;
  let bestY = 0;

  // Ramps
  for (let i = 0; i < currentMap.ramps.length; i++) {
    const r = currentMap.ramps[i];
    if (x >= r.minX - 0.12 && x <= r.maxX + 0.12 && z >= r.minZ - 0.12 && z <= r.maxZ + 0.12) {
      const ry = sampleRampY(r, x, z);
      if (ry <= feetY + 0.78 && ry > bestY) {
        bestY = ry;
      }
    }
  }

  // Elevated Floors / Mezzanine Decks (y = 4.0 when feet >= slab y - 0.55)
  const edgePad = PLAYER_RADIUS * 0.55;
  for (let i = 0; i < currentMap.floors.length; i++) {
    const f = currentMap.floors[i];
    if (x >= f.minX - edgePad && x <= f.maxX + edgePad && z >= f.minZ - edgePad && z <= f.maxZ + edgePad) {
      if (feetY >= f.y - 0.55 && f.y > bestY) {
        bestY = f.y;
      }
    }
  }

  // Standable low collider tops (crates / planters / kiosks <= 2.2m)
  for (let i = 0; i < currentMap.colliders.length; i++) {
    const b = currentMap.colliders[i];
    if (b.maxY <= 0.1 || b.maxY > 2.2) continue;
    if (x >= b.minX - edgePad && x <= b.maxX + edgePad && z >= b.minZ - edgePad && z <= b.maxZ + edgePad) {
      if (feetY >= b.maxY - 0.34 && b.maxY > bestY) {
        bestY = b.maxY;
      }
    }
  }

  return bestY;
}

function resolveCollisions(pos, radius, height) {
  if (!currentMap) return;
  const cols = currentMap.colliders;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      // Vertical overlap check (0.34m step tolerance lets player step onto ramps/floors smoothly)
      if (pos.y + height <= b.minY + 0.05 || pos.y + 0.34 >= b.maxY) continue;

      const cx = clamp(pos.x, b.minX, b.maxX);
      const cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Center inside AABB — push along shallowest face
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penFront = Math.abs(pos.z - b.minZ);
          const penBack = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penFront) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }
}

function loadMap(mapType) {
  if (currentMap && currentMap.group) {
    scene.remove(currentMap.group);
  }
  clearBulletDecals();
  clearFx();

  const raw = mapType === 'training' ? buildTrainingMap(scene) : buildMallMap(scene);
  currentMapKey = mapType;

  // Ensure group is in scene if builder didn't add it automatically
  if (raw.group && raw.group.parent !== scene) {
    scene.add(raw.group);
  }

  // Check if map builder provided lights; enable fallback lights only if none present
  let hasMapLights = false;
  scene.traverse((obj) => {
    if (obj.isLight && !isDescendantOrSame(obj, fallbackLights)) {
      hasMapLights = true;
    }
  });
  fallbackLights.visible = !hasMapLights;

  const colliders = (raw.colliders || []).map(normalizeCollider).filter(Boolean);
  const floors = (raw.floors || []).map(normalizeFloor).filter(Boolean);
  const ramps = (raw.ramps || []).map(normalizeRamp).filter(Boolean);
  const spawns = (raw.spawns || []).map(normalizeSpawn);
  if (!spawns.length) {
    spawns.push(
      { x: 0, y: 0, z: 12, yaw: 0 },
      { x: -12, y: 0, z: -10, yaw: null },
      { x: 12, y: 0, z: -10, yaw: null },
      { x: 0, y: 0, z: -12, yaw: null }
    );
  }

  // Flatten shootables array cleanly
  const shootableSet = new Set();
  const addShootable = (obj) => {
    if (!obj) return;
    if (obj.isMesh) {
      shootableSet.add(obj);
    } else if (obj.traverse) {
      obj.traverse((child) => {
        if (child.isMesh) shootableSet.add(child);
      });
    }
  };
  (raw.shootables || []).forEach(addShootable);
  if (raw.recoilWallMesh) addShootable(raw.recoilWallMesh);
  if (raw.resetButtonMesh) addShootable(raw.resetButtonMesh);

  currentMap = {
    group: raw.group,
    colliders,
    floors,
    ramps,
    spawns,
    shootables: Array.from(shootableSet),
    recoilWallMesh: raw.recoilWallMesh || null,
    resetButtonMesh: raw.resetButtonMesh || null,
    targetZones: raw.targetZones || [],
    waypoints: [],
  };

  // Build AI navigation waypoints from spawns, ramps, floors, and central atrium ring
  const wp = [];
  for (const s of spawns) wp.push({ x: s.x, y: s.y, z: s.z });
  for (const r of ramps) {
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;
    wp.push({ x: cx, y: sampleRampY(r, cx, cz), z: cz });
    wp.push({ x: cx, y: sampleRampY(r, cx, r.minZ - 0.9), z: r.minZ - 0.9 });
    wp.push({ x: cx, y: sampleRampY(r, cx, r.maxZ + 0.9), z: r.maxZ + 0.9 });
  }
  for (const f of floors) {
    wp.push({ x: (f.minX + f.maxX) * 0.5, y: f.y, z: (f.minZ + f.maxZ) * 0.5 });
  }
  wp.push(
    { x: 6, y: 0, z: 6 },
    { x: -6, y: 0, z: 6 },
    { x: 6, y: 0, z: -6 },
    { x: -6, y: 0, z: -6 },
    { x: 0, y: 0, z: 8.5 },
    { x: 0, y: 0, z: -8.5 }
  );
  currentMap.waypoints = wp;
}

// ============================================================================
// 3D TACTICAL SOLDIER AVATAR (BOTS, TRAINING DUMMIES & REMOTE PLAYERS)
// ============================================================================
const sharedAvatarGeo = {
  leg: new THREE.BoxGeometry(0.15, 0.74, 0.16),
  boot: new THREE.BoxGeometry(0.16, 0.14, 0.24),
  torso: new THREE.BoxGeometry(0.46, 0.56, 0.25),
  vest: new THREE.BoxGeometry(0.49, 0.40, 0.29),
  shoulder: new THREE.BoxGeometry(0.14, 0.14, 0.18),
  arm: new THREE.BoxGeometry(0.13, 0.44, 0.13),
  head: new THREE.SphereGeometry(0.175, 14, 12),
  helmet: new THREE.SphereGeometry(0.195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
  visor: new THREE.BoxGeometry(0.24, 0.085, 0.10),
  gunBody: new THREE.BoxGeometry(0.065, 0.10, 0.56),
  gunBarrel: new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8),
  gunMag: new THREE.BoxGeometry(0.04, 0.14, 0.07),
};
sharedAvatarGeo.gunBarrel.rotateX(Math.PI / 2);

function createAvatarMesh(colorHex, name, entityType, entityId) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const primaryColor = new THREE.Color(colorHex || '#ef4444');
  const suitMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.55, metalness: 0.15 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.08 });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: primaryColor.clone().multiplyScalar(0.85),
    roughness: 0.38,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.6,
  });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });

  const hitboxMeshes = [];
  const flashMats = [suitMat, armorMat, helmetMat];

  const tagHitbox = (mesh, hitbox) => {
    mesh.userData = { hitbox, entityType, entityId };
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hitboxMeshes.push(mesh);
    return mesh;
  };

  // --- LEGS (limb: 25 dmg) ---
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.13, 0.76, 0);
  const leftLeg = tagHitbox(new THREE.Mesh(sharedAvatarGeo.leg, pantsMat), 'limb');
  leftLeg.position.y = -0.37;
  const leftBoot = tagHitbox(new THREE.Mesh(sharedAvatarGeo.boot, armorMat), 'limb');
  leftBoot.position.set(0, -0.69, -0.03);
  leftLegPivot.add(leftLeg, leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.13, 0.76, 0);
  const rightLeg = tagHitbox(new THREE.Mesh(sharedAvatarGeo.leg, pantsMat), 'limb');
  rightLeg.position.y = -0.37;
  const rightBoot = tagHitbox(new THREE.Mesh(sharedAvatarGeo.boot, armorMat), 'limb');
  rightBoot.position.set(0, -0.69, -0.03);
  rightLegPivot.add(rightLeg, rightBoot);

  bodyRoot.add(leftLegPivot, rightLegPivot);

  // --- ARMORED TORSO + ARMS (body: 34 dmg) ---
  const torso = tagHitbox(new THREE.Mesh(sharedAvatarGeo.torso, suitMat), 'body');
  torso.position.set(0, 1.04, 0);
  const vest = tagHitbox(new THREE.Mesh(sharedAvatarGeo.vest, armorMat), 'body');
  vest.position.set(0, 1.07, 0);
  bodyRoot.add(torso, vest);

  const shL = tagHitbox(new THREE.Mesh(sharedAvatarGeo.shoulder, suitMat), 'body');
  shL.position.set(-0.29, 1.24, 0);
  const shR = tagHitbox(new THREE.Mesh(sharedAvatarGeo.shoulder, suitMat), 'body');
  shR.position.set(0.29, 1.24, 0);
  bodyRoot.add(shL, shR);

  const leftArm = tagHitbox(new THREE.Mesh(sharedAvatarGeo.arm, suitMat), 'body');
  leftArm.position.set(-0.25, 1.07, -0.18);
  leftArm.rotation.x = Math.PI * 0.34;
  leftArm.rotation.z = -0.25;
  const rightArm = tagHitbox(new THREE.Mesh(sharedAvatarGeo.arm, suitMat), 'body');
  rightArm.position.set(0.26, 1.05, -0.16);
  rightArm.rotation.x = Math.PI * 0.42;
  bodyRoot.add(leftArm, rightArm);

  // Held 3D AR-15 Rifle (points toward -Z)
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.18, 1.12, -0.38);
  const gunBody = new THREE.Mesh(sharedAvatarGeo.gunBody, gunMat);
  const gunBarrel = new THREE.Mesh(sharedAvatarGeo.gunBarrel, gunMat);
  gunBarrel.position.set(0, 0.015, -0.38);
  const gunMag = new THREE.Mesh(sharedAvatarGeo.gunMag, armorMat);
  gunMag.position.set(0, -0.10, -0.06);
  gunMag.rotation.x = 0.18;
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.015, -0.57);
  gunGroup.add(gunBody, gunBarrel, gunMag, muzzleAnchor);
  bodyRoot.add(gunGroup);

  // --- TACTICAL HELMET HEAD + GLOWING VISOR (head: 100 dmg 1-TAP!) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  const headCore = tagHitbox(new THREE.Mesh(sharedAvatarGeo.head, armorMat), 'head');
  const helmet = tagHitbox(new THREE.Mesh(sharedAvatarGeo.helmet, helmetMat), 'head');
  helmet.position.y = 0.03;
  const visor = tagHitbox(new THREE.Mesh(sharedAvatarGeo.visor, visorMat), 'head');
  visor.position.set(0, 0.02, -0.145);
  headGroup.add(headCore, helmet, visor);
  bodyRoot.add(headGroup);

  // --- FLOATING CANVASTEXTURE NAMEPLATE + HEALTH BAR ---
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 68;
  const pCtx = plateCanvas.getContext('2d');
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.minFilter = THREE.LinearFilter;
  const plateMat = new THREE.SpriteMaterial({ map: plateTex, transparent: true, depthTest: true, depthWrite: false });
  const plateSprite = new THREE.Sprite(plateMat);
  plateSprite.position.set(0, 2.06, 0);
  plateSprite.scale.set(1.45, 0.38, 1);
  root.add(plateSprite);

  let lastDrawnHp = -1;
  let lastDrawnName = '';
  let flashTimer = 0;
  let stridePhase = Math.random() * Math.PI * 2;

  function drawPlate(hp, displayName) {
    const clampedHp = clamp(Math.round(hp), 0, 100);
    if (clampedHp === lastDrawnHp && displayName === lastDrawnName) return;
    lastDrawnHp = clampedHp;
    lastDrawnName = displayName;

    pCtx.clearRect(0, 0, 256, 68);
    // Dark pill background
    pCtx.fillStyle = 'rgba(10, 15, 28, 0.78)';
    pCtx.beginPath();
    pCtx.roundRect(12, 4, 232, 58, 12);
    pCtx.fill();
    pCtx.strokeStyle = 'rgba(255,255,255,0.22)';
    pCtx.lineWidth = 2;
    pCtx.stroke();

    // Operator Name
    pCtx.font = '800 24px "Segoe UI", system-ui, sans-serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillStyle = '#f8fafc';
    pCtx.fillText(displayName.slice(0, 14), 128, 24);

    // HP Bar
    const barX = 28, barY = 42, barW = 200, barH = 11;
    pCtx.fillStyle = 'rgba(255,255,255,0.16)';
    pCtx.fillRect(barX, barY, barW, barH);
    const pct = clampedHp / 100;
    pCtx.fillStyle = pct > 0.55 ? '#22c55e' : pct > 0.25 ? '#facc15' : '#ef4444';
    pCtx.fillRect(barX, barY, barW * pct, barH);

    plateTex.needsUpdate = true;
  }
  drawPlate(100, name);

  return {
    root,
    bodyRoot,
    hitboxMeshes,
    plateSprite,
    getMuzzleWorldPos(out) {
      muzzleAnchor.getWorldPosition(out);
      return out;
    },
    setHp(hp, newName) {
      drawPlate(hp, newName || lastDrawnName);
    },
    flashHit(isHeadshot) {
      flashTimer = 0.10;
      const col = isHeadshot ? 0xff2233 : 0xffffff;
      for (const m of flashMats) {
        m.emissive.setHex(col);
        m.emissiveIntensity = isHeadshot ? 0.9 : 0.45;
      }
    },
    animate(dt, speed, alive, deathTime) {
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          for (const m of flashMats) {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        }
      }

      if (!alive) {
        plateSprite.visible = false;
        bodyRoot.scale.y = 1.0;
        const fall = clamp(deathTime * 5.5, 0, 1);
        bodyRoot.rotation.x = lerp(0, Math.PI * 0.48, fall);
        bodyRoot.position.y = lerp(0, 0.16, fall);
        return;
      }

      bodyRoot.scale.y = 1.0;
      plateSprite.position.y = 2.06;
      plateSprite.visible = true;
      bodyRoot.rotation.x = 0;
      bodyRoot.position.y = 0;

      if (speed > 0.35) {
        stridePhase += dt * (4.5 + speed * 1.15);
        const swing = Math.sin(stridePhase) * 0.55;
        leftLegPivot.rotation.x = swing;
        rightLegPivot.rotation.x = -swing;
        bodyRoot.position.y = Math.abs(Math.sin(stridePhase)) * 0.04;
      } else {
        leftLegPivot.rotation.x = lerp(leftLegPivot.rotation.x, 0, Math.min(1, dt * 10));
        rightLegPivot.rotation.x = lerp(rightLegPivot.rotation.x, 0, Math.min(1, dt * 10));
        bodyRoot.position.y = 0;
      }
    },
    dispose() {
      entityGroup.remove(root);
      plateTex.dispose();
      plateMat.dispose();
      suitMat.dispose();
      armorMat.dispose();
      pantsMat.dispose();
      helmetMat.dispose();
      visorMat.dispose();
      gunMat.dispose();
    },
  };
}

// ============================================================================
// VISUAL FX: TRACERS, IMPACT SPARKS & BULLET-HOLE DECALS (POOL OF 120)
// ============================================================================
const activeTracers = [];
const activeSparks = [];
const bulletDecals = [];
let decalCursor = 0;

const tracerGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
tracerGeo.rotateX(Math.PI / 2);
const sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);

// Crisp procedural bullet-hole decal texture
const decalTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  // Outer scorch ring
  const grad = ctx.createRadialGradient(32, 32, 6, 32, 32, 28);
  grad.addColorStop(0, 'rgba(10,10,12,1)');
  grad.addColorStop(0.42, 'rgba(20,20,25,0.95)');
  grad.addColorStop(0.65, 'rgba(110,115,125,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  // Dark crisp core
  ctx.fillStyle = '#050608';
  ctx.beginPath();
  ctx.arc(32, 32, 11, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  return tex;
})();

const decalGeo = new THREE.PlaneGeometry(0.15, 0.15);
const decalMat = new THREE.MeshBasicMaterial({
  map: decalTexture,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
});

function spawnTracer(start, end, isHeadshot = false, isEnemy = false) {
  const dist = start.distanceTo(end);
  if (dist < 0.08) return;
  const color = isHeadshot ? 0xff3b4e : isEnemy ? 0xff922b : 0xffe066;
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(tracerGeo, mat);
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.scale.set(1, 1, dist);
  mesh.lookAt(end);
  fxGroup.add(mesh);
  activeTracers.push({ mesh, mat, life: 0.075, maxLife: 0.075 });
}

function spawnSparks(point, normal, isFlesh = false, isHeadshot = false, overrideColor = null) {
  const count = isHeadshot ? 7 : 4;
  const baseColor = overrideColor ?? (isHeadshot ? 0xff2233 : isFlesh ? 0xf87171 : 0xfacc15);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.position.copy(point);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 4.5,
      Math.random() * 3.4 + 0.6,
      (Math.random() - 0.5) * 4.5
    );
    if (normal) vel.addScaledVector(normal, 2.2);
    fxGroup.add(mesh);
    activeSparks.push({ mesh, mat, vel, life: 0.18 + Math.random() * 0.08, maxLife: 0.24 });
  }
}

function paintBulletDecal(point, normal) {
  let mesh;
  if (bulletDecals.length < MAX_DECALS) {
    mesh = new THREE.Mesh(decalGeo, decalMat);
    decalGroup.add(mesh);
    bulletDecals.push(mesh);
  } else {
    mesh = bulletDecals[decalCursor % MAX_DECALS];
  }
  const offset = 0.008 + (decalCursor % 25) * 0.00035;
  decalCursor++;
  mesh.position.copy(point).addScaledVector(normal, offset);
  _v3.copy(mesh.position).add(normal);
  mesh.lookAt(_v3);
  mesh.rotateZ(Math.random() * Math.PI * 2);
  mesh.visible = true;
}

function clearBulletDecals() {
  for (const m of bulletDecals) {
    decalGroup.remove(m);
  }
  bulletDecals.length = 0;
  decalCursor = 0;
}

function clearFx() {
  for (const t of activeTracers) {
    fxGroup.remove(t.mesh);
    t.mat.dispose();
  }
  activeTracers.length = 0;
  for (const s of activeSparks) {
    fxGroup.remove(s.mesh);
    s.mat.dispose();
  }
  activeSparks.length = 0;
}

function updateFx(dt) {
  for (let i = activeTracers.length - 1; i >= 0; i--) {
    const t = activeTracers[i];
    t.life -= dt;
    if (t.life <= 0) {
      fxGroup.remove(t.mesh);
      t.mat.dispose();
      activeTracers.splice(i, 1);
    } else {
      t.mat.opacity = (t.life / t.maxLife) * 0.92;
    }
  }
  for (let i = activeSparks.length - 1; i >= 0; i--) {
    const s = activeSparks[i];
    s.life -= dt;
    if (s.life <= 0) {
      fxGroup.remove(s.mesh);
      s.mat.dispose();
      activeSparks.splice(i, 1);
    } else {
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mat.opacity = s.life / s.maxLife;
      const sc = 0.4 + 0.6 * (s.life / s.maxLife);
      s.mesh.scale.setScalar(sc);
    }
  }
}

// ============================================================================
// GAME STATE
// ============================================================================
let gameMode = 'menu'; // 'menu' | 'lobby' | 'ffa' | 'training' | 'mp'
let matchEnded = false;
let pointerLocked = false;
let killLimit = 20;
let menuOrbitAngle = 0;

const keys = Object.create(null);
let mouseDownL = false;
let mouseDownR = false;

const player = {
  name: 'Ghost',
  color: '#38bdf8',
  pos: new THREE.Vector3(0, 0, 10),
  vel: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: 0,
  grounded: true,
  hp: 100,
  alive: true,
  respawnTimer: 0,
  kills: 0,
  deaths: 0,

  ammo: MAG_SIZE,
  reloading: false,
  reloadTimer: 0,
  fireCooldown: 0,

  // Close-quarters Knife Execution Cutscene & Slash state
  knifeCooldown: 0,
  knifeExec: null,
  nearKnifeTarget: null,

  // Recoil & crosshair dynamics
  burstCount: 0,
  recoilRecoverPitch: 0,
  timeSinceShot: 1,
  crosshairBloom: 0,
  currentSpread: 6,
  currentFov: FOV_HIP,
  strideDist: 0,

  // Fair Aim Assist tracking & sticky sensitivity slowdown state
  aimAssistWeight: 0,
  lastMouseMoveMs: 0,
  lastFastFlickMs: 0,
};

// HUD transient timers
let hitmarkerTimer = 0;
let damageFlashAlpha = 0;
let killBannerTimer = 0;
let resetButtonFlash = 0;

// Training room state
const trainingStats = { hits: 0, headshots: 0, streak: 0 };
const trainingDummies = [];

// Offline & Host-Synced AI Bots
const bots = [];

// Multiplayer State
let ws = null;
let myNetId = null;
let mpHostId = null;
let mpBotCount = 4;
let mpRoomState = 'lobby';
let currentRoomCode = '';
let mpRoster = [];
let netStateAccum = 0;
const remotePlayers = new Map(); // id -> { id, name, color, pos, targetPos, yaw, targetYaw, pitch, hp, alive, deathTime, avatar }
const remoteBots = new Map(); // botId -> { id, name, color, pos, targetPos, yaw, targetYaw, hp, alive, deathTime, kills, deaths, initialized, avatar }

const isLobbyHost = () => Boolean(myNetId && myNetId === mpHostId);
const isMpHost = () => gameMode === 'mp' && isLobbyHost();

// ============================================================================
// HUD & FEEDBACK HELPERS
// ============================================================================
function updateHudHp() {
  const hp = clamp(Math.round(player.hp), 0, 100);
  DOM.hudHpVal.textContent = String(hp);
  DOM.hudHpFill.style.width = `${hp}%`;
  if (hp > 55) {
    DOM.hudHpFill.style.background = 'linear-gradient(90deg, #22c55e, #86efac)';
  } else if (hp > 25) {
    DOM.hudHpFill.style.background = 'linear-gradient(90deg, #eab308, #fde047)';
  } else {
    DOM.hudHpFill.style.background = 'linear-gradient(90deg, #ef4444, #fca5a5)';
  }
}

function updateHudAmmo() {
  DOM.hudAmmo.textContent = String(player.ammo);
  DOM.hudReserve.textContent = '∞';
  DOM.hudReloadHint.classList.toggle('hidden', !player.reloading);
}

function updateHudScore() {
  DOM.hudKills.textContent = String(player.kills);
  DOM.hudLimit.textContent = gameMode === 'training' ? '∞' : String(killLimit);
}

function updateTrainingHud() {
  DOM.trHits.textContent = String(trainingStats.hits);
  DOM.trHs.textContent = String(trainingStats.headshots);
  DOM.trStreak.textContent = String(trainingStats.streak);
}

function triggerHitmarker(isHeadshot) {
  hitmarkerTimer = isHeadshot ? 0.22 : 0.13;
  DOM.hitmarker.classList.remove('hidden');
  DOM.hitmarker.classList.toggle('hs', !!isHeadshot);
}

function triggerKillBanner(text, isHeadshot) {
  killBannerTimer = 1.15;
  DOM.killBanner.textContent = text;
  DOM.killBanner.classList.remove('hidden');
  DOM.killBanner.classList.toggle('hs', !!isHeadshot);
}

function triggerDamageFlash(intensity = 0.85) {
  damageFlashAlpha = Math.min(1, Math.max(damageFlashAlpha, intensity));
  DOM.damageFlash.style.opacity = damageFlashAlpha.toFixed(2);
}

function pushKillfeed(killerName, victimName, isHeadshot, customText = null, isKnife = false, isWallbang = false) {
  const row = document.createElement('div');
  row.className = 'kf-row' + (isKnife ? ' knife' : isHeadshot ? ' hs' : '');
  if (customText) {
    row.textContent = customText;
  } else {
    const tag = isKnife
      ? '<span class="kf-knife">[KNIFE]</span>'
      : isWallbang && isHeadshot
      ? '<span class="kf-hs">[WALLBANG HS]</span>'
      : isWallbang
      ? '<span style="color:#38bdf8;font-weight:900;margin:0 5px;">[WALLBANG]</span>'
      : isHeadshot
      ? '<span class="kf-hs">[HEADSHOT]</span>'
      : ' <span style="color:#94a3b8">eliminated</span> ';
    row.innerHTML = `${escapeHtml(killerName)}${tag}${escapeHtml(victimName)}`;
  }
  DOM.hudKillfeed.appendChild(row);
  while (DOM.hudKillfeed.children.length > 5) {
    DOM.hudKillfeed.removeChild(DOM.hudKillfeed.firstChild);
  }
  setTimeout(() => {
    if (row.parentNode) row.parentNode.removeChild(row);
  }, 5500);
}

function buildLeaderboardRows() {
  const list = [];
  if (gameMode === 'mp') {
    for (const p of mpRoster) {
      list.push({
        name: p.name,
        color: p.color || '#38bdf8',
        kills: p.kills || 0,
        deaths: p.deaths || 0,
        isMe: p.id === myNetId,
      });
    }
    const aiList = isMpHost() ? bots : Array.from(remoteBots.values());
    for (const b of aiList) {
      list.push({
        name: `${b.name} [BOT]`,
        color: b.color || '#ef4444',
        kills: b.kills || 0,
        deaths: b.deaths || 0,
        isMe: false,
      });
    }
  } else {
    list.push({
      name: player.name,
      color: player.color,
      kills: player.kills,
      deaths: player.deaths,
      isMe: true,
    });
    for (const b of bots) {
      list.push({
        name: b.name,
        color: b.color,
        kills: b.kills,
        deaths: b.deaths,
        isMe: false,
      });
    }
  }
  list.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  return list;
}

function formatKdr(kills, deaths) {
  const k = Number(kills) || 0;
  const d = Number(deaths) || 0;
  return (d > 0 ? k / d : k).toFixed(2);
}

function renderScoreboard() {
  const rows = buildLeaderboardRows();
  DOM.sbBody.innerHTML = rows
    .map(
      (r, idx) =>
        `<tr class="${r.isMe ? 'me' : ''}">` +
        `<td>${idx + 1}</td>` +
        `<td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHtml(r.color)};margin-right:7px;"></span>${escapeHtml(r.name)}</td>` +
        `<td>${r.kills}</td>` +
        `<td>${r.deaths}</td>` +
        `<td style="color:#00e5ff;font-weight:700">${formatKdr(r.kills, r.deaths)}</td>` +
        `</tr>`
    )
    .join('');
}

// ============================================================================
// SPAWN SELECTION (SAFEST POINT FARTHEST FROM ENEMIES)
// ============================================================================
function pickSafestSpawn(excludeEntity = null) {
  const spawns = currentMap ? currentMap.spawns : [{ x: 0, y: 0, z: 10, yaw: 0 }];
  if (spawns.length === 1) return spawns[0];

  const threatPositions = [];
  if (excludeEntity !== player && player.alive && gameMode !== 'menu' && gameMode !== 'lobby') {
    threatPositions.push(player.pos);
  }
  for (const b of bots) {
    if (b !== excludeEntity && b.alive) threatPositions.push(b.pos);
  }
  for (const rp of remotePlayers.values()) {
    if (rp !== excludeEntity && rp.alive) threatPositions.push(rp.pos);
  }
  for (const rb of remoteBots.values()) {
    if (rb !== excludeEntity && rb.alive && rb.initialized) threatPositions.push(rb.pos);
  }

  if (!threatPositions.length) {
    return spawns[Math.floor(Math.random() * spawns.length)];
  }

  let bestSpawn = spawns[0];
  let bestScore = -Infinity;
  for (const sp of spawns) {
    let minDistSq = Infinity;
    for (const tp of threatPositions) {
      const dx = sp.x - tp.x;
      const dy = sp.y - tp.y;
      const dz = sp.z - tp.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < minDistSq) minDistSq = d2;
    }
    // Slight jitter so spawns don't become deterministic ping-pong
    const score = minDistSq + Math.random() * 8;
    if (score > bestScore) {
      bestScore = score;
      bestSpawn = sp;
    }
  }
  return bestSpawn;
}

function spawnLocalPlayer(firstSpawn = false) {
  const sp = firstSpawn && gameMode === 'training' && currentMap.spawns[0]
    ? currentMap.spawns[0]
    : pickSafestSpawn(player);

  player.pos.set(sp.x, sp.y, sp.z);
  player.vel.set(0, 0, 0);
  player.grounded = true;
  player.hp = 100;
  player.alive = true;
  player.respawnTimer = 0;
  player.ammo = getWeaponStats().magSize;
  player.reloading = false;
  player.reloadTimer = 0;
  player.fireCooldown = 0;
  player.knifeCooldown = 0;
  player.knifeExec = null;
  player.nearKnifeTarget = null;
  player.burstCount = 0;
  player.recoilRecoverPitch = 0;
  player.crosshairBloom = 0;
  player.aimAssistWeight = 0;
  DOM.crosshair.classList.remove('assist-on');
  if (DOM.knifePrompt) DOM.knifePrompt.classList.add('hidden');

  if (sp.yaw !== null && sp.yaw !== undefined) {
    player.yaw = sp.yaw;
  } else if (gameMode === 'training') {
    player.yaw = 0; // Face forward (-Z) into the training range
  } else {
    // Face toward mall center (0, 0)
    player.yaw = Math.atan2(sp.x, sp.z);
  }
  player.pitch = 0;

  DOM.respawnBanner.classList.add('hidden');
  updateHudHp();
  updateHudAmmo();
}

function killLocalPlayer(killerName, isHeadshot) {
  if (!player.alive || matchEnded) return;
  player.alive = false;
  player.hp = 0;
  player.aimAssistWeight = 0;
  DOM.crosshair.classList.remove('assist-on');
  player.knifeExec = null;
  player.nearKnifeTarget = null;
  player.respawnTimer = RESPAWN_TIME;
  player.reloading = false;
  mouseDownL = false;
  mouseDownR = false;
  weapon.setScopedOverlayHidden?.(false);
  if (DOM.scopeOverlay) DOM.scopeOverlay.classList.add('hidden');
  DOM.crosshair.classList.remove('hidden');
  if (DOM.knifePrompt) DOM.knifePrompt.classList.add('hidden');
  updateHudHp();
  updateHudAmmo();

  DOM.respawnKiller.textContent = isHeadshot
    ? `HEADSHOTTED BY ${killerName.toUpperCase()}`
    : `ELIMINATED BY ${killerName.toUpperCase()}`;
  DOM.respawnSec.textContent = RESPAWN_TIME.toFixed(1);
  DOM.respawnBanner.classList.remove('hidden');
  onLocalDeathResetStreak();
}

// ============================================================================
// TRAINING ROOM DUMMIES (3 STATIC + 2 SMOOTHLY STRAFING)
// ============================================================================
function clearTrainingDummies() {
  for (const d of trainingDummies) d.avatar.dispose();
  trainingDummies.length = 0;
}

function spawnTrainingDummies() {
  clearTrainingDummies();
  const zones = currentMap.targetZones || [];
  const defaults = [
    { x: -4.5, y: 0, z: -9.5, strafe: false },
    { x: 0.0, y: 0, z: -12.5, strafe: false },
    { x: 4.5, y: 0, z: -9.5, strafe: false },
    { x: -3.0, y: 0, z: -15.5, strafe: true, range: 3.2, speed: 2.3 },
    { x: 3.0, y: 0, z: -18.0, strafe: true, range: 3.6, speed: 2.9 },
  ];

  const count = Math.max(5, zones.length);
  for (let i = 0; i < Math.min(count, 5); i++) {
    const raw = zones[i] || defaults[i];
    const baseX = raw.pos ? raw.pos.x : raw.x ?? defaults[i].x;
    const baseY = raw.pos ? raw.pos.y : raw.y ?? defaults[i].y;
    const baseZ = raw.pos ? raw.pos.z : raw.z ?? defaults[i].z;

    const range = raw.strafeRange ?? raw.range ?? raw.moveRange ?? (i >= 3 ? 3.0 : 0);
    const strafe =
      raw.strafeRange !== undefined
        ? raw.strafeRange > 0
        : raw.strafe !== undefined
        ? !!raw.strafe
        : raw.moving !== undefined
        ? !!raw.moving
        : i >= 3;
    const speed = raw.speed || (strafe ? 2.4 : 0);

    const id = `dummy-${i}`;
    const label = strafe ? `STRAFE-${i + 1}` : `TARGET-${i + 1}`;
    const color = strafe ? '#f97316' : '#00e5ff';
    const avatar = createAvatarMesh(color, label, 'dummy', id);
    avatar.root.position.set(baseX, baseY, baseZ);
    avatar.root.rotation.y = Math.PI; // Face toward player (+Z)
    entityGroup.add(avatar.root);

    trainingDummies.push({
      id,
      name: label,
      baseX,
      baseY,
      baseZ,
      x: baseX,
      y: baseY,
      z: baseZ,
      strafe,
      range,
      speed,
      phase: i * 1.4,
      hp: 100,
      alive: true,
      respawnTimer: 0,
      deathTime: 0,
      avatar,
    });
  }
}

function updateTrainingDummies(dt) {
  for (const d of trainingDummies) {
    if (!d.alive) {
      d.deathTime += dt;
      d.respawnTimer -= dt;
      d.avatar.animate(dt, 0, false, d.deathTime);
      if (d.respawnTimer <= 0) {
        d.alive = true;
        d.hp = 100;
        d.deathTime = 0;
        d.avatar.setHp(100);
        d.avatar.animate(0, 0, true, 0);
      }
      continue;
    }

    let moveSpeed = 0;
    if (d.strafe) {
      const prevX = d.x;
      d.phase += dt * (d.speed / Math.max(1, d.range));
      d.x = d.baseX + Math.sin(d.phase) * d.range;
      moveSpeed = Math.abs(d.x - prevX) / Math.max(dt, 0.001);
    }
    d.avatar.root.position.set(d.x, d.y, d.z);
    // Face player
    const dx = player.pos.x - d.x;
    const dz = player.pos.z - d.z;
    d.avatar.root.rotation.y = Math.atan2(-dx, -dz);
    d.avatar.animate(dt, moveSpeed, true, 0);
  }
}

// ============================================================================
// OFFLINE FFA AI BOTS (ROAM MALL + RAMPS + STRAFE + TRUE FFA COMBAT)
// ============================================================================
function clearBots() {
  for (const b of bots) b.avatar.dispose();
  bots.length = 0;
}

function spawnBots(count) {
  clearBots();
  const n = clamp(Math.floor(Number(count) || 0), 0, 8);
  for (let i = 0; i < n; i++) {
    const id = `bot-${i}`;
    const name = BOT_CALLSIGNS[i % BOT_CALLSIGNS.length];
    const color = BOT_COLORS[i % BOT_COLORS.length];
    const avatar = createAvatarMesh(color, name, 'bot', id);
    entityGroup.add(avatar.root);

    const bot = {
      id,
      name,
      color,
      isBot: true,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 100,
      alive: true,
      respawnTimer: 0,
      deathTime: 0,
      kills: 0,
      deaths: 0,
      grounded: true,

      // AI State
      waypoint: null,
      target: null,
      scanTimer: Math.random() * 0.25,
      reactionTimer: 0.35,
      fireCooldown: 0.2,
      burstLeft: 4,
      burstPause: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.0 + Math.random(),
      stuckCheckTimer: 0.8,
      lastCheckPos: new THREE.Vector3(),

      avatar,
    };
    bots.push(bot);
    respawnBot(bot);
  }
}

function respawnBot(bot) {
  const sp = pickSafestSpawn(bot);
  bot.pos.set(sp.x, sp.y, sp.z);
  bot.vel.set(0, 0, 0);
  bot.yaw = Math.atan2(sp.x, sp.z);
  bot.hp = 100;
  bot.alive = true;
  bot.respawnTimer = 0;
  bot.deathTime = 0;
  bot.target = null;
  bot.waypoint = pickBotWaypoint(bot);
  bot.lastCheckPos.copy(bot.pos);
  bot.stuckCheckTimer = 0.8;
  bot.avatar.root.position.copy(bot.pos);
  bot.avatar.root.rotation.y = bot.yaw;
  bot.avatar.setHp(100);
  bot.avatar.animate(0, 0, true, 0);
}

function pickBotWaypoint(bot) {
  const wps = currentMap.waypoints;
  if (!wps || !wps.length) return { x: 0, y: 0, z: 0 };
  // Prefer waypoints at least 6m away so bots traverse across the mall & ramps
  for (let tries = 0; tries < 6; tries++) {
    const wp = wps[Math.floor(Math.random() * wps.length)];
    const dx = wp.x - bot.pos.x;
    const dz = wp.z - bot.pos.z;
    if (dx * dx + dz * dz > 36) return wp;
  }
  return wps[Math.floor(Math.random() * wps.length)];
}

function hasLineOfSight(fromPos, toPos) {
  _v1.set(fromPos.x, fromPos.y + 1.48, fromPos.z);
  _v2.set(toPos.x, toPos.y + 1.38, toPos.z);
  const dist = _v1.distanceTo(_v2);
  if (dist > 44 || dist < 0.2) return false;
  _v3.copy(_v2).sub(_v1).normalize();
  _botRaycaster.set(_v1, _v3);
  _botRaycaster.near = 0.1;
  _botRaycaster.far = dist - 0.15;
  const hits = _botRaycaster.intersectObjects(currentMap.shootables, false);
  for (let i = 0; i < hits.length; i++) {
    // Glass windows are see-through & wallbangable; solid walls still block LOS
    if (!hits[i].object?.userData?.isGlassWindow) return false;
  }
  return true;
}

function damageBot(bot, dmg, isHeadshot, killerEntity, isKnife = false, isWallbang = false) {
  if (!bot.alive || matchEnded) return;
  bot.hp = Math.max(0, bot.hp - dmg);
  bot.avatar.setHp(bot.hp);
  bot.avatar.flashHit(isHeadshot || isKnife);

  // Alert bot to attacker if still alive
  if (bot.hp > 0 && killerEntity && killerEntity.alive) {
    bot.target = killerEntity;
    bot.reactionTimer = Math.min(bot.reactionTimer, 0.15);
    return;
  }

  // Eliminated!
  bot.alive = false;
  bot.deathTime = 0;
  bot.respawnTimer = RESPAWN_TIME;
  bot.deaths++;
  bot.killStreak = 0;

  if (gameMode === 'mp') {
    let killerId = '';
    let killerName = 'Operator';
    if (killerEntity === player) {
      killerId = myNetId || '';
      killerName = player.name;
    } else if (killerEntity && killerEntity.isBot) {
      killerEntity.kills++;
      killerId = killerEntity.id;
      killerName = killerEntity.name;
    } else if (killerEntity) {
      killerId = killerEntity.id || '';
      killerName = killerEntity.name || 'Operator';
    }
    wsSend({
      type: 'botKilled',
      botId: bot.id,
      botName: bot.name,
      killerId,
      killerName,
      headshot: !!isHeadshot,
      knife: !!isKnife,
      bomber: Boolean(bot._killedByBomber),
    });
    bot._killedByBomber = false;
    if (killerEntity && killerEntity.isBot && killerEntity.kills >= killLimit) {
      wsSend({ type: 'botWin', winnerId: killerEntity.id, winnerName: killerEntity.name });
    }
    return;
  }

  if (killerEntity === player) {
    player.kills++;
    updateHudScore();
    pushKillfeed(player.name, bot.name, isHeadshot, null, isKnife, isWallbang);
    if (isKnife) {
      weapon.audio?.kill?.();
      triggerKillBanner('KNIFE TAKEDOWN +1', true);
    } else if (isWallbang) {
      if (!isHeadshot) weapon.audio?.kill?.();
      triggerKillBanner(isHeadshot ? 'WINDOW WALLBANG HS +1' : 'WINDOW WALLBANG +1', isHeadshot);
    } else if (isHeadshot) {
      triggerKillBanner('HEADSHOT +1', true);
    } else {
      weapon.audio?.kill?.();
      triggerKillBanner('ELIMINATION +1', false);
    }
    if (!bot._killedByBomber) {
      onLocalKillAdvanceStreak();
    }
    bot._killedByBomber = false;
    if (player.kills >= killLimit) {
      endLocalMatch(player.name);
    }
  } else if (killerEntity) {
    if (killerEntity && killerEntity.isBot) {
      killerEntity.kills++;
      killerEntity.killStreak = (killerEntity.killStreak || 0) + 1;
      onBotKillAdvanceStreak(killerEntity);
    } else if (killerEntity) {
      killerEntity.kills++;
    }
    pushKillfeed(killerEntity.name, bot.name, isHeadshot, null, isKnife);
    if (killerEntity.kills >= killLimit) {
      endLocalMatch(killerEntity.name);
    }
  }
}

function updateBots(dt) {
  if ((gameMode !== 'ffa' && !isMpHost()) || matchEnded) return;

  for (const b of bots) {
    if (!b.alive) {
      b.deathTime += dt;
      b.respawnTimer -= dt;
      b.avatar.animate(dt, 0, false, b.deathTime);
      if (b.respawnTimer <= 0) {
        respawnBot(b);
      }
      continue;
    }

    // Periodically scan for nearest visible enemy (player, remote humans, or other bots!)
    b.scanTimer -= dt;
    if (b.scanTimer <= 0) {
      b.scanTimer = 0.22 + Math.random() * 0.12;
      let bestTarget = null;
      let bestDistSq = 42 * 42;

      const candidates = [];
      if (player.alive) candidates.push(player);
      if (gameMode === 'mp') {
        for (const rp of remotePlayers.values()) {
          if (rp.alive && rp.initialized) candidates.push(rp);
        }
      }
      for (const other of bots) {
        if (other !== b && other.alive) candidates.push(other);
      }

      for (const c of candidates) {
        const dx = c.pos.x - b.pos.x;
        const dy = c.pos.y - b.pos.y;
        const dz = c.pos.z - b.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestDistSq && hasLineOfSight(b.pos, c.pos)) {
          bestDistSq = d2;
          bestTarget = c;
        }
      }

      if (bestTarget !== b.target) {
        b.target = bestTarget;
        if (bestTarget) b.reactionTimer = 0.36 + Math.random() * 0.16;
      }
    }

    // Drop invalid target
    if (b.target && !b.target.alive) {
      b.target = null;
    }

    let moveX = 0;
    let moveZ = 0;
    let moveSpeed = 5.8;

    if (b.target) {
      // Combat behavior: face target, strafe & maintain mid-range distance
      const dx = b.target.pos.x - b.pos.x;
      const dz = b.target.pos.z - b.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const desiredYaw = Math.atan2(-dx, -dz);
      b.yaw = lerpAngle(b.yaw, desiredYaw, Math.min(1, dt * 10));

      b.strafeTimer -= dt;
      if (b.strafeTimer <= 0) {
        b.strafeDir *= -1;
        b.strafeTimer = 0.65 + Math.random() * 0.9;
      }

      const fwdX = dx / dist;
      const fwdZ = dz / dist;
      const rightX = -fwdZ;
      const rightZ = fwdX;

      let approach = 0;
      if (dist > 15) approach = 0.7;
      else if (dist < 6.5) approach = -0.55;

      moveX = fwdX * approach + rightX * b.strafeDir * 0.82;
      moveZ = fwdZ * approach + rightZ * b.strafeDir * 0.82;
      moveSpeed = 5.4;

      // Firing logic with fair reaction time & bursts
      if (b.reactionTimer > 0) {
        b.reactionTimer -= dt;
      } else if (b.burstPause > 0) {
        b.burstPause -= dt;
      } else {
        b.fireCooldown -= dt;
        if (b.fireCooldown <= 0) {
          botFireAtTarget(b, b.target, dist);
          if (weaponMode === 'sniper') {
            b.burstLeft = 1;
            b.burstPause = 0.75 + Math.random() * 0.45;
            b.fireCooldown = 1.05 + Math.random() * 0.35;
          } else {
            b.burstLeft--;
            if (b.burstLeft <= 0) {
              b.burstLeft = 3 + Math.floor(Math.random() * 3);
              b.burstPause = 0.35 + Math.random() * 0.3;
            }
            b.fireCooldown = 0.16 + Math.random() * 0.07;
          }
        }
      }
    } else {
      // Roaming behavior across mall, ramps & mezzanines
      if (!b.waypoint) b.waypoint = pickBotWaypoint(b);
      const dx = b.waypoint.x - b.pos.x;
      const dz = b.waypoint.z - b.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.6) {
        b.waypoint = pickBotWaypoint(b);
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
        const desiredYaw = Math.atan2(-moveX, -moveZ);
        b.yaw = lerpAngle(b.yaw, desiredYaw, Math.min(1, dt * 7));
        moveSpeed = 6.2;
      }
    }

    // Normalize movement vector
    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 0.01) {
      moveX = (moveX / mLen) * moveSpeed;
      moveZ = (moveZ / mLen) * moveSpeed;
    }

    const wasGrounded = b.grounded;
    b.pos.x += moveX * dt;
    b.pos.z += moveZ * dt;

    // Gravity & ramp/mezzanine support
    b.vel.y += GRAVITY * dt;
    b.pos.y += b.vel.y * dt;
    const supportY = getSupportY(b.pos.x, b.pos.z, b.pos.y);

    if (b.pos.y <= supportY) {
      b.pos.y = supportY;
      b.vel.y = 0;
      b.grounded = true;
    } else if (wasGrounded && b.vel.y <= 0 && b.pos.y - supportY <= 0.55) {
      b.pos.y = supportY;
      b.vel.y = 0;
      b.grounded = true;
    } else {
      b.grounded = false;
    }

    resolveCollisions(b.pos, PLAYER_RADIUS, PLAYER_HEIGHT);

    // Anti-stuck check
    b.stuckCheckTimer -= dt;
    if (b.stuckCheckTimer <= 0) {
      b.stuckCheckTimer = 0.85;
      if (b.pos.distanceToSquared(b.lastCheckPos) < 0.25 && !b.target) {
        b.waypoint = pickBotWaypoint(b);
        if (b.grounded) {
          b.vel.y = JUMP_VEL * 0.85;
          b.grounded = false;
        }
      }
      b.lastCheckPos.copy(b.pos);
    }

    b.avatar.root.position.copy(b.pos);
    b.avatar.root.rotation.y = b.yaw;
    b.avatar.animate(dt, Math.hypot(moveX, moveZ), true, 0);
  }
}

function botFireAtTarget(bot, target, dist) {
  if (!hasLineOfSight(bot.pos, target.pos)) {
    bot.target = null;
    return;
  }

  const muzzle = bot.avatar.getMuzzleWorldPos(new THREE.Vector3());
  const aimPoint = new THREE.Vector3(target.pos.x, target.pos.y + 1.16, target.pos.z);

  // Even, fair hit probability based on range (chest/torso shots only — never headshots)
  const hitChance = clamp(0.46 - dist * 0.0085, 0.14, 0.44);
  const didHit = Math.random() < hitChance;

  if (!didHit) {
    // Realistic near-miss tracer
    aimPoint.x += (Math.random() - 0.5) * 1.4;
    aimPoint.y += (Math.random() - 0.5) * 0.9;
    aimPoint.z += (Math.random() - 0.5) * 1.4;
  }

  spawnTracer(muzzle, aimPoint, weaponMode === 'sniper', true);
  if (gameMode === 'mp') {
    wsSend({
      type: 'shot',
      ox: +muzzle.x.toFixed(2),
      oy: +muzzle.y.toFixed(2),
      oz: +muzzle.z.toFixed(2),
      hx: +aimPoint.x.toFixed(2),
      hy: +aimPoint.y.toFixed(2),
      hz: +aimPoint.z.toFixed(2),
      hs: weaponMode === 'sniper',
    });
  }

  // Play distant gunshot sound if close to player
  const distToPlayer = bot.pos.distanceTo(player.pos);
  if (distToPlayer < 32 && Math.random() < (weaponMode === 'sniper' ? 0.95 : 0.7)) {
    if (weaponMode === 'sniper') weapon.audio?.sniperShot?.(false);
    else weapon.audio?.gunshot?.(false);
  }

  if (!didHit) return;

  // Strictly chest/body damage — bots can never land headshots
  const dmg = 18 + Math.floor(Math.random() * 7);

  if (target === player) {
    player.hp = Math.max(0, player.hp - dmg);
    updateHudHp();
    triggerDamageFlash(0.65);
    weapon.audio?.damaged?.();
    if (player.hp <= 0) {
      killLocalPlayer(bot.name, false);
      if (gameMode === 'mp') {
        wsSend({
          type: 'killed',
          killerId: bot.id,
          killerName: bot.name,
          headshot: false,
          knife: false,
        });
      } else {
        player.deaths++;
        bot.kills++;
        pushKillfeed(bot.name, player.name, false);
        if (bot.kills >= killLimit) {
          endLocalMatch(bot.name);
        }
      }
    }
  } else if (gameMode === 'mp' && !target.isBot) {
    // Host bot shot a remote human player's chest
    target.avatar?.flashHit(false);
    spawnSparks(aimPoint, null, true, false);
    wsSend({
      type: 'botHitPlayer',
      targetId: target.id,
      botId: bot.id,
      botName: bot.name,
      damage: dmg,
      headshot: false,
    });
  } else {
    // Bot vs Bot (chest shots only)
    spawnSparks(aimPoint, null, true, false);
    damageBot(target, DMG_BODY, false, bot);
  }
}

function endLocalMatch(winnerName) {
  matchEnded = true;
  if (document.pointerLockElement) document.exitPointerLock();
  DOM.lockPrompt.classList.add('hidden');
  DOM.respawnBanner.classList.add('hidden');
  DOM.scoreboard.classList.add('hidden');

  DOM.goWinner.textContent = `${winnerName.toUpperCase()} WINS!`;
  const rows = buildLeaderboardRows();
  DOM.goTable.innerHTML =
    `<table style="width:100%;border-collapse:collapse;font-size:14px;">` +
    `<thead><tr><th style="text-align:left;padding:6px 10px;color:#94a3b8">#</th><th style="text-align:left;padding:6px 10px;color:#94a3b8">OPERATOR</th><th style="text-align:left;padding:6px 10px;color:#94a3b8">KILLS</th><th style="text-align:left;padding:6px 10px;color:#94a3b8">DEATHS</th><th style="text-align:left;padding:6px 10px;color:#94a3b8">KDR</th></tr></thead><tbody>` +
    rows
      .map(
        (r, i) =>
          `<tr style="${r.isMe ? 'background:rgba(0,229,255,0.14);font-weight:800;' : ''}">` +
          `<td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,0.1)">${i + 1}</td>` +
          `<td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,0.1)">${escapeHtml(r.name)}</td>` +
          `<td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,0.1)">${r.kills}</td>` +
          `<td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,0.1)">${r.deaths}</td>` +
          `<td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,0.1);color:#00e5ff;font-weight:700">${formatKdr(r.kills, r.deaths)}</td>` +
          `</tr>`
      )
      .join('') +
    `</tbody></table>`;

  if (DOM.btnPlayAgain) {
    DOM.btnPlayAgain.textContent = gameMode === 'mp' ? 'RETURN TO LOBBY' : 'PLAY AGAIN';
  }
  DOM.screenGameOver.classList.add('active');
}

// ============================================================================
// WEAPON FIRING, HITSCAN RAYCASTING & RECOIL
// ============================================================================
function findNearestKnifeTarget(maxRange = KNIFE_EXEC_RANGE) {
  if (!player.alive || matchEnded) return null;
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const candidates = [];
  if (gameMode === 'training') {
    for (const d of trainingDummies) {
      if (d.alive) candidates.push({ type: 'dummy', ref: d, id: d.id, name: d.name, pos: d.avatar.root.position });
    }
  } else if (gameMode === 'ffa') {
    for (const b of bots) {
      if (b.alive) candidates.push({ type: 'bot', ref: b, id: b.id, name: b.name, pos: b.pos });
    }
  } else if (gameMode === 'mp') {
    for (const rp of remotePlayers.values()) {
      if (rp.alive && rp.initialized) candidates.push({ type: 'remote', ref: rp, id: rp.id, name: rp.name, pos: rp.pos });
    }
    if (isMpHost()) {
      for (const b of bots) {
        if (b.alive) candidates.push({ type: 'bot', ref: b, id: b.id, name: b.name, pos: b.pos });
      }
    } else {
      for (const rb of remoteBots.values()) {
        if (rb.alive && rb.initialized) candidates.push({ type: 'mpbot', ref: rb, id: rb.id, name: rb.name, pos: rb.pos });
      }
    }
  }
  let best = null;
  let bestDist = maxRange;
  for (const c of candidates) {
    const dx = c.pos.x - player.pos.x;
    const dy = c.pos.y - player.pos.y;
    const dz = c.pos.z - player.pos.z;
    if (Math.abs(dy) > 1.45) continue;
    const dist = Math.hypot(dx, dz);
    if (dist <= bestDist && dist > 0.05) {
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot >= 0.42 && (dist < 1.35 || hasLineOfSight(player.pos, c.pos))) {
        bestDist = dist;
        best = { ...c, dist };
      }
    }
  }
  return best;
}

function strikeKnifeTarget(target) {
  if (!target || !target.ref || !target.ref.alive) return;
  const tp = target.type === 'dummy' ? target.ref.avatar.root.position : target.ref.pos;
  const impactPt = new THREE.Vector3(tp.x, tp.y + 1.25, tp.z);
  spawnSparks(impactPt, null, true, true);
  triggerHitmarker(true);
  triggerDamageFlash(0.28); // subtle adrenaline camera impact flash

  if (target.type === 'dummy') {
    const d = target.ref;
    trainingStats.hits++;
    trainingStats.headshots++;
    d.hp = 0;
    d.alive = false;
    d.deathTime = 0;
    d.respawnTimer = DUMMY_RESPAWN_TIME;
    trainingStats.streak++;
    player.kills++;
    updateHudScore();
    weapon.audio?.kill?.();
    triggerKillBanner('KNIFE TAKEDOWN +1', true);
    updateTrainingHud();
  } else if (target.type === 'bot') {
    damageBot(target.ref, 100, false, player, true);
  } else if (target.type === 'mpbot') {
    target.ref.avatar.flashHit(true);
    wsSend({ type: 'hitBot', botId: target.id, damage: 100, headshot: false, knife: true });
    weapon.audio?.kill?.();
    triggerKillBanner('KNIFE TAKEDOWN +1', true);
  } else if (target.type === 'remote') {
    target.ref.avatar.flashHit(true);
    wsSend({ type: 'hit', targetId: target.id, damage: 100, headshot: false, knife: true });
    weapon.audio?.kill?.();
    triggerKillBanner('KNIFE TAKEDOWN +1', true);
  }
}

function startKnifeAction() {
  if (!pointerLocked || !player.alive || player.knifeExec || player.knifeCooldown > 0 || matchEnded) return;
  const target = findNearestKnifeTarget(KNIFE_EXEC_RANGE);
  if (target) {
    // Launch Cinematic Close-Quarters Knife Takedown Cutscene!
    player.reloading = false;
    player.reloadTimer = 0;
    mouseDownL = false;
    mouseDownR = false;
    player.knifeCooldown = 0.68;
    player.knifeExec = {
      target,
      timer: KNIFE_EXEC_DUR,
      struck: false,
    };
    weapon.triggerKnife?.(true);
    updateHudAmmo();
    if (DOM.knifePrompt) DOM.knifePrompt.classList.add('hidden');
  } else {
    // Quick First-Person Tactical Knife Slash
    player.knifeCooldown = 0.42;
    weapon.triggerKnife?.(false);
    const slashTarget = findNearestKnifeTarget(KNIFE_SLASH_RANGE);
    if (slashTarget) {
      strikeKnifeTarget(slashTarget);
    }
  }
}

function startReload() {
  const stats = getWeaponStats();
  if (player.reloading || player.ammo >= stats.magSize || !player.alive || player.knifeExec) return;
  player.reloading = true;
  player.reloadTimer = stats.reloadTime;
  weapon.startReloadSound?.();
  updateHudAmmo();
}

function fireLocalWeapon() {
  if (!player.alive || player.reloading || player.ammo <= 0) return;

  const wStats = getWeaponStats();
  player.ammo--;
  player.fireCooldown = wStats.fireInterval;
  updateHudAmmo();

  // weapon.triggerShot() also plays the crisp local M4 gunshot audio
  weapon.triggerShot?.();

  // Exact screen-center raycast BEFORE adding recoil kick so shot lands dead-on crosshair
  camera.updateMatrixWorld(true);
  _raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  _raycaster.near = 0.06;
  _raycaster.far = 140;

  // Gather world shootables + all alive enemy hitboxes
  const targets = currentMap.shootables.slice();
  if (gameMode === 'training') {
    for (const d of trainingDummies) {
      if (d.alive) targets.push(...d.avatar.hitboxMeshes);
    }
  } else if (gameMode === 'ffa') {
    for (const b of bots) {
      if (b.alive) targets.push(...b.avatar.hitboxMeshes);
    }
  } else if (gameMode === 'mp') {
    for (const rp of remotePlayers.values()) {
      if (rp.alive) targets.push(...rp.avatar.hitboxMeshes);
    }
    if (isMpHost()) {
      for (const b of bots) {
        if (b.alive) targets.push(...b.avatar.hitboxMeshes);
      }
    } else {
      for (const rb of remoteBots.values()) {
        if (rb.alive) targets.push(...rb.avatar.hitboxMeshes);
      }
    }
  }

  // Also include ENEMY-ONLY destructible killstreaks (you can NEVER shoot down your own support!)
  if (ks.enabled) {
    for (const h of ks.helis) {
      if (!h.isLocalOwner && h.hp > 0 && h.mesh.hitboxMesh) targets.push(h.mesh.hitboxMesh);
    }
    for (const tr of ks.turrets) {
      if (!tr.isLocalOwner && tr.hp > 0 && tr.mesh.hitboxMesh) targets.push(tr.mesh.hitboxMesh);
    }
    for (const bm of ks.bombers) {
      if (!bm.isLocalOwner && bm.hp > 0 && !bm.detonated && bm.jet.hitboxMesh) targets.push(bm.jet.hitboxMesh);
    }
  }

  const hits = _raycaster.intersectObjects(targets, false);
  let closest = null;
  let wallbangWindows = 0;
  const glassHits = [];
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h.distance <= 0.06) continue;
    // Bullets wallbang straight through glass windows only (never through solid walls/pillars!)
    if (h.object?.userData?.isGlassWindow) {
      const prev = glassHits[glassHits.length - 1];
      if (!prev || h.distance - prev.distance > 0.25) {
        glassHits.push(h);
        wallbangWindows++;
      }
      continue;
    }
    closest = h;
    break;
  }

  for (let i = 0; i < glassHits.length; i++) {
    const gh = glassHits[i];
    const gNormal = gh.face
      ? gh.face.normal.clone().transformDirection(gh.object.matrixWorld).normalize()
      : _raycaster.ray.direction.clone().negate();
    spawnSparks(gh.point, gNormal, false, false, 0xbae6fd);
  }

  // Determine muzzle world pos safely
  _muzzlePos.set(0, 0, 0);
  if (weapon.getMuzzleWorldPos) {
    weapon.getMuzzleWorldPos(_muzzlePos);
  }
  if (!Number.isFinite(_muzzlePos.x) || _muzzlePos.distanceToSquared(camera.position) > 4) {
    _muzzlePos.copy(camera.position);
    const fwd = new THREE.Vector3(0, 0, -0.6).applyQuaternion(camera.quaternion);
    const right = new THREE.Vector3(0.18, -0.14, 0).applyQuaternion(camera.quaternion);
    _muzzlePos.add(fwd).add(right);
  }

  const hitPoint = closest
    ? closest.point.clone()
    : _raycaster.ray.origin.clone().addScaledVector(_raycaster.ray.direction, 95);

  let isHeadshotHit = false;

  if (closest) {
    const obj = closest.object;
    const worldNormal = closest.face
      ? closest.face.normal.clone().transformDirection(obj.matrixWorld).normalize()
      : _raycaster.ray.direction.clone().negate();

    // 1. Training Room Reset Button
    if (
      gameMode === 'training' &&
      (obj.userData?.isResetBtn || (currentMap.resetButtonMesh && isDescendantOrSame(obj, currentMap.resetButtonMesh)))
    ) {
      clearBulletDecals();
      weapon.audio?.hitmarker?.();
      triggerHitmarker(false);
      triggerKillBanner('SPRAY WALL CLEARED', false);
      spawnSparks(hitPoint, worldNormal, false, false);
      resetButtonFlash = 0.25;
    }
    // 2. Training Room Recoil Spray Wall -> paint crisp bullet hole decal
    else if (
      gameMode === 'training' &&
      (obj.userData?.isRecoilWall || (currentMap.recoilWallMesh && isDescendantOrSame(obj, currentMap.recoilWallMesh)))
    ) {
      paintBulletDecal(hitPoint, worldNormal);
      spawnSparks(hitPoint, worldNormal, false, false);
    }
    // 2.5. Enemy Destructible Killstreak (Helicopter / Sentry Turret / Bomber)
    else if (obj.userData && obj.userData.streakTarget) {
      const sType = obj.userData.streakType;
      const sId = obj.userData.streakId;
      triggerHitmarker(false);
      weapon.audio?.hitmarker?.();
      spawnSparks(hitPoint, worldNormal, false, false, 0xfbbf24);
      damageStreakEntity(sType, sId, DMG_BODY, player.name, true);
    }
    // 3. Entity Hitbox (Head / Body / Limb)
    else if (obj.userData && obj.userData.hitbox) {
      const hb = obj.userData.hitbox;
      const eType = obj.userData.entityType;
      const eId = obj.userData.entityId;
      isHeadshotHit = hb === 'head';
      const baseDmg = isHeadshotHit ? wStats.dmgHead : hb === 'body' ? wStats.dmgBody : wStats.dmgLimb;
      const dmg = wallbangWindows > 0 && !isHeadshotHit
        ? Math.max(12, Math.round(baseDmg * Math.pow(0.8, Math.min(wallbangWindows, 2))))
        : baseDmg;

      triggerHitmarker(isHeadshotHit);
      spawnSparks(hitPoint, worldNormal, true, isHeadshotHit);

      if (isHeadshotHit) {
        weapon.audio?.headshot?.();
      } else {
        weapon.audio?.hitmarker?.();
      }

      if (eType === 'dummy') {
        const d = trainingDummies.find((x) => x.id === eId);
        if (d && d.alive) {
          trainingStats.hits++;
          if (isHeadshotHit) trainingStats.headshots++;
          d.hp = Math.max(0, d.hp - dmg);
          d.avatar.setHp(d.hp);
          d.avatar.flashHit(isHeadshotHit);
          if (d.hp <= 0) {
            d.alive = false;
            d.deathTime = 0;
            d.respawnTimer = DUMMY_RESPAWN_TIME;
            trainingStats.streak++;
            player.kills++;
            updateHudScore();
            if (isHeadshotHit) {
              triggerKillBanner('HEADSHOT +1', true);
            } else {
              weapon.audio?.kill?.();
              triggerKillBanner('TARGET DOWN', false);
            }
          }
          updateTrainingHud();
        }
      } else if (eType === 'bot') {
        const b = bots.find((x) => x.id === eId);
        if (b && b.alive) {
          damageBot(b, dmg, isHeadshotHit, player, false, wallbangWindows > 0);
        }
      } else if (eType === 'mpbot') {
        const rb = remoteBots.get(eId);
        if (rb && rb.alive) {
          rb.avatar.flashHit(isHeadshotHit);
          wsSend({ type: 'hitBot', botId: eId, damage: dmg, headshot: isHeadshotHit, knife: false });
          if (isHeadshotHit) {
            triggerKillBanner(wallbangWindows > 0 ? 'WINDOW WALLBANG HS +1' : 'HEADSHOT +1', true);
          }
        }
      } else if (eType === 'remote') {
        const rp = remotePlayers.get(eId);
        if (rp && rp.alive) {
          rp.avatar.flashHit(isHeadshotHit);
          wsSend({ type: 'hit', targetId: eId, damage: dmg, headshot: isHeadshotHit });
          if (isHeadshotHit) {
            triggerKillBanner(wallbangWindows > 0 ? 'WINDOW WALLBANG HS +1' : 'HEADSHOT +1', true);
          }
        }
      }
    }
    // 4. World Surface (Wall / Pillar / Floor)
    else {
      spawnSparks(hitPoint, worldNormal, false, false);
    }
  }

  // Spawn golden tracer beam
  spawnTracer(_muzzlePos, hitPoint, isHeadshotHit, false);

  // Broadcast shot to multiplayer room
  if (gameMode === 'mp') {
    wsSend({
      type: 'shot',
      ox: +_muzzlePos.x.toFixed(2),
      oy: +_muzzlePos.y.toFixed(2),
      oz: +_muzzlePos.z.toFixed(2),
      hx: +hitPoint.x.toFixed(2),
      hy: +hitPoint.y.toFixed(2),
      hz: +hitPoint.z.toFixed(2),
      hs: isHeadshotHit,
    });
  }

  // Simple, Predictable Recoil Kick
  const isAds = mouseDownR && !player.reloading;
  const pitchKick = isAds ? 0.0085 : 0.0115;
  const yawKick = Math.sin(player.burstCount * 1.1) * (isAds ? 0.0015 : 0.0022);
  player.burstCount++;
  player.pitch = clamp(player.pitch + pitchKick, -1.48, 1.48);
  player.yaw += yawKick;
  player.recoilRecoverPitch = Math.min(0.18, player.recoilRecoverPitch + pitchKick);
  player.timeSinceShot = 0;
  player.crosshairBloom = Math.min(isAds ? 5.5 : 14.5, player.crosshairBloom + (isAds ? 1.4 : 2.9));

  // Auto-reload on empty mag
  if (player.ammo <= 0) {
    startReload();
  }
}

// ============================================================================
// MULTIPLAYER WEBSOCKET NETCODE (/ws)
// ============================================================================
function wsSend(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function clearRemoteBots() {
  for (const rb of remoteBots.values()) {
    rb.avatar.dispose();
  }
  remoteBots.clear();
}

function closeMultiplayer() {
  if (ws) {
    try {
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      ws.close();
    } catch {}
    ws = null;
  }
  myNetId = null;
  mpHostId = null;
  mpBotCount = 4;
  mpRoomState = 'lobby';
  currentRoomCode = '';
  mpRoster = [];
  for (const rp of remotePlayers.values()) {
    rp.avatar.dispose();
  }
  remotePlayers.clear();
  clearRemoteBots();
}

function ensureRemotePlayer(pInfo) {
  if (!pInfo || !pInfo.id || pInfo.id === myNetId) return null;
  let rp = remotePlayers.get(pInfo.id);
  if (!rp) {
    const avatar = createAvatarMesh(pInfo.color || '#ef4444', pInfo.name || 'Operator', 'remote', pInfo.id);
    avatar.root.position.set(0, -100, 0); // Hidden until first state arrives
    entityGroup.add(avatar.root);
    rp = {
      id: pInfo.id,
      name: pInfo.name || 'Operator',
      color: pInfo.color || '#ef4444',
      pos: new THREE.Vector3(0, 0, 0),
      targetPos: new THREE.Vector3(0, 0, 0),
      yaw: 0,
      targetYaw: 0,
      pitch: 0,
      hp: 100,
      alive: true,
      deathTime: 0,
      initialized: false,
      avatar,
    };
    remotePlayers.set(pInfo.id, rp);
  }
  return rp;
}

function syncRemoteBots(aiList) {
  if (!Array.isArray(aiList)) return;
  const seen = new Set();
  for (const e of aiList) {
    if (!e || !e.id) continue;
    seen.add(e.id);
    let rb = remoteBots.get(e.id);
    const nx = Number(e.x) || 0;
    const ny = Number(e.y) || 0;
    const nz = Number(e.z) || 0;
    const nyaw = Number(e.yaw) || 0;
    if (!rb) {
      const avatar = createAvatarMesh(e.c || '#ef4444', e.n || 'BOT', 'mpbot', e.id);
      avatar.root.position.set(nx, ny, nz);
      avatar.root.rotation.y = nyaw;
      entityGroup.add(avatar.root);
      rb = {
        id: e.id,
        name: e.n || 'BOT',
        color: e.c || '#ef4444',
        isBot: true,
        pos: new THREE.Vector3(nx, ny, nz),
        targetPos: new THREE.Vector3(nx, ny, nz),
        yaw: nyaw,
        targetYaw: nyaw,
        hp: e.hp ?? 100,
        alive: e.a !== 0,
        deathTime: 0,
        kills: Number(e.k) || 0,
        deaths: Number(e.d) || 0,
        initialized: true,
        avatar,
      };
      remoteBots.set(e.id, rb);
    } else {
      rb.targetPos.set(nx, ny, nz);
      rb.targetYaw = nyaw;
      const wasAlive = rb.alive;
      rb.alive = e.a !== 0;
      if (wasAlive && !rb.alive) rb.deathTime = 0;
      if (!wasAlive && rb.alive) {
        rb.pos.copy(rb.targetPos);
        rb.deathTime = 0;
      }
      rb.hp = e.hp ?? 100;
      rb.kills = Number(e.k) || 0;
      rb.deaths = Number(e.d) || 0;
    }
    rb.avatar.setHp(rb.hp, rb.name);
  }
  for (const [id, rb] of remoteBots.entries()) {
    if (!seen.has(id)) {
      rb.avatar.dispose();
      remoteBots.delete(id);
    }
  }
}

function applyLobbyPayload(msg) {
  if (msg.code) currentRoomCode = msg.code;
  if (msg.hostId) mpHostId = msg.hostId;
  if (msg.state) mpRoomState = msg.state;
  if (msg.killLimit !== undefined && msg.killLimit !== null) {
    killLimit = Number(msg.killLimit) || 20;
  }
  if (msg.bots !== undefined && msg.bots !== null) {
    mpBotCount = clamp(Math.floor(Number(msg.bots) || 0), 0, 8);
  }
  if (msg.weaponMode) {
    weaponMode = msg.weaponMode === 'sniper' ? 'sniper' : 'ar';
    if (DOM.inpWeaponMode) DOM.inpWeaponMode.value = weaponMode;
  }
  if (Array.isArray(msg.players)) {
    syncRemoteRoster(msg.players);
  }
}

function renderLobby(customError = null) {
  DOM.lobbyCode.textContent = currentRoomCode || '----';
  DOM.lobbyCount.textContent = `${mpRoster.length} / 8 PLAYERS`;

  DOM.lobbyPlayers.innerHTML = mpRoster
    .map((p) => {
      const isHost = p.id === mpHostId;
      const isMe = p.id === myNetId;
      const isReady = Boolean(p.ready);
      return (
        `<div class="lobby-player-row">` +
        `<div class="lobby-player-left">` +
        `<span class="lobby-dot" style="background:${escapeHtml(p.color || '#38bdf8')}"></span>` +
        `<span>${escapeHtml(p.name || 'Operator')}</span>` +
        `${isMe ? '<span class="you-tag">(YOU)</span>' : ''}` +
        `${isHost ? '<span class="host-tag">HOST</span>' : ''}` +
        `</div>` +
        `<span class="ready-pill ${isReady ? 'is-ready' : 'not-ready'}">${isReady ? 'READY ✓' : 'NOT READY'}</span>` +
        `</div>`
      );
    })
    .join('');

  const amHost = isLobbyHost();
  const me = mpRoster.find((p) => p.id === myNetId);
  const myReady = Boolean(me?.ready);
  const notReadyCount = mpRoster.filter((p) => !p.ready).length;
  const allReady = mpRoster.length >= 1 && notReadyCount === 0;

  DOM.lobbyHostControls.classList.toggle('hidden', !amHost);
  DOM.lobbyGuestSummary.classList.toggle('hidden', amHost);

  if (amHost) {
    if (document.activeElement !== DOM.lobbyBots) {
      DOM.lobbyBots.value = String(mpBotCount);
    }
    DOM.lobbyBotsVal.textContent = String(mpBotCount);
    if (document.activeElement !== DOM.lobbyKills) {
      DOM.lobbyKills.value = String(killLimit);
    }
    if (DOM.lobbyWeaponMode && document.activeElement !== DOM.lobbyWeaponMode) {
      DOM.lobbyWeaponMode.value = weaponMode;
    }
  } else {
    const hostPlayer = mpRoster.find((p) => p.id === mpHostId);
    const hostName = hostPlayer ? hostPlayer.name : 'Host';
    const modeLabel = weaponMode === 'sniper' ? 'ONLY SNIPER (AWM-X)' : 'Standard (M4-X AR)';
    DOM.lobbyGuestSummary.innerHTML =
      `<div><strong>Host:</strong> ${escapeHtml(hostName)}</div>` +
      `<div><strong>Weapon Mode:</strong> ${modeLabel}</div>` +
      `<div><strong>AI Bots:</strong> ${mpBotCount}</div>` +
      `<div><strong>Kill Limit:</strong> First to ${killLimit} Kills</div>` +
      `<div style="margin-top:6px;color:#94a3b8;">Only the Host can edit settings and start once everyone is Ready.</div>`;
  }

  DOM.btnLobbyReady.textContent = myReady ? 'READY ✓ (CLICK TO UNREADY)' : 'READY UP';
  DOM.btnLobbyReady.classList.toggle('btn-ready-on', myReady);
  DOM.btnLobbyReady.classList.toggle('btn-cyan', !myReady);

  DOM.btnLobbyStart.classList.toggle('hidden', !amHost);
  DOM.btnLobbyStart.disabled = !allReady;

  if (customError) {
    DOM.lobbyStatus.textContent = customError;
    DOM.lobbyStatus.style.color = '#f87171';
  } else if (allReady) {
    DOM.lobbyStatus.textContent = amHost
      ? 'All players are Ready! Click START MATCH to deploy.'
      : 'All players are Ready — waiting for Host to start...';
    DOM.lobbyStatus.style.color = '#86efac';
  } else {
    DOM.lobbyStatus.textContent = `Waiting for ${notReadyCount} player${notReadyCount === 1 ? '' : 's'} to click READY UP...`;
    DOM.lobbyStatus.style.color = '#00e5ff';
  }
}

function enterLobby(playersList = null) {
  if (document.pointerLockElement) document.exitPointerLock();
  clearBots();
  clearRemoteBots();
  clearTrainingDummies();
  clearBulletDecals();
  clearFx();
  resetKillstreaks(false);

  gameMode = 'lobby';
  matchEnded = false;
  mouseDownL = false;
  mouseDownR = false;
  for (const k in keys) keys[k] = false;

  if (currentMapKey !== 'mall') {
    loadMap('mall');
  }
  weapon.setScopedOverlayHidden?.(false);
  if (DOM.scopeOverlay) DOM.scopeOverlay.classList.add('hidden');
  DOM.crosshair.classList.remove('hidden');
  weapon.setVisible(false);
  camera.fov = FOV_HIP;
  camera.updateProjectionMatrix();

  DOM.hud.classList.add('hidden');
  DOM.lockPrompt.classList.add('hidden');
  DOM.respawnBanner.classList.add('hidden');
  DOM.scoreboard.classList.add('hidden');
  DOM.screenMenu.classList.remove('active');
  DOM.screenGameOver.classList.remove('active');
  DOM.screenLobby.classList.add('active');

  if (Array.isArray(playersList)) {
    syncRemoteRoster(playersList);
  }
  renderLobby();
}

function copyInviteLink(btnEl) {
  const shareUrl = `${location.origin}${location.pathname}?room=${encodeURIComponent(currentRoomCode)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
  }
  const orig = btnEl.textContent;
  btnEl.textContent = 'COPIED!';
  setTimeout(() => {
    btnEl.textContent = orig;
  }, 1500);
}

function syncRemoteRoster(playersList) {
  if (!Array.isArray(playersList)) return;
  mpRoster = playersList;
  const activeIds = new Set();
  for (const p of playersList) {
    activeIds.add(p.id);
    if (p.id === myNetId) {
      player.kills = p.kills || 0;
      player.deaths = p.deaths || 0;
      updateHudScore();
    } else {
      ensureRemotePlayer(p);
    }
  }
  for (const [id, rp] of remotePlayers.entries()) {
    if (!activeIds.has(id)) {
      rp.avatar.dispose();
      remotePlayers.delete(id);
    }
  }
  if (!DOM.scoreboard.classList.contains('hidden')) {
    renderScoreboard();
  }
}

function connectAndSendRoom(actionPayload) {
  closeMultiplayer();
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${proto}//${location.host}/ws`;
  setMenuStatus('Connecting to Mall Strike server...');

  try {
    ws = new WebSocket(url);
  } catch (err) {
    setMenuStatus('WebSocket unavailable on this host.', true);
    return;
  }

  ws.onerror = () => {
    setMenuStatus('Could not reach multiplayer server. Start server.py!', true);
  };

  ws.onclose = () => {
    if (gameMode === 'mp' || gameMode === 'lobby') {
      returnToMenu('Disconnected from multiplayer room.', true);
    }
  };

  ws.onmessage = (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'welcome':
        myNetId = msg.id;
        wsSend(actionPayload);
        break;

      case 'error':
        if (gameMode === 'lobby' && msg.fatal === false) {
          renderLobby(msg.message || 'Action blocked.');
        } else {
          setMenuStatus(msg.message || 'Room error.', true);
          closeMultiplayer();
        }
        break;

      case 'roomJoined':
        applyLobbyPayload(msg);
        if (mpRoomState === 'playing') {
          startMatch('mp', msg.players || []);
        } else {
          enterLobby(msg.players || []);
        }
        break;

      case 'lobbyUpdate':
        applyLobbyPayload(msg);
        if (gameMode === 'lobby') {
          renderLobby();
        }
        break;

      case 'matchStarted':
        applyLobbyPayload(msg);
        mpRoomState = 'playing';
        startMatch('mp', msg.players || []);
        break;

      case 'playerJoined':
        applyLobbyPayload(msg);
        if (gameMode === 'lobby') {
          renderLobby();
        } else if (msg.player && msg.player.name) {
          pushKillfeed('', '', false, `${msg.player.name} joined the mall`);
        }
        break;

      case 'playerLeft': {
        const left = remotePlayers.get(msg.id);
        const prevHost = mpHostId;
        applyLobbyPayload(msg);
        const promotedToHost = Boolean(myNetId && prevHost !== myNetId && mpHostId === myNetId);
        if (gameMode === 'lobby') {
          renderLobby();
        } else {
          if (left) {
            pushKillfeed('', '', false, `${left.name} left the match`);
          }
          if (promotedToHost && gameMode === 'mp' && !matchEnded && mpBotCount > 0) {
            clearRemoteBots();
            spawnBots(mpBotCount);
          }
        }
        break;
      }

      case 'state': {
        const rp = remotePlayers.get(msg.id);
        if (rp) {
          const nx = Number(msg.x) || 0;
          const ny = Number(msg.y) || 0;
          const nz = Number(msg.z) || 0;
          if (!rp.initialized) {
            rp.pos.set(nx, ny, nz);
            rp.targetPos.set(nx, ny, nz);
            rp.yaw = Number(msg.yaw) || 0;
            rp.targetYaw = rp.yaw;
            rp.initialized = true;
          } else {
            rp.targetPos.set(nx, ny, nz);
            rp.targetYaw = Number(msg.yaw) || 0;
          }
          rp.pitch = Number(msg.pitch) || 0;
          const wasAlive = rp.alive;
          rp.alive = msg.alive !== false;
          if (wasAlive && !rp.alive) rp.deathTime = 0;
          if (!wasAlive && rp.alive) {
            rp.pos.copy(rp.targetPos);
            rp.deathTime = 0;
          }
          rp.hp = msg.hp ?? 100;
          rp.avatar.setHp(rp.hp, rp.name);
        }
        if (msg.id === mpHostId && Array.isArray(msg.ai) && !isMpHost()) {
          syncRemoteBots(msg.ai);
        }
        break;
      }

      case 'botDamaged': {
        if (!isMpHost() || matchEnded) break;
        const b = bots.find((x) => x.id === msg.botId);
        if (b && b.alive) {
          const dmg = clamp(Number(msg.damage) || 34, 1, 120);
          const attacker = remotePlayers.get(msg.fromId) || { id: msg.fromId, name: msg.fromName || 'Operator' };
          damageBot(b, dmg, Boolean(msg.headshot), attacker, Boolean(msg.knife));
        }
        break;
      }

      case 'shot': {
        const o = new THREE.Vector3(msg.ox || 0, msg.oy || 1.4, msg.oz || 0);
        const h = new THREE.Vector3(msg.hx || 0, msg.hy || 1.4, msg.hz || 0);
        spawnTracer(o, h, !!msg.hs, true);
        spawnSparks(h, null, false, !!msg.hs);
        if (o.distanceTo(player.pos) < 34) {
          if (weaponMode === 'sniper') weapon.audio?.sniperShot?.(false);
          else weapon.audio?.gunshot?.(false);
        }
        break;
      }

      case 'damaged': {
        if (!player.alive || matchEnded) break;
        const dmg = clamp(Number(msg.damage) || 34, 1, 120);
        player.hp = Math.max(0, player.hp - dmg);
        updateHudHp();
        triggerDamageFlash(msg.headshot ? 1.0 : 0.72);
        weapon.audio?.damaged?.();
        if (player.hp <= 0) {
          const killerName = msg.fromName || 'Operator';
          const isKnife = Boolean(msg.knife);
          killLocalPlayer(killerName, !!msg.headshot);
          if (isKnife) {
            DOM.respawnKiller.textContent = `KNIFED BY ${killerName.toUpperCase()}`;
          }
          wsSend({
            type: 'killed',
            killerId: msg.fromId,
            killerName,
            headshot: !!msg.headshot,
            knife: isKnife,
          });
        }
        break;
      }

      case 'killFeed': {
        syncRemoteRoster(msg.players);
        if (isMpHost() && msg.killerId && !String(msg.victimId || '').startsWith('bot-')) {
          const killerBot = bots.find((b) => b.id === msg.killerId);
          if (killerBot) {
            killerBot.kills++;
            if (killerBot.kills >= killLimit) {
              wsSend({ type: 'botWin', winnerId: killerBot.id, winnerName: killerBot.name });
            }
          }
        }
        pushKillfeed(msg.killerName || 'Operator', msg.victimName || 'Operator', !!msg.headshot, null, !!msg.knife);
        if (msg.killerId === myNetId) {
          if (msg.bomber) {
            triggerKillBanner('BOMBER STRIKE +1', true);
          } else if (msg.knife) {
            weapon.audio?.kill?.();
            triggerKillBanner('KNIFE TAKEDOWN +1', true);
          } else if (msg.headshot) {
            triggerKillBanner('HEADSHOT +1', true);
          } else {
            weapon.audio?.kill?.();
            triggerKillBanner('ELIMINATION +1', false);
          }
          if (!msg.bomber) {
            onLocalKillAdvanceStreak();
          }
        }
        break;
      }

      case 'streakUnlocked': {
        if (msg.ownerId !== myNetId) {
          announceEnemyStreakReady(msg.ownerName || 'Operator', Number(msg.tier) || 3);
        }
        break;
      }

      case 'streakHeli': {
        spawnReconHeliEntity({
          id: msg.heliId || `heli-${msg.ownerId}-${Date.now()}`,
          ownerId: msg.ownerId,
          ownerName: msg.ownerName || 'Operator',
          color: msg.color || '#38bdf8',
          duration: Number(msg.duration) || 26,
          isLocalOwner: msg.ownerId === myNetId,
        });
        break;
      }

      case 'streakTurret': {
        spawnTurretEntity({
          id: msg.turretId || `tr-${Date.now()}`,
          ownerId: msg.ownerId,
          ownerName: msg.ownerName || 'Operator',
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          z: Number(msg.z) || 0,
          yaw: Number(msg.yaw) || 0,
          color: msg.color || '#fbbf24',
          duration: Number(msg.duration) || 35,
          isLocalOwner: msg.ownerId === myNetId,
        });
        break;
      }

      case 'streakBomber': {
        launchBomberRun({
          id: msg.bomberId || `bm-${msg.ownerId}-${Date.now()}`,
          ownerId: msg.ownerId,
          ownerName: msg.ownerName || 'Operator',
          isLocalOwner: msg.ownerId === myNetId,
        });
        break;
      }

      case 'streakDamage': {
        if (msg.fromId !== myNetId) {
          damageStreakEntity(
            msg.streakType,
            msg.streakId,
            Number(msg.damage) || 34,
            msg.fromName || 'Operator',
            false
          );
        }
        break;
      }

      case 'matchOver': {
        syncRemoteRoster(msg.players);
        endLocalMatch(msg.winnerName || 'Operator');
        break;
      }
    }
  };
}

function updateRemotePlayers(dt) {
  if (gameMode !== 'mp') return;
  const smooth = 1 - Math.exp(-16 * dt);
  for (const rp of remotePlayers.values()) {
    if (!rp.initialized) continue;
    const prevX = rp.pos.x;
    const prevZ = rp.pos.z;
    rp.pos.lerp(rp.targetPos, smooth);
    rp.yaw = lerpAngle(rp.yaw, rp.targetYaw, smooth);
    const speed = Math.hypot(rp.pos.x - prevX, rp.pos.z - prevZ) / Math.max(dt, 0.001);

    if (!rp.alive) rp.deathTime += dt;
    rp.avatar.root.position.copy(rp.pos);
    rp.avatar.root.rotation.y = rp.yaw;
    rp.avatar.animate(dt, speed, rp.alive, rp.deathTime);
  }

  if (!isMpHost()) {
    for (const rb of remoteBots.values()) {
      if (!rb.initialized) continue;
      const prevX = rb.pos.x;
      const prevZ = rb.pos.z;
      rb.pos.lerp(rb.targetPos, smooth);
      rb.yaw = lerpAngle(rb.yaw, rb.targetYaw, smooth);
      const speed = Math.hypot(rb.pos.x - prevX, rb.pos.z - prevZ) / Math.max(dt, 0.001);

      if (!rb.alive) rb.deathTime += dt;
      rb.avatar.root.position.copy(rb.pos);
      rb.avatar.root.rotation.y = rb.yaw;
      rb.avatar.animate(dt, speed, rb.alive, rb.deathTime);
    }
  }

  // Send local state at 20 Hz (Host also attaches compacted AI bot snapshots!)
  netStateAccum += dt;
  if (netStateAccum >= NET_STATE_INTERVAL) {
    netStateAccum = 0;
    const pkt = {
      type: 'state',
      x: +player.pos.x.toFixed(2),
      y: +player.pos.y.toFixed(2),
      z: +player.pos.z.toFixed(2),
      yaw: +player.yaw.toFixed(3),
      pitch: +player.pitch.toFixed(3),
      hp: Math.round(player.hp),
      alive: player.alive,
    };
    if (isMpHost()) {
      pkt.ai = bots.map((b) => ({
        id: b.id,
        n: b.name,
        c: b.color,
        x: +b.pos.x.toFixed(2),
        y: +b.pos.y.toFixed(2),
        z: +b.pos.z.toFixed(2),
        yaw: +b.yaw.toFixed(2),
        hp: Math.round(b.hp),
        a: b.alive ? 1 : 0,
        k: b.kills,
        d: b.deaths,
      }));
    }
    wsSend(pkt);
  }
}

// ============================================================================
// MODE TRANSITIONS (MENU / FFA / TRAINING / MULTIPLAYER)
// ============================================================================
function readProfileInputs() {
  player.name = (DOM.inpName.value || 'Ghost').trim().slice(0, 16) || 'Ghost';
  player.color = DOM.inpColor.value || '#38bdf8';
}

function requestLock() {
  weapon.audio?.unlock?.();
  if (DOM.canvas.requestPointerLock) {
    try {
      const p = DOM.canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }
}

function startMatch(mode, initialRoster = null) {
  readProfileInputs();
  weapon.audio?.unlock?.();

  gameMode = mode;
  matchEnded = false;
  player.kills = 0;
  player.deaths = 0;
  DOM.hudKillfeed.innerHTML = '';

  clearBots();
  clearRemoteBots();
  clearTrainingDummies();

  if (mode !== 'mp' && DOM.inpWeaponMode) {
    weaponMode = DOM.inpWeaponMode.value === 'sniper' ? 'sniper' : 'ar';
  }
  if (DOM.inpArScope) selectedArScope = DOM.inpArScope.value || 'ar_reddot';
  if (DOM.inpSniperScope) selectedSniperScope = DOM.inpSniperScope.value || 'sn_8x';
  applyWeaponAndScopeConfig();

  if (mode === 'training') {
    loadMap('training');
    trainingStats.hits = 0;
    trainingStats.headshots = 0;
    trainingStats.streak = 0;
    updateTrainingHud();
    spawnTrainingDummies();

    DOM.hudModeBadge.textContent = weaponMode === 'sniper' ? 'SNIPER TRAINING RANGE' : 'AIM & RECOIL TRAINING';
    DOM.hudRoomBadge.classList.add('hidden');
    DOM.hudTrainStats.classList.remove('hidden');
  } else if (mode === 'ffa') {
    killLimit = 20;
    if (currentMapKey !== 'mall') loadMap('mall');
    else {
      clearBulletDecals();
      clearFx();
    }
    const botCount = parseInt(DOM.inpBots.value, 10) || 5;
    spawnBots(botCount);

    DOM.hudModeBadge.textContent = weaponMode === 'sniper'
      ? `ONLY SNIPER FFA · FIRST TO ${killLimit}`
      : `MALL FFA · FIRST TO ${killLimit}`;
    DOM.hudRoomBadge.classList.add('hidden');
    DOM.hudTrainStats.classList.add('hidden');
  } else if (mode === 'mp') {
    if (currentMapKey !== 'mall') loadMap('mall');
    else {
      clearBulletDecals();
      clearFx();
    }
    syncRemoteRoster(initialRoster || []);
    if (myNetId === mpHostId && mpBotCount > 0) {
      spawnBots(mpBotCount);
    }

    const modeTag = weaponMode === 'sniper' ? 'ONLY SNIPER MP' : 'MULTIPLAYER FFA';
    DOM.hudModeBadge.textContent = `${modeTag} · ${mpBotCount} BOTS · FIRST TO ${killLimit}`;
    DOM.hudRoomCode.textContent = currentRoomCode;
    DOM.hudRoomBadge.classList.remove('hidden');
    DOM.hudTrainStats.classList.add('hidden');
  }

  spawnLocalPlayer(true);
  resetKillstreaks(mode !== 'training');
  updateHudScore();
  weapon.setVisible(true);

  DOM.screenMenu.classList.remove('active');
  DOM.screenLobby.classList.remove('active');
  DOM.screenGameOver.classList.remove('active');
  DOM.hud.classList.remove('hidden');
  DOM.scoreboard.classList.add('hidden');
  DOM.lockPrompt.classList.add('hidden');

  requestLock();
}

function returnToMenu(statusMsg = 'Ready — Click any mode to lock mouse and play.', isErr = false) {
  if (document.pointerLockElement) document.exitPointerLock();
  closeMultiplayer();
  clearBots();
  clearRemoteBots();
  clearTrainingDummies();
  clearBulletDecals();
  clearFx();
  resetKillstreaks(false);

  gameMode = 'menu';
  matchEnded = false;
  mouseDownL = false;
  mouseDownR = false;
  for (const k in keys) keys[k] = false;

  if (currentMapKey !== 'mall') {
    loadMap('mall');
  }
  weapon.setScopedOverlayHidden?.(false);
  if (DOM.scopeOverlay) DOM.scopeOverlay.classList.add('hidden');
  DOM.crosshair.classList.remove('hidden');
  weapon.setVisible(false);
  camera.fov = FOV_HIP;
  camera.updateProjectionMatrix();

  DOM.hud.classList.add('hidden');
  DOM.lockPrompt.classList.add('hidden');
  DOM.respawnBanner.classList.add('hidden');
  DOM.scoreboard.classList.add('hidden');
  DOM.screenLobby.classList.remove('active');
  DOM.screenGameOver.classList.remove('active');
  DOM.screenMenu.classList.add('active');
  setMenuStatus(statusMsg, isErr);
}

// ============================================================================
// FAIR AIM ASSIST (ROTATIONAL CHEST TRACKING + STICKY SLOWDOWN, NO WALLHACK)
// ============================================================================
function findAimAssistTarget(isAds) {
  if (!currentMap || !player.alive || matchEnded) return null;

  const candidates = [];
  if (gameMode === 'training') {
    for (const d of trainingDummies) {
      if (d.alive) candidates.push(d.avatar.root.position);
    }
  } else if (gameMode === 'ffa') {
    for (const b of bots) {
      if (b.alive) candidates.push(b.pos);
    }
  } else if (gameMode === 'mp') {
    for (const rp of remotePlayers.values()) {
      if (rp.alive && rp.initialized) candidates.push(rp.pos);
    }
    if (isMpHost()) {
      for (const b of bots) {
        if (b.alive) candidates.push(b.pos);
      }
    } else {
      for (const rb of remoteBots.values()) {
        if (rb.alive && rb.initialized) candidates.push(rb.pos);
      }
    }
  }
  if (!candidates.length) return null;

  const eyeX = player.pos.x;
  const eyeY = player.pos.y + EYE_HEIGHT;
  const eyeZ = player.pos.z;
  const cosP = Math.cos(player.pitch);
  const fwdX = -Math.sin(player.yaw) * cosP;
  const fwdY = Math.sin(player.pitch);
  const fwdZ = -Math.cos(player.yaw) * cosP;

  const maxCone = isAds ? 0.115 : 0.095; // ~6.6 deg ADS, ~5.4 deg hip
  const minDot = Math.cos(maxCone);
  const maxDist = 34;

  let best = null;
  let bestAng = maxCone;

  for (let i = 0; i < candidates.length; i++) {
    const tp = candidates[i];
    const dx = tp.x - eyeX;
    // Track upper chest (+1.24m), never snapping to head so headshots remain earned
    const dy = (tp.y + 1.24) - eyeY;
    const dz = tp.z - eyeZ;
    const dist3D = Math.hypot(dx, dy, dz);
    if (dist3D < 0.8 || dist3D > maxDist) continue;

    const dot = (dx * fwdX + dy * fwdY + dz * fwdZ) / dist3D;
    if (dot < minDot) continue;

    const ang = Math.acos(clamp(dot, -1, 1));
    if (ang >= bestAng) continue;

    // Never pull through walls or pillars
    if (!hasLineOfSight(player.pos, tp)) continue;

    const aimYaw = Math.atan2(-dx, -dz);
    const twoPi = Math.PI * 2;
    const dyaw = (((aimYaw - player.yaw + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
    const horizD = Math.max(0.4, Math.hypot(dx, dz));
    const aimPitch = clamp(Math.atan2(dy, horizD), -1.48, 1.48);
    const dpitch = aimPitch - player.pitch;

    bestAng = ang;
    best = {
      ang,
      dyaw,
      dpitch,
      coneWeight: clamp(1 - ang / maxCone, 0, 1),
    };
  }
  return best;
}

// ============================================================================
// PLAYER MOVEMENT, PHYSICS & CAMERA UPDATE
// ============================================================================
function updatePlayer(dt) {
  // Handle Respawn Countdown (1.2s -> 0.0s)
  if (!player.alive) {
    player.respawnTimer -= dt;
    DOM.respawnSec.textContent = Math.max(0, player.respawnTimer).toFixed(1);
    if (player.respawnTimer <= 0) {
      spawnLocalPlayer(false);
    }
    // Gentle camera tilt down while dead
    camera.position.set(player.pos.x, player.pos.y + 0.55, player.pos.z);
    camera.rotation.set(-0.35, player.yaw, 0.25);
    return;
  }

  // Reload timer
  if (player.reloading) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      player.reloading = false;
      player.ammo = getWeaponStats().magSize;
      updateHudAmmo();
    }
  }

  // Close-Quarter Knife Execution Cutscene Mode OR Standard Auto-Sprint / Shift Crouch Movement
  if (player.knifeCooldown > 0) player.knifeCooldown -= dt;

  if (player.knifeExec) {
    const ex = player.knifeExec;
    ex.timer -= dt;
    const tRef = ex.target?.ref;
    const tp = ex.target?.type === 'dummy' ? tRef?.avatar?.root?.position : tRef?.pos;
    if (tp && tRef && tRef.alive) {
      // Smoothly lunge into stab distance while locking camera onto victim chest
      const dx = tp.x - player.pos.x;
      const dz = tp.z - player.pos.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d > 1.12) {
        const step = Math.min(d - 1.12, 7.5 * dt);
        player.pos.x += (dx / d) * step;
        player.pos.z += (dz / d) * step;
        resolveCollisions(player.pos, PLAYER_RADIUS, PLAYER_HEIGHT);
      }
      const aimYaw = Math.atan2(-dx, -dz);
      const aimPitch = Math.atan2((tp.y + 1.28) - (player.pos.y + EYE_HEIGHT), Math.max(0.5, d));
      player.yaw = lerpAngle(player.yaw, aimYaw, 1 - Math.exp(-18 * dt));
      player.pitch = lerp(player.pitch, clamp(aimPitch, -1.1, 1.1), 1 - Math.exp(-18 * dt));
    }
    if (!ex.struck && ex.timer <= KNIFE_EXEC_DUR - 0.21) {
      ex.struck = true;
      strikeKnifeTarget(ex.target);
    }
    camera.position.set(player.pos.x, player.pos.y + EYE_HEIGHT, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    // Dramatic close-up FOV punch during the stab plunge
    const execTargetFov = ex.timer > 0.14 ? FOV_KNIFE_EXEC : FOV_HIP;
    player.currentFov = lerp(player.currentFov, execTargetFov, 1 - Math.exp(-18 * dt));
    camera.fov = player.currentFov;
    camera.updateProjectionMatrix();
    weapon.update(dt, { moving: false, speed: 0, sprinting: false, ads: false, grounded: player.grounded, reloading: false, reloadProgress: 0, firing: false });
    if (ex.timer <= 0) {
      player.knifeExec = null;
    }
    return;
  }

  // Fire cooldown & Full-Auto LMB
  if (player.fireCooldown > 0) {
    player.fireCooldown -= dt;
  }
  if (pointerLocked && mouseDownL && !player.reloading && player.fireCooldown <= 0 && !matchEnded) {
    fireLocalWeapon();
  }

  // Smooth Recoil Recovery when pausing fire
  player.timeSinceShot += dt;
  if (player.timeSinceShot > 0.11 && player.recoilRecoverPitch > 0) {
    const rec = Math.min(player.recoilRecoverPitch, dt * 0.095);
    player.pitch = clamp(player.pitch - rec, -1.48, 1.48);
    player.recoilRecoverPitch -= rec;
  }
  if (player.timeSinceShot > 0.24) {
    player.burstCount = 0;
  }

  // Movement Input: WASD Move, Shift = Sprint, RMB = ADS Zoom
  const isAds = pointerLocked && mouseDownR && !player.reloading;
  const isSprinting = pointerLocked && Boolean(keys.ShiftLeft || keys.ShiftRight) && !isAds && Boolean(keys.KeyW);

  let wishX = 0;
  let wishZ = 0;
  if (pointerLocked) {
    if (keys.KeyW) wishZ -= 1;
    if (keys.KeyS) wishZ += 1;
    if (keys.KeyA) wishX -= 1;
    if (keys.KeyD) wishX += 1;
  }

  const wishLen = Math.hypot(wishX, wishZ);
  const targetSpeed = isAds ? ADS_SPEED : isSprinting ? SPRINT_SPEED : WALK_SPEED;
  let vx = 0;
  let vz = 0;

  if (wishLen > 0) {
    wishX /= wishLen;
    wishZ /= wishLen;
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    // Three.js camera forward is (-sinY, -cosY), right is (cosY, -sinY)
    const worldX = wishX * cosY + wishZ * sinY;
    const worldZ = -wishX * sinY + wishZ * cosY;
    vx = worldX * targetSpeed;
    vz = worldZ * targetSpeed;
  }

  const accel = player.grounded ? 18 : 6.5;
  const blend = 1 - Math.exp(-accel * dt);
  player.vel.x = lerp(player.vel.x, vx, blend);
  player.vel.z = lerp(player.vel.z, vz, blend);

  // Jump
  if (pointerLocked && keys.Space && player.grounded) {
    player.vel.y = JUMP_VEL;
    player.grounded = false;
  }

  // Apply Horizontal + Vertical Physics
  const wasGrounded = player.grounded;
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;

  player.vel.y += GRAVITY * dt;
  player.pos.y += player.vel.y * dt;

  // Ramp & Mezzanine Floor Support
  const supportY = getSupportY(player.pos.x, player.pos.z, player.pos.y);
  if (player.pos.y <= supportY) {
    player.pos.y = supportY;
    player.vel.y = 0;
    player.grounded = true;
  } else if (wasGrounded && player.vel.y <= 0 && player.pos.y - supportY <= 0.55) {
    // Smooth ramp descent without micro-bouncing
    player.pos.y = supportY;
    player.vel.y = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  // Player AABB Cylinder Collision
  resolveCollisions(player.pos, PLAYER_RADIUS, PLAYER_HEIGHT);

  // Rhythmic footsteps
  const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
  if (player.grounded && horizSpeed > 1.4) {
    player.strideDist += horizSpeed * dt;
    const stepLen = isSprinting ? 2.55 : 2.1;
    if (player.strideDist >= stepLen) {
      player.strideDist = 0;
      weapon.audio?.footstep?.();
    }
  } else {
    player.strideDist = 0;
  }

  // Fixed 40% Aim Assist: soft rotational tracking while engaging + reticle friction weight
  const assistStrength = AIM_ASSIST_STRENGTH;
  if (pointerLocked && !matchEnded && assistStrength > 0.01) {
    const aa = findAimAssistTarget(isAds);
    player.aimAssistWeight = aa ? aa.coneWeight * assistStrength : 0;
    DOM.crosshair.classList.toggle('assist-on', Boolean(aa));

    const nowMs = performance.now();
    const isEngaging = isAds || mouseDownL || horizSpeed > 0.6 || (nowMs - player.lastMouseMoveMs) < 260;
    const notFlicking = (nowMs - player.lastFastFlickMs) > 130;

    if (aa && aa.ang > 0.012 && isEngaging && notFlicking) {
      const pullRate = assistStrength * (isAds ? 4.4 : 2.8) * (0.35 + 0.65 * aa.coneWeight);
      const factor = 1 - Math.exp(-pullRate * dt);
      player.yaw += clamp(aa.dyaw * factor, -0.018, 0.018);
      player.pitch = clamp(player.pitch + clamp(aa.dpitch * factor * 0.65, -0.012, 0.012), -1.48, 1.48);
    }
  } else {
    player.aimAssistWeight = 0;
    DOM.crosshair.classList.remove('assist-on');
  }

  // Eye Camera Position, Rotation & ADS FOV Lerp
  camera.position.set(player.pos.x, player.pos.y + EYE_HEIGHT, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);

  const activeScope = getActiveScope();
  const targetFov = isAds ? activeScope.fov : FOV_HIP;
  if (Math.abs(player.currentFov - targetFov) > 0.05) {
    player.currentFov = lerp(player.currentFov, targetFov, 1 - Math.exp(-16 * dt));
    camera.fov = player.currentFov;
    camera.updateProjectionMatrix();
  }

  // Optical Long-Range Scope Lens Overlay (4x ACOG / 8x Mil-Dot / 12x Ballistic)
  const showOpticalLens = isAds && Boolean(activeScope.overlay) && player.currentFov < FOV_HIP - 12;
  if (DOM.scopeOverlay) {
    DOM.scopeOverlay.classList.toggle('hidden', !showOpticalLens);
  }
  DOM.crosshair.classList.toggle('hidden', showOpticalLens);
  weapon.setScopedOverlayHidden?.(showOpticalLens);
  if (showOpticalLens && DOM.scopeRangeTag && currentMap) {
    _raycaster.setFromCamera({ x: 0, y: 0 }, camera);
    _raycaster.near = 0.2;
    _raycaster.far = 120;
    const rh = _raycaster.intersectObjects(currentMap.shootables, false);
    const d = rh.length ? rh[0].distance : 99;
    DOM.scopeRangeTag.textContent = `DIST: ${d.toFixed(1)}m`;
  }

  // Dynamic Crosshair Spread
  player.crosshairBloom = Math.max(0, player.crosshairBloom - dt * 24);
  const targetSpread =
    (isAds ? 2.0 : 6.0) +
    horizSpeed * (isAds ? 0.2 : 0.65) +
    (player.grounded ? 0 : 7.5) +
    player.crosshairBloom;
  player.currentSpread = lerp(player.currentSpread, targetSpread, 1 - Math.exp(-18 * dt));
  DOM.crosshair.style.setProperty('--spread', `${player.currentSpread.toFixed(1)}px`);

  // Close-Quarter Knife Takedown Prompt check
  if (pointerLocked && player.knifeCooldown <= 0) {
    player.nearKnifeTarget = findNearestKnifeTarget(KNIFE_EXEC_RANGE);
  } else {
    player.nearKnifeTarget = null;
  }
  if (DOM.knifePrompt) {
    if (player.nearKnifeTarget) {
      if (DOM.knifeTarget) DOM.knifeTarget.textContent = player.nearKnifeTarget.name.toUpperCase();
      DOM.knifePrompt.classList.remove('hidden');
    } else {
      DOM.knifePrompt.classList.add('hidden');
    }
  }

  // Update 1st-Person AR-15 Viewmodel (never cant sideways while firing!)
  const reloadProgress = player.reloading ? clamp(1 - player.reloadTimer / getWeaponStats().reloadTime, 0, 1) : 0;
  weapon.update(dt, {
    moving: horizSpeed > 0.5 && player.grounded,
    speed: horizSpeed,
    sprinting: isSprinting && horizSpeed > 2.0 && !mouseDownL,
    ads: isAds,
    grounded: player.grounded,
    reloading: player.reloading,
    reloadProgress,
    firing: pointerLocked && mouseDownL && !player.reloading && player.ammo > 0,
  });
}

// ============================================================================
// HUD TRANSIENT TIMERS UPDATE
// ============================================================================
function updateHudTimers(dt) {
  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) {
      DOM.hitmarker.classList.add('hidden');
    }
  }
  if (damageFlashAlpha > 0) {
    damageFlashAlpha = Math.max(0, damageFlashAlpha - dt * 2.8);
    DOM.damageFlash.style.opacity = damageFlashAlpha.toFixed(2);
  }
  if (killBannerTimer > 0) {
    killBannerTimer -= dt;
    if (killBannerTimer <= 0) {
      DOM.killBanner.classList.add('hidden');
    }
  }
  if (resetButtonFlash > 0 && currentMap?.resetButtonMesh?.material?.emissive) {
    resetButtonFlash = Math.max(0, resetButtonFlash - dt);
    currentMap.resetButtonMesh.material.emissiveIntensity = resetButtonFlash > 0 ? 2.2 : 0.6;
  }
}

// ============================================================================
// INPUT & UI EVENT LISTENERS
// ============================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

DOM.inpSens.addEventListener('input', () => {
  DOM.sensVal.textContent = parseFloat(DOM.inpSens.value).toFixed(1);
});

DOM.inpBots.addEventListener('input', () => {
  DOM.botsVal.textContent = DOM.inpBots.value;
});

DOM.inpMpBots.addEventListener('input', () => {
  DOM.mpBotsVal.textContent = DOM.inpMpBots.value;
});

DOM.btnPlayFfa.addEventListener('click', () => {
  startMatch('ffa');
});

if (DOM.btnPlaySniper) {
  DOM.btnPlaySniper.addEventListener('click', () => {
    weaponMode = 'sniper';
    if (DOM.inpWeaponMode) DOM.inpWeaponMode.value = 'sniper';
    startMatch('ffa');
  });
}

if (DOM.inpWeaponMode) {
  DOM.inpWeaponMode.addEventListener('change', () => {
    weaponMode = DOM.inpWeaponMode.value === 'sniper' ? 'sniper' : 'ar';
  });
}
if (DOM.inpArScope) {
  DOM.inpArScope.addEventListener('change', () => {
    selectedArScope = DOM.inpArScope.value || 'ar_reddot';
  });
}
if (DOM.inpSniperScope) {
  DOM.inpSniperScope.addEventListener('change', () => {
    selectedSniperScope = DOM.inpSniperScope.value || 'sn_8x';
  });
}

DOM.btnPlayTrain.addEventListener('click', () => {
  startMatch('training');
});

DOM.btnCreateRoom.addEventListener('click', () => {
  readProfileInputs();
  weapon.audio?.unlock?.();
  const parsedBots = parseInt(DOM.inpMpBots.value, 10);
  const botsReq = Number.isFinite(parsedBots) ? clamp(parsedBots, 0, 8) : 4;
  const wm = DOM.inpWeaponMode && DOM.inpWeaponMode.value === 'sniper' ? 'sniper' : 'ar';
  weaponMode = wm;
  connectAndSendRoom({
    type: 'createRoom',
    name: player.name,
    color: player.color,
    password: DOM.inpRoomPass.value || '',
    killLimit: 20,
    bots: botsReq,
    weaponMode: wm,
  });
});

DOM.btnJoinRoom.addEventListener('click', () => {
  readProfileInputs();
  weapon.audio?.unlock?.();
  const code = (DOM.inpRoomCode.value || '').trim().toUpperCase().slice(0, 4);
  if (code.length < 2) {
    setMenuStatus('Enter a 4-letter Room Code to join.', true);
    DOM.inpRoomCode.focus();
    return;
  }
  connectAndSendRoom({
    type: 'joinRoom',
    code,
    password: DOM.inpRoomPass.value || '',
    name: player.name,
    color: player.color,
  });
});

DOM.btnCopyLink.addEventListener('click', (e) => {
  e.stopPropagation();
  copyInviteLink(DOM.btnCopyLink);
});

DOM.btnLobbyCopy.addEventListener('click', () => {
  copyInviteLink(DOM.btnLobbyCopy);
});

DOM.lobbyBots.addEventListener('input', () => {
  if (!isLobbyHost()) return;
  const n = parseInt(DOM.lobbyBots.value, 10);
  mpBotCount = Number.isFinite(n) ? clamp(n, 0, 8) : 4;
  DOM.lobbyBotsVal.textContent = String(mpBotCount);
  wsSend({ type: 'configure', bots: mpBotCount, killLimit, weaponMode });
});

DOM.lobbyKills.addEventListener('change', () => {
  if (!isLobbyHost()) return;
  const kl = parseInt(DOM.lobbyKills.value, 10);
  killLimit = Number.isFinite(kl) ? clamp(kl, 5, 50) : 20;
  wsSend({ type: 'configure', bots: mpBotCount, killLimit, weaponMode });
});

if (DOM.lobbyWeaponMode) {
  DOM.lobbyWeaponMode.addEventListener('change', () => {
    if (!isLobbyHost()) return;
    weaponMode = DOM.lobbyWeaponMode.value === 'sniper' ? 'sniper' : 'ar';
    if (DOM.inpWeaponMode) DOM.inpWeaponMode.value = weaponMode;
    wsSend({ type: 'configure', bots: mpBotCount, killLimit, weaponMode });
  });
}

DOM.btnLobbyReady.addEventListener('click', () => {
  const me = mpRoster.find((p) => p.id === myNetId);
  const nextReady = !Boolean(me?.ready);
  wsSend({ type: 'setReady', ready: nextReady });
});

DOM.btnLobbyStart.addEventListener('click', () => {
  if (!isLobbyHost()) return;
  wsSend({ type: 'startMatch' });
});

DOM.btnLobbyLeave.addEventListener('click', () => {
  returnToMenu('Left multiplayer lobby.');
});

DOM.btnResumePlay.addEventListener('click', () => {
  requestLock();
});

DOM.btnExitMenu.addEventListener('click', () => {
  returnToMenu();
});

DOM.btnPlayAgain.addEventListener('click', () => {
  DOM.screenGameOver.classList.remove('active');
  matchEnded = false;
  if (gameMode === 'mp') {
    enterLobby(mpRoster);
    wsSend({ type: 'syncLobby' });
  } else {
    startMatch(gameMode === 'training' ? 'training' : 'ffa');
  }
});

DOM.btnGoMenu.addEventListener('click', () => {
  returnToMenu();
});

DOM.canvas.addEventListener('click', () => {
  if (gameMode !== 'menu' && gameMode !== 'lobby' && !matchEnded && !pointerLocked) {
    requestLock();
  }
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === DOM.canvas;
  if (pointerLocked) {
    DOM.lockPrompt.classList.add('hidden');
  } else {
    mouseDownL = false;
    mouseDownR = false;
    for (const k in keys) keys[k] = false;
    DOM.scoreboard.classList.add('hidden');
    if (gameMode !== 'menu' && gameMode !== 'lobby' && !matchEnded) {
      DOM.lockPrompt.classList.remove('hidden');
    }
  }
});

document.addEventListener('mousemove', (e) => {
  if (!pointerLocked || gameMode === 'menu' || gameMode === 'lobby' || matchEnded || !player.alive || player.knifeExec) return;
  // Guard against spurious first-frame pointer-lock spikes
  if (Math.abs(e.movementX) > 320 || Math.abs(e.movementY) > 320) return;

  const nowMs = performance.now();
  player.lastMouseMoveMs = nowMs;
  if (Math.hypot(e.movementX, e.movementY) > 22) {
    player.lastFastFlickMs = nowMs;
  }

  const sens = parseFloat(DOM.inpSens.value) || 1.0;
  const adsMult = mouseDownR && !player.reloading ? getActiveScope().sensMult : 1.0;
  const frictionMult = 1 - clamp((player.aimAssistWeight || 0) * 0.42, 0, 0.42);
  const scale = 0.0020 * sens * adsMult * frictionMult;

  player.yaw -= e.movementX * scale;
  const dy = e.movementY * scale;
  player.pitch = clamp(player.pitch - dy, -1.48, 1.48);

  // If the player pulls down to compensate recoil, consume recovery buffer so aim never snaps downward
  if (dy > 0 && player.recoilRecoverPitch > 0) {
    player.recoilRecoverPitch = Math.max(0, player.recoilRecoverPitch - dy);
  }
});

window.addEventListener('mousedown', (e) => {
  if (!pointerLocked || gameMode === 'menu' || gameMode === 'lobby' || matchEnded) return;
  if (e.button === 0) mouseDownL = true;
  if (e.button === 2) mouseDownR = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDownL = false;
  if (e.button === 2) mouseDownR = false;
});

window.addEventListener('contextmenu', (e) => {
  if (gameMode !== 'menu' && gameMode !== 'lobby') e.preventDefault();
});

window.addEventListener('keydown', (e) => {
  if (gameMode === 'menu' || gameMode === 'lobby') return;

  if (e.code === 'Tab') {
    e.preventDefault();
    if (!matchEnded && gameMode !== 'training') {
      renderScoreboard();
      DOM.scoreboard.classList.remove('hidden');
    }
    return;
  }

  keys[e.code] = true;

  if (e.code === 'KeyR' && pointerLocked && !matchEnded) {
    startReload();
  }
  if (e.code === 'KeyC' && !e.repeat && !matchEnded && gameMode !== 'menu' && gameMode !== 'lobby') {
    cycleActiveScope();
  }
  if ((e.code === 'KeyE' || e.code === 'KeyV') && !e.repeat && pointerLocked && !matchEnded) {
    startKnifeAction();
  }
  if (!e.repeat && !matchEnded && (gameMode === 'ffa' || gameMode === 'mp')) {
    if (e.code === 'Digit1') activateHeliStreak();
    else if (e.code === 'Digit2') activateTurretStreak();
    else if (e.code === 'Digit3') activateBomberStreak();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') {
    DOM.scoreboard.classList.add('hidden');
    return;
  }
  keys[e.code] = false;
});

// ============================================================================
// MAIN ANIMATION LOOP
// ============================================================================
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (gameMode === 'menu' || gameMode === 'lobby') {
    // Live 3D Mall Atrium Camera Orbit Preview behind the menu / waiting room card
    menuOrbitAngle += dt * 0.22;
    const radius = 14.5;
    camera.position.set(
      Math.cos(menuOrbitAngle) * radius,
      6.4 + Math.sin(menuOrbitAngle * 1.5) * 0.7,
      Math.sin(menuOrbitAngle) * radius
    );
    camera.lookAt(0, 2.2, 0);
  } else {
    updatePlayer(dt);
    if (gameMode === 'training') {
      updateTrainingDummies(dt);
    } else if (gameMode === 'ffa') {
      updateBots(dt);
    } else if (gameMode === 'mp') {
      if (isMpHost()) updateBots(dt);
      updateRemotePlayers(dt);
    }
    updateFx(dt);
    updateKillstreaks(dt);
    updateHudTimers(dt);
  }

  renderer.render(scene, camera);
}

// ============================================================================
// KILLSTREAK ENGINE (3: HELI RADAR · 5: SENTRY TURRET · 8: BOMBER STRIKE)
// ============================================================================
const HELI_DURATION = 26.0;
const TURRET_DURATION = 35.0;
const TURRET_RANGE = 22.0;
const TURRET_FIRE_CD = 0.24;
const TURRET_DAMAGE = 26;

const minimapCtx = DOM.minimapCanvas ? DOM.minimapCanvas.getContext('2d') : null;

const ks = {
  enabled: false,
  streak: 0,
  readyHeli: false,
  readyTurret: false,
  readyBomber: false,
  localHeliTime: 0,
  radarSweep: 0,
  minimapAccum: 0,
  alertTimer: 0,
  helis: [],
  turrets: [],
  bombers: [],
  bomberFx: [],
  clock: 0,
};

function showStreakAlert(text, isDanger = false, duration = 3.2) {
  if (!DOM.streakAlert) return;
  DOM.streakAlert.textContent = text;
  DOM.streakAlert.classList.toggle('danger', Boolean(isDanger));
  DOM.streakAlert.classList.remove('hidden');
  ks.alertTimer = duration;
}

function updateStreakHud() {
  if (!DOM.streakDock) return;
  if (!ks.enabled) {
    DOM.streakDock.classList.add('hidden');
    if (DOM.minimapWrap) DOM.minimapWrap.classList.add('hidden');
    return;
  }
  DOM.streakDock.classList.remove('hidden');
  if (DOM.minimapWrap) DOM.minimapWrap.classList.remove('hidden');
  if (DOM.hudStreakVal) DOM.hudStreakVal.textContent = String(ks.streak);

  const heliActive = ks.localHeliTime > 0;
  if (DOM.streakSlotHeli && DOM.skStateHeli) {
    DOM.streakSlotHeli.classList.toggle('ready', ks.readyHeli && !heliActive);
    DOM.streakSlotHeli.classList.toggle('active', heliActive);
    DOM.skStateHeli.textContent = heliActive
      ? `ACTIVE ${Math.ceil(ks.localHeliTime)}s`
      : ks.readyHeli
        ? 'PRESS [1]!'
        : `${Math.min(ks.streak, 3)} / 3`;
  }

  const ownTurret = ks.turrets.find((t) => t.isLocalOwner);
  if (DOM.streakSlotTurret && DOM.skStateTurret) {
    DOM.streakSlotTurret.classList.toggle('ready', ks.readyTurret);
    DOM.streakSlotTurret.classList.toggle('active', Boolean(ownTurret) && !ks.readyTurret);
    DOM.skStateTurret.textContent = ks.readyTurret
      ? 'PRESS [2]!'
      : ownTurret
        ? `ACTIVE ${Math.ceil(ownTurret.timeLeft)}s`
        : `${Math.min(ks.streak, 5)} / 5`;
  }

  const bomberFlying = ks.bombers.some((b) => b.isLocalOwner);
  if (DOM.streakSlotBomber && DOM.skStateBomber) {
    DOM.streakSlotBomber.classList.toggle('ready', ks.readyBomber);
    DOM.streakSlotBomber.classList.toggle('active', bomberFlying && !ks.readyBomber);
    DOM.skStateBomber.textContent = ks.readyBomber
      ? 'PRESS [3]!'
      : bomberFlying
        ? 'INBOUND!'
        : `${Math.min(ks.streak, 8)} / 8`;
  }

  if (DOM.minimapWrap && DOM.minimapStatus) {
    DOM.minimapWrap.classList.toggle('radar-active', heliActive);
    DOM.minimapStatus.classList.toggle('active', heliActive);
    DOM.minimapStatus.textContent = heliActive
      ? `HELI RECON · ${Math.ceil(ks.localHeliTime)}s`
      : 'RADAR OFFLINE · 3-KILL HELI';
  }
}

function clearKillstreakEntities() {
  for (const h of ks.helis) {
    scene.remove(h.mesh.root);
    h.mesh.dispose();
  }
  ks.helis.length = 0;

  for (const t of ks.turrets) {
    scene.remove(t.mesh.root);
    t.mesh.dispose();
  }
  ks.turrets.length = 0;

  for (const b of ks.bombers) {
    scene.remove(b.jet.root);
    b.jet.dispose();
    for (const fb of b.bombs) {
      scene.remove(fb.mesh.root);
      fb.mesh.dispose();
    }
  }
  ks.bombers.length = 0;

  for (const fx of ks.bomberFx) {
    for (const m of fx.meshes) scene.remove(m);
    for (const mat of fx.mats) mat.dispose();
  }
  ks.bomberFx.length = 0;
}

function resetKillstreaks(enabled) {
  clearKillstreakEntities();
  ks.enabled = Boolean(enabled);
  ks.streak = 0;
  ks.readyHeli = false;
  ks.readyTurret = false;
  ks.readyBomber = false;
  ks.localHeliTime = 0;
  ks.alertTimer = 0;
  if (DOM.streakAlert) DOM.streakAlert.classList.add('hidden');
  updateStreakHud();
}

const HELI_MAX_HP = 150;
const TURRET_MAX_HP = 140;
const BOMBER_MAX_HP = 120;

function announceEnemyStreakReady(ownerName, tier) {
  const up = String(ownerName || 'RIVAL').toUpperCase();
  if (tier === 3) {
    showStreakAlert(`⚠ ${up} HIT 3 KILLS — RECON HELICOPTER READY!`, true, 3.8);
    streakAudio.announce(`Heads up! ${ownerName} hit a 3-kill streak and unlocked Recon Helicopter!`);
    pushKillfeed('', '', false, `${ownerName} unlocked RECON HELICOPTER (3-streak)`);
  } else if (tier === 5) {
    showStreakAlert(`⚠ ${up} HIT 5 KILLS — SENTRY TURRET READY!`, true, 3.8);
    streakAudio.announce(`Watch out! ${ownerName} hit a 5-kill streak and unlocked Sentry Auto-Turret!`);
    pushKillfeed('', '', false, `${ownerName} unlocked SENTRY TURRET (5-streak)`);
  } else if (tier === 8) {
    showStreakAlert(`☢ ${up} HIT 8 KILLS — BOMBER STRIKE READY!`, true, 4.4);
    streakAudio.announce(`Alert! ${ownerName} hit an 8-kill streak and unlocked Bomber Strike!`);
    pushKillfeed('', '', true, `${ownerName} unlocked BOMBER STRIKE (8-streak)!`);
  }
}

function onLocalKillAdvanceStreak() {
  if (!ks.enabled || matchEnded) return;
  ks.streak += 1;

  if (ks.streak === 3) {
    ks.readyHeli = true;
    streakAudio.ready(3);
    showStreakAlert('3-KILL STREAK! RECON HELICOPTER READY — PRESS [1]!', false, 4.0);
    streakAudio.announce('3-kill streak! You have Recon Helicopter ready. Press 1 to deploy!');
    if (gameMode === 'mp') wsSend({ type: 'streakUnlocked', tier: 3 });
  } else if (ks.streak === 5) {
    ks.readyTurret = true;
    streakAudio.ready(5);
    showStreakAlert('5-KILL STREAK! SENTRY TURRET READY — PRESS [2]!', false, 4.0);
    streakAudio.announce('5-kill streak! You have Sentry Auto-Turret ready. Press 2 to deploy!');
    if (gameMode === 'mp') wsSend({ type: 'streakUnlocked', tier: 5 });
  } else if (ks.streak === 8) {
    ks.readyBomber = true;
    streakAudio.ready(8);
    showStreakAlert('8-KILL STREAK! BOMBER STRIKE READY — PRESS [3]!', true, 4.5);
    streakAudio.announce('8-kill streak! Tactical Bomber Strike ready. Press 3 to call it in!');
    if (gameMode === 'mp') wsSend({ type: 'streakUnlocked', tier: 8 });
  }
  updateStreakHud();
}

function onBotKillAdvanceStreak(bot) {
  if (!ks.enabled || matchEnded || gameMode !== 'ffa' || !bot) return;
  const st = bot.killStreak || 0;
  if (st === 3) {
    announceEnemyStreakReady(bot.name, 3);
    setTimeout(() => {
      if (ks.enabled && !matchEnded && gameMode === 'ffa' && bot.alive) {
        spawnReconHeliEntity({
          id: `heli-${bot.id}-${Date.now()}`,
          ownerId: bot.id,
          ownerName: bot.name,
          color: bot.color || '#ef4444',
          duration: HELI_DURATION,
          isLocalOwner: false,
        });
      }
    }, 1800);
  } else if (st === 5) {
    announceEnemyStreakReady(bot.name, 5);
    setTimeout(() => {
      if (ks.enabled && !matchEnded && gameMode === 'ffa' && bot.alive) {
        const dp = new THREE.Vector3(
          clamp(bot.pos.x, -16.5, 16.5),
          bot.pos.y,
          clamp(bot.pos.z, -16.5, 16.5)
        );
        resolveCollisions(dp, 0.55, 1.4);
        spawnTurretEntity({
          id: `tr-${bot.id}-${Date.now()}`,
          ownerId: bot.id,
          ownerName: bot.name,
          x: dp.x,
          y: dp.y,
          z: dp.z,
          yaw: bot.yaw || 0,
          color: bot.color || '#ef4444',
          duration: TURRET_DURATION,
          isLocalOwner: false,
        });
      }
    }, 1800);
  } else if (st === 8) {
    announceEnemyStreakReady(bot.name, 8);
    setTimeout(() => {
      if (ks.enabled && !matchEnded && gameMode === 'ffa' && bot.alive) {
        launchBomberRun({
          id: `bm-${bot.id}-${Date.now()}`,
          ownerId: bot.id,
          ownerName: bot.name,
          isLocalOwner: false,
        });
      }
    }, 2000);
  }
}

function onLocalDeathResetStreak() {
  if (!ks.enabled) return;
  ks.streak = 0;
  updateStreakHud();
}

function spawnReconHeliEntity({ id, ownerId, ownerName, color, duration, isLocalOwner }) {
  const heliId = id || `heli-${ownerId}-${Date.now()}`;
  const mesh = createReconHelicopter(color || '#38bdf8', {
    id: heliId,
    ownerName,
    isLocalOwner,
    maxHp: HELI_MAX_HP,
  });
  scene.add(mesh.root);
  ks.helis.push({
    id: heliId,
    ownerId,
    ownerName,
    isLocalOwner,
    hp: HELI_MAX_HP,
    maxHp: HELI_MAX_HP,
    mesh,
    angle: Math.random() * Math.PI * 2,
    timeLeft: duration || HELI_DURATION,
  });
  if (isLocalOwner) {
    ks.localHeliTime = Math.max(ks.localHeliTime, duration || HELI_DURATION);
    showStreakAlert('RECON HELICOPTER OVERHEAD — ENEMIES REVEALED ON MINIMAP!', false, 3.6);
    streakAudio.announce('Recon Helicopter deployed! All enemies are revealed on your minimap!');
  } else {
    const up = String(ownerName || 'ENEMY').toUpperCase();
    showStreakAlert(`⚠ ${up} DEPLOYED RECON HELICOPTER — WATCH OUT & SHOOT IT DOWN!`, true, 4.4);
    streakAudio.announce(`Warning! ${ownerName} deployed a Recon Helicopter! Watch out — look up and shoot it down!`);
    pushKillfeed('', '', false, `${ownerName} deployed RECON HELICOPTER — SHOOT IT DOWN!`);
  }
  streakAudio.heliDeploy();
  updateStreakHud();
}

function activateHeliStreak() {
  if (!ks.enabled || !ks.readyHeli || !player.alive || matchEnded) return;
  ks.readyHeli = false;
  const heliId = `heli-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  if (gameMode === 'mp') {
    wsSend({ type: 'streakHeli', heliId, duration: HELI_DURATION, color: player.color });
  } else {
    spawnReconHeliEntity({
      id: heliId,
      ownerId: 'local',
      ownerName: player.name,
      color: player.color,
      duration: HELI_DURATION,
      isLocalOwner: true,
    });
  }
  updateStreakHud();
}

function spawnTurretEntity({ id, ownerId, ownerName, x, y, z, yaw, color, duration, isLocalOwner }) {
  // Replace previous turret by same owner so arena stays clean
  for (let i = ks.turrets.length - 1; i >= 0; i--) {
    if (ks.turrets[i].ownerId === ownerId) {
      scene.remove(ks.turrets[i].mesh.root);
      ks.turrets[i].mesh.dispose();
      ks.turrets.splice(i, 1);
    }
  }
  const mesh = createSentryTurret(color || '#fbbf24', {
    id,
    ownerName,
    isLocalOwner,
    maxHp: TURRET_MAX_HP,
  });
  mesh.root.position.set(x, y, z);
  mesh.head.rotation.y = yaw || 0;
  scene.add(mesh.root);

  ks.turrets.push({
    id,
    ownerId,
    ownerName,
    isLocalOwner,
    hp: TURRET_MAX_HP,
    maxHp: TURRET_MAX_HP,
    pos: new THREE.Vector3(x, y, z),
    yaw: yaw || 0,
    fireCd: 0.4,
    timeLeft: duration || TURRET_DURATION,
    mesh,
  });
  streakAudio.turretDeploy();
  if (isLocalOwner) {
    showStreakAlert('AUTO-TURRET DEPLOYED — TRACKING NEARBY ENEMIES!', false, 3.4);
    streakAudio.announce('Sentry Auto-Turret deployed and locking onto enemies!');
  } else {
    const up = String(ownerName || 'ENEMY').toUpperCase();
    showStreakAlert(`⚠ ${up} DEPLOYED SENTRY TURRET — WATCH OUT & SHOOT IT DOWN!`, true, 4.4);
    streakAudio.announce(`Warning! ${ownerName} deployed a Sentry Turret! Watch out and shoot it down!`);
    pushKillfeed('', '', false, `${ownerName} deployed SENTRY TURRET — DESTROY IT!`);
  }
  updateStreakHud();
}

function activateTurretStreak() {
  if (!ks.enabled || !ks.readyTurret || !player.alive || matchEnded) return;
  ks.readyTurret = false;

  const dropPos = new THREE.Vector3(
    clamp(player.pos.x - Math.sin(player.yaw) * 1.75, -17.0, 17.0),
    player.pos.y,
    clamp(player.pos.z - Math.cos(player.yaw) * 1.75, -17.0, 17.0)
  );
  resolveCollisions(dropPos, 0.55, 1.4);

  const payload = {
    id: `tr-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    ownerId: gameMode === 'mp' ? (myNetId || 'local') : 'local',
    ownerName: player.name,
    x: Number(dropPos.x.toFixed(2)),
    y: Number(dropPos.y.toFixed(2)),
    z: Number(dropPos.z.toFixed(2)),
    yaw: Number(player.yaw.toFixed(2)),
    color: player.color,
    duration: TURRET_DURATION,
    isLocalOwner: true,
  };

  if (gameMode === 'mp') {
    wsSend({ type: 'streakTurret', turretId: payload.id, x: payload.x, y: payload.y, z: payload.z, yaw: payload.yaw, color: payload.color, duration: TURRET_DURATION });
  } else {
    spawnTurretEntity(payload);
  }
  updateStreakHud();
}

function launchBomberRun({ id, ownerId, ownerName, isLocalOwner }) {
  const bomberId = id || `bm-${ownerId}-${Date.now()}`;
  const jet = createBomberJet({
    id: bomberId,
    ownerName,
    isLocalOwner,
    maxHp: BOMBER_MAX_HP,
  });
  jet.root.position.set(0, 8.15, 24);
  scene.add(jet.root);

  ks.bombers.push({
    id: bomberId,
    ownerId,
    ownerName,
    isLocalOwner,
    hp: BOMBER_MAX_HP,
    maxHp: BOMBER_MAX_HP,
    jet,
    elapsed: 0,
    duration: 3.4,
    detonated: false,
    nextDropAt: 0.65,
    dropsDone: 0,
    bombs: [],
  });

  streakAudio.bomberSiren();
  const up = String(ownerName || 'OPERATOR').toUpperCase();
  if (isLocalOwner) {
    showStreakAlert('BOMBER STRIKE INBOUND — CLEARING THE ENTIRE MALL!', true, 4.0);
    streakAudio.announce('Bomber Strike inbound! Clearing all enemies on the map!');
  } else {
    showStreakAlert(`☢ ${up} CALLED BOMBER STRIKE — LOOK UP & SHOOT IT DOWN!`, true, 4.5);
    streakAudio.announce(`Alert! ${ownerName} called a Bomber Strike! Watch out — look up and shoot it down before impact!`);
  }
  pushKillfeed('', '', true, `${ownerName} called BOMBER STRIKE!`);
  updateStreakHud();
}

function activateBomberStreak() {
  if (!ks.enabled || !ks.readyBomber || !player.alive || matchEnded) return;
  ks.readyBomber = false;
  const bomberId = `bm-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  if (gameMode === 'mp') {
    wsSend({ type: 'streakBomber', bomberId });
  } else {
    launchBomberRun({ id: bomberId, ownerId: 'local', ownerName: player.name, isLocalOwner: true });
  }
  updateStreakHud();
}

function damageStreakEntity(streakType, streakId, dmg, shooterName = 'Operator', sendNet = false) {
  if (!ks.enabled) return;
  if (sendNet && gameMode === 'mp') {
    wsSend({ type: 'streakDamage', streakType, streakId, damage: dmg });
  }

  if (streakType === 'heli') {
    const idx = ks.helis.findIndex((h) => h.id === streakId);
    if (idx === -1) return;
    const h = ks.helis[idx];
    h.hp = Math.max(0, h.hp - dmg);
    h.mesh.setHp(h.hp);
    if (h.hp <= 0) {
      const p = h.mesh.root.position;
      spawnBomberExplosionFx(scene, ks.bomberFx, p.x, p.y, p.z);
      streakAudio.bomberBlast();
      scene.remove(h.mesh.root);
      h.mesh.dispose();
      ks.helis.splice(idx, 1);
      if (h.isLocalOwner) {
        ks.localHeliTime = 0;
        showStreakAlert(`💥 ${String(shooterName).toUpperCase()} SHOT DOWN YOUR HELICOPTER — RADAR LOST!`, true, 3.8);
        streakAudio.announce(`${shooterName} shot down your Recon Helicopter! Radar offline!`);
      } else {
        showStreakAlert(`💥 ${String(shooterName).toUpperCase()} SHOT DOWN ${String(h.ownerName).toUpperCase()}'S HELICOPTER!`, false, 3.6);
        streakAudio.announce(`${shooterName} shot down ${h.ownerName}'s Recon Helicopter!`);
      }
      pushKillfeed('', '', false, `${shooterName} shot down ${h.ownerName}'s HELICOPTER!`);
      updateStreakHud();
    }
  } else if (streakType === 'turret') {
    const idx = ks.turrets.findIndex((t) => t.id === streakId);
    if (idx === -1) return;
    const tr = ks.turrets[idx];
    tr.hp = Math.max(0, tr.hp - dmg);
    tr.mesh.setHp(tr.hp);
    if (tr.hp <= 0) {
      spawnBomberExplosionFx(scene, ks.bomberFx, tr.pos.x, tr.pos.y + 0.6, tr.pos.z);
      streakAudio.bomberBlast();
      scene.remove(tr.mesh.root);
      tr.mesh.dispose();
      ks.turrets.splice(idx, 1);
      if (tr.isLocalOwner) {
        showStreakAlert(`💥 ${String(shooterName).toUpperCase()} DESTROYED YOUR SENTRY TURRET!`, true, 3.6);
        streakAudio.announce(`${shooterName} destroyed your Sentry Turret!`);
      } else {
        showStreakAlert(`💥 ${String(shooterName).toUpperCase()} DESTROYED ${String(tr.ownerName).toUpperCase()}'S SENTRY TURRET!`, false, 3.6);
        streakAudio.announce(`${shooterName} destroyed ${tr.ownerName}'s Sentry Turret!`);
      }
      pushKillfeed('', '', false, `${shooterName} destroyed ${tr.ownerName}'s TURRET!`);
      updateStreakHud();
    }
  } else if (streakType === 'bomber') {
    const idx = ks.bombers.findIndex((b) => b.id === streakId);
    if (idx === -1) return;
    const bm = ks.bombers[idx];
    if (bm.detonated) return;
    bm.hp = Math.max(0, bm.hp - dmg);
    bm.jet.setHp(bm.hp);
    if (bm.hp <= 0) {
      const p = bm.jet.root.position;
      spawnBomberExplosionFx(scene, ks.bomberFx, p.x, p.y, p.z);
      streakAudio.bomberBlast();
      scene.remove(bm.jet.root);
      bm.jet.dispose();
      for (const fb of bm.bombs) {
        scene.remove(fb.mesh.root);
        fb.mesh.dispose();
      }
      ks.bombers.splice(idx, 1);
      showStreakAlert(`💥 ${String(shooterName).toUpperCase()} INTERCEPTED ${String(bm.ownerName).toUpperCase()}'S BOMBER — STRIKE CANCELLED!`, false, 4.2);
      streakAudio.announce(`${shooterName} shot down ${bm.ownerName}'s Bomber! Airstrike cancelled!`);
      pushKillfeed('', '', true, `${shooterName} SHOT DOWN ${bm.ownerName}'s BOMBER!`);
      updateStreakHud();
    }
  }
}

function executeBomberMapWipe(bomber) {
  streakAudio.bomberBlast();
  // Dramatic carpet explosions across key zones of the mall
  const blastSpots = [
    [0, 0, 0], [-10, 0, -10], [10, 0, -10], [-10, 0, 10], [10, 0, 10],
    [0, 4.0, -15], [0, 4.0, 15], [-15, 4.0, 0], [15, 4.0, 0],
  ];
  for (const [bx, by, bz] of blastSpots) {
    spawnBomberExplosionFx(scene, ks.bomberFx, bx, by, bz);
  }

  if (gameMode === 'ffa') {
    if (bomber.isLocalOwner) {
      // Eliminate ALL living bots across the entire mall map!
      for (const b of bots) {
        if (!b.alive || matchEnded) continue;
        spawnBomberExplosionFx(scene, ks.bomberFx, b.pos.x, b.pos.y, b.pos.z);
        b._killedByBomber = true;
        damageBot(b, 999, false, player, false, false);
      }
    } else {
      // Enemy bot called the bomber -> wipes local player AND all rival bots!
      const ownerBot = bots.find((b) => b.id === bomber.ownerId);
      if (player.alive && !matchEnded) {
        triggerDamageFlash(1.0);
        killLocalPlayer(`${bomber.ownerName} [BOMBER]`, false);
        if (ownerBot) {
          ownerBot.kills++;
          pushKillfeed(ownerBot.name, player.name, false, `${ownerBot.name} [BOMBER] ☠ ${player.name}`);
          if (ownerBot.kills >= killLimit) endLocalMatch(ownerBot.name);
        }
      }
      for (const b of bots) {
        if (!b.alive || b.id === bomber.ownerId || matchEnded) continue;
        spawnBomberExplosionFx(scene, ks.bomberFx, b.pos.x, b.pos.y, b.pos.z);
        b._killedByBomber = true;
        damageBot(b, 999, false, ownerBot || { id: bomber.ownerId, name: bomber.ownerName, kills: 0 }, false, false);
      }
    }
  } else if (gameMode === 'mp') {
    // If another player called the bomber and we are alive, we get wiped cleanly
    if (!bomber.isLocalOwner && player.alive && !matchEnded) {
      triggerDamageFlash(1.0);
      killLocalPlayer(`${bomber.ownerName} [BOMBER]`, false);
      wsSend({
        type: 'killed',
        killerId: bomber.ownerId,
        killerName: bomber.ownerName,
        headshot: false,
        knife: false,
        bomber: true,
      });
    }
    // Host wipes all living bots credited to the bomber caller
    if (isMpHost() && !matchEnded) {
      const killerObj = bomber.isLocalOwner
        ? player
        : (remotePlayers.get(bomber.ownerId) || { id: bomber.ownerId, name: bomber.ownerName });
      for (const b of bots) {
        if (!b.alive || matchEnded) continue;
        spawnBomberExplosionFx(scene, ks.bomberFx, b.pos.x, b.pos.y, b.pos.z);
        b._killedByBomber = true;
        damageBot(b, 999, false, killerObj, false, false);
      }
    }
  }
}

function updateKillstreaks(dt) {
  if (!ks.enabled) return;
  ks.clock += dt;

  // Hide streak alert banner when timer expires
  if (ks.alertTimer > 0) {
    ks.alertTimer -= dt;
    if (ks.alertTimer <= 0 && DOM.streakAlert) {
      DOM.streakAlert.classList.add('hidden');
    }
  }

  // 1) Update 3D Recon Helicopters circling overhead
  let maxLocalHeli = 0;
  for (let i = ks.helis.length - 1; i >= 0; i--) {
    const h = ks.helis[i];
    h.timeLeft -= dt;
    h.angle += dt * 0.72;
    h.mesh.update(dt, ks.clock, h.angle);
    if (h.isLocalOwner && h.timeLeft > maxLocalHeli) maxLocalHeli = h.timeLeft;
    if (h.timeLeft <= 0) {
      scene.remove(h.mesh.root);
      h.mesh.dispose();
      ks.helis.splice(i, 1);
    }
  }
  const prevHeliSec = Math.ceil(ks.localHeliTime);
  ks.localHeliTime = maxLocalHeli;
  if (Math.ceil(ks.localHeliTime) !== prevHeliSec) {
    updateStreakHud();
  }

  // 2) Update 3D Deployed Sentry Turrets (track & fire at nearby enemies!)
  const muzzleTmp = new THREE.Vector3();
  const turretEyeTmp = new THREE.Vector3();
  for (let i = ks.turrets.length - 1; i >= 0; i--) {
    const tr = ks.turrets[i];
    const prevSec = Math.ceil(tr.timeLeft);
    tr.timeLeft -= dt;
    tr.mesh.update(dt, ks.clock);
    if (tr.isLocalOwner && Math.ceil(tr.timeLeft) !== prevSec) updateStreakHud();

    if (tr.timeLeft <= 0) {
      scene.remove(tr.mesh.root);
      tr.mesh.dispose();
      ks.turrets.splice(i, 1);
      updateStreakHud();
      continue;
    }

    // Gather potential enemy targets within TURRET_RANGE
    turretEyeTmp.set(tr.pos.x, tr.pos.y, tr.pos.z);
    let bestTarget = null;
    let bestDist = TURRET_RANGE;

    if (gameMode === 'ffa') {
      for (const b of bots) {
        if (!b.alive || b.id === tr.ownerId) continue;
        const d = tr.pos.distanceTo(b.pos);
        if (d < bestDist && hasLineOfSight(turretEyeTmp, b.pos)) {
          bestDist = d;
          bestTarget = { kind: 'bot', ref: b, pos: b.pos };
        }
      }
      if (!tr.isLocalOwner && player.alive) {
        const d = tr.pos.distanceTo(player.pos);
        if (d < bestDist && hasLineOfSight(turretEyeTmp, player.pos)) {
          bestDist = d;
          bestTarget = { kind: 'localPlayer', pos: player.pos };
        }
      }
    } else if (gameMode === 'mp') {
      // Check human rivals
      for (const [rid, rp] of remotePlayers.entries()) {
        if (!rp.alive || !rp.initialized || rid === tr.ownerId) continue;
        const d = tr.pos.distanceTo(rp.pos);
        if (d < bestDist && hasLineOfSight(turretEyeTmp, rp.pos)) {
          bestDist = d;
          bestTarget = { kind: 'remotePlayer', id: rid, ref: rp, pos: rp.pos };
        }
      }
      // Check local player (if enemy turret!)
      if (!tr.isLocalOwner && player.alive) {
        const d = tr.pos.distanceTo(player.pos);
        if (d < bestDist && hasLineOfSight(turretEyeTmp, player.pos)) {
          bestDist = d;
          bestTarget = { kind: 'localPlayer', pos: player.pos };
        }
      }
      // Check bots
      const botList = isMpHost() ? bots : Array.from(remoteBots.values());
      for (const b of botList) {
        if (!b.alive) continue;
        const d = tr.pos.distanceTo(b.pos);
        if (d < bestDist && hasLineOfSight(turretEyeTmp, b.pos)) {
          bestDist = d;
          bestTarget = { kind: isMpHost() ? 'bot' : 'remoteBot', ref: b, pos: b.pos };
        }
      }
    }

    if (bestTarget && !matchEnded) {
      const dx = bestTarget.pos.x - tr.pos.x;
      const dz = bestTarget.pos.z - tr.pos.z;
      const desiredYaw = Math.atan2(-dx, -dz);
      const diff = (((desiredYaw - tr.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      tr.yaw += diff * Math.min(1, dt * 11);
      tr.mesh.head.rotation.y = tr.yaw;

      tr.fireCd -= dt;
      if (tr.fireCd <= 0 && Math.abs(diff) < 0.35) {
        tr.fireCd = TURRET_FIRE_CD;
        tr.mesh.triggerFlash();
        tr.mesh.getMuzzleWorldPos(muzzleTmp);
        const aimPt = new THREE.Vector3(bestTarget.pos.x, bestTarget.pos.y + 1.15, bestTarget.pos.z);
        spawnTracer(muzzleTmp, aimPt, false, !tr.isLocalOwner);
        spawnSparks(aimPt, null, true, false);
        const distToMe = tr.pos.distanceTo(player.pos);
        if (distToMe < 30) {
          streakAudio.turretShot(0.11 * Math.max(0.2, 1 - distToMe / 30));
        }

        // Apply authoritative damage (only owner applies in MP; bots apply their own turret dmg in solo FFA)
        if (tr.isLocalOwner) {
          if (bestTarget.kind === 'bot') {
            triggerHitmarker(false);
            damageBot(bestTarget.ref, TURRET_DAMAGE, false, player, false, false);
            // Surviving bot may shoot back at your turret!
            if (bestTarget.ref.alive && Math.random() < 0.35) {
              const bEye = new THREE.Vector3(bestTarget.ref.pos.x, bestTarget.ref.pos.y + 1.35, bestTarget.ref.pos.z);
              const tCenter = new THREE.Vector3(tr.pos.x, tr.pos.y + 1.0, tr.pos.z);
              spawnTracer(bEye, tCenter, false, true);
              damageStreakEntity('turret', tr.id, 18, bestTarget.ref.name, false);
            }
          } else if (bestTarget.kind === 'remoteBot') {
            triggerHitmarker(false);
            wsSend({ type: 'botHit', botId: bestTarget.ref.id, damage: TURRET_DAMAGE, headshot: false, knife: false });
          } else if (bestTarget.kind === 'remotePlayer') {
            triggerHitmarker(false);
            wsSend({ type: 'hit', targetId: bestTarget.id, damage: TURRET_DAMAGE, headshot: false, knife: false });
          }
        } else if (gameMode === 'ffa') {
          const ownerBot = bots.find((b) => b.id === tr.ownerId);
          if (bestTarget.kind === 'localPlayer' && player.alive && !matchEnded) {
            player.hp = Math.max(0, player.hp - 18);
            updateHudHp();
            triggerDamageFlash(0.65);
            weapon.audio?.damaged?.();
            if (player.hp <= 0) {
              killLocalPlayer(`${tr.ownerName} [TURRET]`, false);
              if (ownerBot) {
                ownerBot.kills++;
                pushKillfeed(ownerBot.name, player.name, false, `${ownerBot.name} [TURRET] ☠ ${player.name}`);
                if (ownerBot.kills >= killLimit) endLocalMatch(ownerBot.name);
              }
            }
          } else if (bestTarget.kind === 'bot') {
            damageBot(bestTarget.ref, TURRET_DAMAGE, false, ownerBot || { id: tr.ownerId, name: tr.ownerName, kills: 0 }, false, false);
          }
        }
      }
    } else {
      // Idle patrol sweep
      tr.yaw += dt * 0.9;
      tr.mesh.head.rotation.y = tr.yaw;
      tr.fireCd = Math.max(0, tr.fireCd - dt);
    }
  }

  // 3) Update 3D Stealth Bombers & Falling Bombs
  for (let i = ks.bombers.length - 1; i >= 0; i--) {
    const b = ks.bombers[i];
    b.elapsed += dt;
    const frac = clamp(b.elapsed / b.duration, 0, 1);
    const zPos = 24 - frac * 48;
    b.jet.root.position.set(Math.sin(frac * Math.PI) * 2.2, 8.15, zPos);

    // Drop glowing bombs while flying across the mall skylight
    if (b.elapsed >= b.nextDropAt && b.dropsDone < 7) {
      b.nextDropAt += 0.22;
      b.dropsDone += 1;
      const bm = createFallingBombMesh();
      const bx = (Math.random() - 0.5) * 18;
      const bz = clamp(zPos + (Math.random() - 0.5) * 6, -15, 15);
      bm.root.position.set(bx, 7.6, bz);
      scene.add(bm.root);
      b.bombs.push({ mesh: bm, x: bx, y: 7.6, z: bz, vy: -14.5 });
    }

    for (let j = b.bombs.length - 1; j >= 0; j--) {
      const fb = b.bombs[j];
      fb.vy -= 18 * dt;
      fb.y += fb.vy * dt;
      fb.mesh.root.position.set(fb.x, fb.y, fb.z);
      if (fb.y <= 0.4) {
        spawnBomberExplosionFx(scene, ks.bomberFx, fb.x, 0.2, fb.z);
        streakAudio.bomberBlast();
        scene.remove(fb.mesh.root);
        fb.mesh.dispose();
        b.bombs.splice(j, 1);
      }
    }

    // Trigger full map-wide elimination right as the carpet-bombing wave impacts (1.65s window to shoot it down!)
    if (!b.detonated && b.elapsed >= 1.65) {
      b.detonated = true;
      executeBomberMapWipe(b);
    }

    if (b.elapsed >= b.duration && b.bombs.length === 0) {
      scene.remove(b.jet.root);
      b.jet.dispose();
      ks.bombers.splice(i, 1);
      updateStreakHud();
    }
  }

  // 4) Update bomber explosion spheres/shockwaves
  for (let i = ks.bomberFx.length - 1; i >= 0; i--) {
    const fx = ks.bomberFx[i];
    fx.age += dt;
    const k = fx.age / fx.life;
    if (k >= 1) {
      for (const m of fx.meshes) scene.remove(m);
      for (const mat of fx.mats) mat.dispose();
      ks.bomberFx.splice(i, 1);
    } else {
      fx.update(k);
    }
  }

  // 5) Render Top-Left Minimap (~25 Hz for silky performance)
  ks.radarSweep = (ks.radarSweep + dt * 2.8) % (Math.PI * 2);
  ks.minimapAccum += dt;
  if (minimapCtx && ks.minimapAccum >= 0.04) {
    ks.minimapAccum = 0;
    const enemies = [];
    if (ks.localHeliTime > 0) {
      if (gameMode === 'ffa') {
        for (const b of bots) {
          if (b.alive) enemies.push({ x: b.pos.x, y: b.pos.y, z: b.pos.z, name: b.name });
        }
      } else if (gameMode === 'mp') {
        for (const rp of remotePlayers.values()) {
          if (rp.alive && rp.initialized) enemies.push({ x: rp.pos.x, y: rp.pos.y, z: rp.pos.z, name: rp.name });
        }
        const bList = isMpHost() ? bots : Array.from(remoteBots.values());
        for (const b of bList) {
          if (b.alive) enemies.push({ x: b.pos.x, y: b.pos.y, z: b.pos.z, name: b.name });
        }
      }
    }
    const ownHeli = ks.helis.find((h) => h.isLocalOwner);
    renderMinimap(minimapCtx, DOM.minimapCanvas.width, DOM.minimapCanvas.height, {
      playerPos: player.pos,
      playerYaw: player.yaw,
      radarActive: ks.localHeliTime > 0,
      radarSweepAngle: ks.radarSweep,
      enemies,
      turrets: ks.turrets.map((t) => ({ x: t.pos.x, z: t.pos.z, isOwn: t.isLocalOwner })),
      heliPos: ownHeli ? { x: ownHeli.mesh.root.position.x, z: ownHeli.mesh.root.position.z } : null,
    });
  }
}

// ============================================================================
// BOOTSTRAP & URL ?room=CODE AUTO-FILL
// ============================================================================
(function init() {
  DOM.sensVal.textContent = parseFloat(DOM.inpSens.value).toFixed(1);
  DOM.botsVal.textContent = DOM.inpBots.value;
  if (DOM.mpBotsVal && DOM.inpMpBots) {
    DOM.mpBotsVal.textContent = DOM.inpMpBots.value;
  }

  const params = new URLSearchParams(window.location.search);
  const urlRoom = (params.get('room') || '').trim().toUpperCase().slice(0, 4);
  if (urlRoom) {
    DOM.inpRoomCode.value = urlRoom;
    setMenuStatus(`Room ${urlRoom} pre-filled from invite link — click JOIN ROOM!`);
  }

  // Load 3D Mall right away for live background orbit preview
  loadMap('mall');
  requestAnimationFrame(animate);
})();
