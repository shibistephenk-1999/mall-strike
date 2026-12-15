import * as THREE from './vendor/three.module.js';

// ============================================================================
// MALL STRIKE — KILLSTREAKS (3: HELI RADAR, 5: SENTRY TURRET, 8: BOMBER STRIKE)
// Zero dynamic PointLights -> guaranteed buttery 60 FPS with zero shader stalls!
// ============================================================================

const MALL_HALF = 18.0; // Mall Arena spans [-18..+18] on X and Z

// Shared explosion / bomb geometries (pre-allocated once)
const EXP_SPHERE_GEO = new THREE.SphereGeometry(1, 14, 12);
const EXP_RING_GEO = new THREE.RingGeometry(0.75, 1.0, 28);
EXP_RING_GEO.rotateX(-Math.PI / 2);
const BOMB_BODY_GEO = new THREE.CylinderGeometry(0.11, 0.16, 0.72, 8);
const BOMB_NOSE_GEO = new THREE.ConeGeometry(0.16, 0.28, 8);

// ----------------------------------------------------------------------------
// 1. PROCEDURAL KILLSTREAK AUDIO (Lazy WebAudio, zero external assets)
// ----------------------------------------------------------------------------
let _actx = null;
function getAudioCtx() {
  try {
    if (!_actx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      _actx = new Ctx();
    }
    if (_actx.state === 'suspended') _actx.resume();
    return _actx;
  } catch (_) {
    return null;
  }
}

export const streakAudio = {
  ready(tier = 3) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = tier === 8 ? [523, 659, 784, 1046] : tier === 5 ? [440, 554, 659] : [392, 523, 659];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.001, now + idx * 0.085);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.085 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.24);
    });
  },

  heliDeploy() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Rhythmic chopper rotor chops
    for (let i = 0; i < 8; i++) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(62 + i * 4, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.08);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    }
  },

  turretDeploy() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Hydraulic thump + targeting chirp
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    [880, 1175].forEach((f, i) => {
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(f, now + 0.14 + i * 0.07);
      g2.gain.setValueAtTime(0.08, now + 0.14 + i * 0.07);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + i * 0.07);
      o2.connect(g2).connect(ctx.destination);
      o2.start(now + 0.14 + i * 0.07);
      o2.stop(now + 0.23 + i * 0.07);
    });
  },

  turretShot(volume = 0.09) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.07);
    g.gain.setValueAtTime(Math.max(0.015, volume), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  },

  bomberSiren() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dramatic air-raid warning wail + low jet rumble
    const siren = ctx.createOscillator();
    const sg = ctx.createGain();
    siren.type = 'sawtooth';
    siren.frequency.setValueAtTime(420, now);
    siren.frequency.linearRampToValueAtTime(760, now + 0.55);
    siren.frequency.linearRampToValueAtTime(460, now + 1.15);
    siren.frequency.linearRampToValueAtTime(820, now + 1.75);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.11, now + 0.15);
    sg.gain.setValueAtTime(0.11, now + 1.5);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    siren.connect(sg).connect(ctx.destination);
    siren.start(now);
    siren.stop(now + 1.95);

    const jet = ctx.createOscillator();
    const jg = ctx.createGain();
    jet.type = 'triangle';
    jet.frequency.setValueAtTime(95, now + 0.3);
    jet.frequency.exponentialRampToValueAtTime(52, now + 2.4);
    jg.gain.setValueAtTime(0.001, now + 0.3);
    jg.gain.linearRampToValueAtTime(0.16, now + 1.1);
    jg.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
    jet.connect(jg).connect(ctx.destination);
    jet.start(now + 0.3);
    jet.stop(now + 2.55);
  },

  bomberBlast() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.7);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  },

  announce(text) {
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'en-US';
      u.rate = 1.12;
      u.pitch = 0.94;
      u.volume = 0.92;
      const voices = synth.getVoices ? synth.getVoices() : [];
      const en = voices.find((v) => /en[-_]US/i.test(v.lang) && /david|mark|google|zira|natural/i.test(v.name))
        || voices.find((v) => /^en/i.test(v.lang));
      if (en) u.voice = en;
      synth.speak(u);
    } catch (_) {}
  },
};

// Floating 3D tactical HP bar sprite for destructible enemy killstreaks
function createStreakHpSprite(label, isOwn) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);

  function redraw(hp, maxHp) {
    const frac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(9, 14, 26, 0.88)';
    ctx.fillRect(6, 6, 244, 52);
    ctx.strokeStyle = isOwn ? '#38bdf8' : '#f43f5e';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 52);

    ctx.fillStyle = isOwn ? '#7dd3fc' : '#fda4af';
    ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 22);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.fillRect(18, 37, 220, 12);
    ctx.fillStyle = isOwn ? '#34d399' : (frac > 0.4 ? '#f43f5e' : '#fbbf24');
    ctx.fillRect(18, 37, Math.round(220 * frac), 12);
    tex.needsUpdate = true;
  }

  redraw(100, 100);
  return { sprite, redraw, dispose() { tex.dispose(); mat.dispose(); } };
}

// ----------------------------------------------------------------------------
// 2. 3D RECON HELICOPTER (3-KILL STREAK — CIRCLES OVERHEAD & REVEALS MINIMAP)
// ----------------------------------------------------------------------------
export function createReconHelicopter(accentHex = '#38bdf8', { id = 'heli', ownerName = 'OP', isLocalOwner = false, maxHp = 150 } = {}) {
  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    emissive: '#38bdf8',
    emissiveIntensity: 0.45,
    metalness: 0.8,
    roughness: 0.12,
  });
  const rotorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.4 });

  // Main armored fuselage
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 2.3), hullMat);
  root.add(body);

  // Angled cockpit canopy nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.72), glassMat);
  nose.position.set(0, -0.02, -1.25);
  nose.rotation.x = 0.25;
  root.add(nose);

  // Glowing side accent stripes
  for (const s of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.8), accentMat);
    stripe.position.set(s * 0.49, 0.04, 0.05);
    root.add(stripe);

    // Landing skids
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), rotorMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(s * 0.52, -0.58, -0.1);
    root.add(skid);
    for (const z of [-0.55, 0.45]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 6), rotorMat);
      strut.position.set(s * 0.46, -0.42, z);
      root.add(strut);
    }
  }

  // Tail boom + vertical stabilizer
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.2), hullMat);
  tail.position.set(0, 0.1, 2.1);
  root.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.42), accentMat);
  fin.position.set(0, 0.34, 3.05);
  root.add(fin);

  // Main top rotor hub + 4 spinning blades
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.52, -0.05);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8), rotorMat);
  mast.position.y = -0.1;
  mainRotor.add(mast);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.04, 0.18), rotorMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 4.4), rotorMat);
  mainRotor.add(blade1, blade2);
  root.add(mainRotor);

  // Spinning tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.16, 0.28, 3.05);
  const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.1), rotorMat);
  const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.85), rotorMat);
  tailRotor.add(tb1, tb2);
  root.add(tailRotor);

  // Downward translucent radar scanner cone
  const coneMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const scanCone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.2, 16, 1, true), coneMat);
  scanCone.position.set(0, -3.4, -0.35);
  root.add(scanCone);

  // Invisible generous shootable hitbox covering fuselage + rotors (only targeted by ENEMIES!)
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitboxMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 5.2), hitboxMat);
  hitboxMesh.position.set(0, 0.1, 0.5);
  hitboxMesh.userData = { streakTarget: true, streakType: 'heli', streakId: id };
  root.add(hitboxMesh);

  // Floating HP bar badge
  const hpTag = createStreakHpSprite(
    isLocalOwner ? 'YOUR HELI' : `SHOOT: ${String(ownerName).slice(0, 8)} HELI`,
    isLocalOwner
  );
  hpTag.sprite.position.set(0, 1.35, 0);
  hpTag.redraw(maxHp, maxHp);
  root.add(hpTag.sprite);

  let hitFlashTimer = 0;

  return {
    root,
    hitboxMesh,
    setHp(hp) {
      hpTag.redraw(hp, maxHp);
      hitFlashTimer = 0.12;
      accentMat.emissiveIntensity = 3.2;
    },
    update(dt, t, angle) {
      if (hitFlashTimer > 0) {
        hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        if (hitFlashTimer <= 0) accentMat.emissiveIntensity = 0.9;
      }
      mainRotor.rotation.y += dt * 28;
      tailRotor.rotation.x += dt * 36;
      const radius = 7.4;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = 7.65 + Math.sin(t * 2.1) * 0.22;
      root.position.set(x, y, z);
      // Face tangent to circular flight path (nose points toward -Z in local space)
      const tx = -Math.sin(angle);
      const tz = Math.cos(angle);
      root.rotation.y = Math.atan2(-tx, -tz);
      root.rotation.z = 0.16; // Realistic inward bank
      coneMat.opacity = 0.09 + Math.sin(t * 5.0) * 0.04;
    },
    dispose() {
      hpTag.dispose();
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}

// ----------------------------------------------------------------------------
// 3. 3D DEPLOYABLE AUTO-TURRET (5-KILL STREAK — TRACKS & SHOOTS NEARBY ENEMIES)
// ----------------------------------------------------------------------------
export function createSentryTurret(accentHex = '#fbbf24', { id = 'turret', ownerName = 'OP', isLocalOwner = false, maxHp = 140 } = {}) {
  const root = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.32 });
  const lightMetal = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.75, roughness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });

  // Base floor ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 20), ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  root.add(baseRing);

  // Sturdy 3-leg tripod
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.92, 6), darkMetal);
    leg.position.set(Math.sin(a) * 0.28, 0.4, Math.cos(a) * 0.28);
    leg.rotation.z = -Math.sin(a) * 0.42;
    leg.rotation.x = Math.cos(a) * 0.42;
    root.add(leg);
  }
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 10), lightMetal);
  pedestal.position.y = 0.86;
  root.add(pedestal);

  // Rotating turret head (swivels yaw + pitch toward targets)
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0);
  root.add(head);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.58), darkMetal);
  head.add(housing);

  const ammoDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10), lightMetal);
  ammoDrum.rotation.z = Math.PI / 2;
  ammoDrum.position.set(0.3, -0.02, 0.05);
  head.add(ammoDrum);

  // Glowing scanner optic eye
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.06), accentMat);
  eye.position.set(0, 0.14, -0.3);
  head.add(eye);

  // Twin rapid-fire barrels pointing toward -Z
  for (const sx of [-0.09, 0.09]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), lightMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(sx, 0, -0.58);
    head.add(barrel);
  }

  // Muzzle flash star (flashes briefly on each shot, zero PointLights!)
  const flashMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), flashMat);
  muzzleFlash.position.set(0, 0, -0.96);
  head.add(muzzleFlash);

  // Shootable turret hitbox (only enemies can shoot it!)
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitboxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 1.15), hitboxMat);
  hitboxMesh.position.set(0, 0.78, 0);
  hitboxMesh.userData = { streakTarget: true, streakType: 'turret', streakId: id };
  root.add(hitboxMesh);

  // Floating HP bar badge
  const hpTag = createStreakHpSprite(
    isLocalOwner ? 'YOUR TURRET' : `SHOOT: ${String(ownerName).slice(0, 8)} TURRET`,
    isLocalOwner
  );
  hpTag.sprite.scale.set(1.65, 0.42, 1);
  hpTag.sprite.position.set(0, 1.72, 0);
  hpTag.redraw(maxHp, maxHp);
  root.add(hpTag.sprite);

  let flashTimer = 0;
  let hitFlashTimer = 0;

  return {
    root,
    head,
    hitboxMesh,
    setHp(hp) {
      hpTag.redraw(hp, maxHp);
      hitFlashTimer = 0.12;
      accentMat.emissiveIntensity = 3.4;
    },
    getMuzzleWorldPos(out = new THREE.Vector3()) {
      root.updateWorldMatrix(true, true);
      return muzzleFlash.getWorldPosition(out);
    },
    triggerFlash() {
      flashTimer = 0.07;
      flashMat.opacity = 0.95;
      muzzleFlash.scale.setScalar(1.25);
    },
    update(dt, t) {
      if (hitFlashTimer > 0) {
        hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        if (hitFlashTimer <= 0) accentMat.emissiveIntensity = 1.2;
      }
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        flashMat.opacity = (flashTimer / 0.07) * 0.95;
      }
      ringMat.opacity = 0.45 + Math.sin(t * 4.0) * 0.2;
    },
    dispose() {
      hpTag.dispose();
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}

// ----------------------------------------------------------------------------
// 4. 3D STEALTH BOMBER & CARPET-BOMB EXPLOSIONS (8-KILL STREAK — MAP WIPE)
// ----------------------------------------------------------------------------
export function createBomberJet({ id = 'bomber', ownerName = 'OP', isLocalOwner = false, maxHp = 120 } = {}) {
  const root = new THREE.Group();
  const stealthMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.28 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    emissive: '#f43f5e',
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#fb923c',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Angular flying-wing stealth bomber body (pointing toward -Z)
  const center = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.6, 4), stealthMat);
  center.rotation.x = -Math.PI / 2;
  center.rotation.y = Math.PI / 4;
  center.scale.set(1.2, 1.0, 0.28);
  root.add(center);

  // Swept delta wings
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.45), stealthMat);
    wing.position.set(s * 2.1, 0, 0.65);
    wing.rotation.y = -s * 0.42;
    root.add(wing);

    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.07, 0.12), trimMat);
    wingEdge.position.set(s * 2.1, 0.04, 0.02);
    wingEdge.rotation.y = -s * 0.42;
    root.add(wingEdge);

    // Glowing afterburners
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 8), flameMat);
    jet.rotation.x = Math.PI / 2;
    jet.position.set(s * 0.65, 0, 2.25);
    root.add(jet);
  }

  // Wide shootable hitbox so fast-reacting enemies can intercept the Bomber before impact!
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitboxMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 4.8), hitboxMat);
  hitboxMesh.position.set(0, 0, 0.3);
  hitboxMesh.userData = { streakTarget: true, streakType: 'bomber', streakId: id };
  root.add(hitboxMesh);

  const hpTag = createStreakHpSprite(
    isLocalOwner ? 'YOUR BOMBER' : `INTERCEPT: ${String(ownerName).slice(0, 8)} BOMBER`,
    isLocalOwner
  );
  hpTag.sprite.scale.set(2.9, 0.72, 1);
  hpTag.sprite.position.set(0, 1.45, 0);
  hpTag.redraw(maxHp, maxHp);
  root.add(hpTag.sprite);

  return {
    root,
    hitboxMesh,
    setHp(hp) {
      hpTag.redraw(hp, maxHp);
    },
    dispose() {
      hpTag.dispose();
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}

export function spawnBomberExplosionFx(scene, fxList, x, y, z) {
  const innerMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const inner = new THREE.Mesh(EXP_SPHERE_GEO, innerMat);
  inner.position.set(x, y + 0.6, z);
  inner.scale.setScalar(0.5);
  scene.add(inner);

  const outerMat = new THREE.MeshBasicMaterial({
    color: '#f97316',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outer = new THREE.Mesh(EXP_SPHERE_GEO, outerMat);
  outer.position.set(x, y + 0.7, z);
  outer.scale.setScalar(0.75);
  scene.add(outer);

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#fb7185',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(EXP_RING_GEO, ringMat);
  ring.position.set(x, y + 0.12, z);
  ring.scale.setScalar(0.6);
  scene.add(ring);

  fxList.push({
    meshes: [inner, outer, ring],
    mats: [innerMat, outerMat, ringMat],
    age: 0,
    life: 0.85,
    update(k) {
      const e1 = 1 - Math.pow(1 - k, 3);
      inner.scale.setScalar(0.5 + e1 * 3.4);
      innerMat.opacity = Math.max(0, (1 - k * 1.15) * 0.96);
      outer.scale.setScalar(0.75 + e1 * 4.8);
      outerMat.opacity = Math.max(0, (1 - k) * 0.88);
      ring.scale.setScalar(0.6 + e1 * 7.2);
      ringMat.opacity = Math.max(0, (1 - k) * 0.92);
    },
  });
}

export function createFallingBombMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });
  const body = new THREE.Mesh(BOMB_BODY_GEO, bodyMat);
  const nose = new THREE.Mesh(BOMB_NOSE_GEO, glowMat);
  nose.rotation.x = Math.PI;
  nose.position.y = -0.48;
  g.add(body, nose);
  return {
    root: g,
    dispose() {
      bodyMat.dispose();
      glowMat.dispose();
    },
  };
}

// ----------------------------------------------------------------------------
// 5. TOP-LEFT TACTICAL MINIMAP CANVAS RENDERER
// Enemies stay HIDDEN until 3-Kill Recon Helicopter Radar is active!
// ----------------------------------------------------------------------------
export function renderMinimap(ctx, w, h, data) {
  if (!ctx) return;
  const {
    playerPos,
    playerYaw,
    radarActive,
    radarSweepAngle,
    enemies, // [{ x, y, z, name }]
    turrets, // [{ x, z, isOwn }]
    heliPos, // { x, z } or null
  } = data;

  const pad = 10;
  const mapW = w - pad * 2;
  const mapH = h - pad * 2;
  const toMapX = (wx) => pad + ((wx + MALL_HALF) / (MALL_HALF * 2)) * mapW;
  const toMapY = (wz) => pad + ((wz + MALL_HALF) / (MALL_HALF * 2)) * mapH;

  // Clear dark tactical radar background
  ctx.fillStyle = '#070d19';
  ctx.fillRect(0, 0, w, h);

  // Subtle radar grid
  ctx.strokeStyle = radarActive ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const gx = pad + (mapW * i) / 4;
    const gy = pad + (mapH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, pad);
    ctx.lineTo(gx, pad + mapH);
    ctx.moveTo(pad, gy);
    ctx.lineTo(pad + mapW, gy);
    ctx.stroke();
  }

  // Mall outer walls
  ctx.strokeStyle = radarActive ? 'rgba(52, 211, 153, 0.6)' : 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(pad, pad, mapW, mapH);

  // Upper mezzanine ring footprint (inner atrium opens inside ±13.5m)
  const mezzInset = (4.5 / (MALL_HALF * 2)) * mapW;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
  ctx.fillRect(pad, pad, mapW, mezzInset);
  ctx.fillRect(pad, pad + mapH - mezzInset, mapW, mezzInset);
  ctx.fillRect(pad, pad + mezzInset, mezzInset, mapH - mezzInset * 2);
  ctx.fillRect(pad + mapW - mezzInset, pad + mezzInset, mezzInset, mapH - mezzInset * 2);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + mezzInset, pad + mezzInset, mapW - mezzInset * 2, mapH - mezzInset * 2);

  // Center atrium fountain marker
  const cx = toMapX(0);
  const cy = toMapY(0);
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.stroke();

  // Rotating green radar sweep cone when 3-Kill Helicopter is active!
  if (radarActive) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(radarSweepAngle);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, mapW * 0.52);
    grad.addColorStop(0, 'rgba(52, 211, 153, 0.34)');
    grad.addColorStop(1, 'rgba(52, 211, 153, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, mapW * 0.52, -0.45, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(mapW * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Deployed Sentry Turrets (always shown as amber diamond)
  if (Array.isArray(turrets)) {
    for (const tr of turrets) {
      const tx = toMapX(tr.x);
      const ty = toMapY(tr.z);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = tr.isOwn ? '#fbbf24' : '#fb7185';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3.5, -3.5, 7, 7);
      ctx.restore();
    }
  }

  // Circling Recon Helicopter blip (when active)
  if (radarActive && heliPos) {
    const hx = toMapX(heliPos.x);
    const hy = toMapY(heliPos.z);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 5);
    ctx.lineTo(hx + 5, hy + 5);
    ctx.moveTo(hx + 5, hy - 5);
    ctx.lineTo(hx - 5, hy + 5);
    ctx.stroke();
  }

  // ENEMY BLIPS — STRICTLY HIDDEN UNTIL 3-KILL HELICOPTER RADAR IS ACTIVE!
  if (radarActive && Array.isArray(enemies)) {
    for (const en of enemies) {
      const ex = toMapX(en.x);
      const ey = toMapY(en.z);
      // Pulsing crimson halo
      ctx.beginPath();
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.fill();

      // Core red enemy dot
      ctx.beginPath();
      ctx.arc(ex, ey, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#f43f5e';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Elevation hint if enemy is on mezzanine vs ground floor
      const dy = en.y - playerPos.y;
      if (Math.abs(dy) > 2.2) {
        ctx.fillStyle = '#fecdd3';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(dy > 0 ? '▲' : '▼', ex, ey - 6);
      }
    }
  }

  // Local player directional arrow + subtle vision cone
  const px = toMapX(playerPos.x);
  const py = toMapY(playerPos.z);
  // In Mall Strike, yaw=0 faces -Z (map UP = -Y on canvas)
  const canvasAngle = -playerYaw;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(canvasAngle);

  // Subtle view cone
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 18, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
  ctx.closePath();
  ctx.fill();

  // Sharp cyan directional arrow
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(4.8, 5);
  ctx.lineTo(0, 2.2);
  ctx.lineTo(-4.8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
