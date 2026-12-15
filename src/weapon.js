import * as THREE from './vendor/three.module.js';

// ============================================================================
// Procedural PBR & UI Texture Generators (Zero external assets)
// ============================================================================

function createGunmetalTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Base dark anodized matte gunmetal
  cCtx.fillStyle = '#252930';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random helper for crisp repeatable surface grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle brushed metal horizontal streaks
  for (let i = 0; i < 420; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 18 + rand() * 80;
    const shade = 30 + Math.floor(rand() * 24);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.18)`;
    cCtx.fillRect(x, y, len, 1);

    const rShade = 95 + Math.floor(rand() * 75);
    rCtx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.25)`;
    rCtx.fillRect(x, y, len, 1);
  }

  // Fine powder-coat micro-speckle
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? 'rgba(95, 105, 120, 0.08)' : 'rgba(10, 12, 16, 0.14)';
    cCtx.fillRect(x, y, 2, 2);
  }

  // Subtle edge wear micro-scratches
  cCtx.strokeStyle = 'rgba(140, 150, 165, 0.12)';
  cCtx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + (rand() - 0.5) * 32, y + (rand() - 0.5) * 10);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { map, roughnessMap };
}

function createPolymerGripTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, size, size);

  // Tactical diamond stipple / knurling pattern
  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      ctx.fillStyle = '#2a2e36';
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y + 1);
      ctx.lineTo(x + step - 1, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step - 1);
      ctx.lineTo(x + 1, y + step * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#121418';
      ctx.fillRect(x + step * 0.5 - 1, y + step * 0.5 - 1, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGloveTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, size, size);

  // Subtle tactical carbon / nylon ripstop weave
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#232730' : '#14161b';
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReticleTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Subtle holographic outer ring (EOTech style)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 36, 48, 0.42)';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255, 25, 35, 0.85)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.stroke();

  // Four cardinal tactical ticks on the outer ring
  const tickInner = 40;
  const tickOuter = 58;
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(255, 45, 55, 0.65)';
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (const a of angles) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * tickInner, cy + Math.sin(a) * tickInner);
    ctx.lineTo(cx + Math.cos(a) * tickOuter, cy + Math.sin(a) * tickOuter);
    ctx.stroke();
  }
  ctx.restore();

  // Soft red outer glow around center dot
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 20);
  glow.addColorStop(0.0, 'rgba(255, 220, 210, 1.0)');
  glow.addColorStop(0.22, 'rgba(255, 30, 42, 0.98)');
  glow.addColorStop(0.55, 'rgba(255, 18, 28, 0.35)');
  glow.addColorStop(1.0, 'rgba(255, 0, 0, 0.0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();

  // Razor-sharp hot red center dot
  ctx.fillStyle = '#ffecec';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMuzzleFlashTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Fiery outer bloom
  const bloom = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  bloom.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
  bloom.addColorStop(0.22, 'rgba(255, 225, 115, 0.92)');
  bloom.addColorStop(0.52, 'rgba(255, 128, 28, 0.45)');
  bloom.addColorStop(1.0, 'rgba(255, 60, 0, 0.0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, size, size);

  // Starburst plasma spikes
  ctx.save();
  ctx.translate(cx, cy);
  const spikes = 10;
  for (let i = 0; i < spikes; i++) {
    const angle = (i / spikes) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.05);
    const len = i % 2 === 0 ? size * 0.46 : size * 0.32;
    const width = i % 2 === 0 ? 15 : 10;

    ctx.save();
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0.0, 'rgba(255, 255, 250, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 215, 95, 0.95)');
    grad.addColorStop(0.75, 'rgba(255, 105, 20, 0.55)');
    grad.addColorStop(1.0, 'rgba(255, 50, 0, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Procedural WebAudio FPS Sound Engine
// ============================================================================

function createProceduralAudio() {
  let ctx = null;
  let masterBus = null;
  let whiteNoiseBuffer = null;
  let warmNoiseBuffer = null;

  function buildNoiseBuffers(audioCtx) {
    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * 1.0);

    // White noise buffer
    whiteNoiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
    const white = whiteNoiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      white[i] = Math.random() * 2 - 1;
    }

    // Pink-ish warm noise buffer (3-pole approximation)
    warmNoiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
    const warm = warmNoiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      warm[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 2.2));
    }
  }

  function unlock() {
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();

        // Master dynamics compressor so rapid fire & overlapping SFX stay punchy without clipping
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-9, ctx.currentTime);
        comp.knee.setValueAtTime(14, ctx.currentTime);
        comp.ratio.setValueAtTime(6, ctx.currentTime);
        comp.attack.setValueAtTime(0.002, ctx.currentTime);
        comp.release.setValueAtTime(0.11, ctx.currentTime);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.92, ctx.currentTime);

        comp.connect(masterGain);
        masterGain.connect(ctx.destination);
        masterBus = comp;

        buildNoiseBuffers(ctx);
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function createNoiseSource(useWarm = false) {
    const src = ctx.createBufferSource();
    src.buffer = useWarm ? warmNoiseBuffer : whiteNoiseBuffer;
    // Start at slight random offset to prevent identical phasing on rapid shots
    const maxOffset = 0.45;
    src.loop = true;
    return { src, offset: Math.random() * maxOffset };
  }

  function gunshot(isLocal = true) {
    const ac = unlock();
    if (!ac || !masterBus) return;

    const now = ac.currentTime;
    const pitchJitter = 0.95 + Math.random() * 0.11;
    const volScale = isLocal ? 1.0 : 0.34;

    // 1) Sharp supersonic M4 rifle crack (bandpass-focused noise transient)
    const crack = createNoiseSource(false);
    const crackFilter = ac.createBiquadFilter();
    crackFilter.type = isLocal ? 'bandpass' : 'lowpass';
    crackFilter.frequency.setValueAtTime((isLocal ? 2100 : 1050) * pitchJitter, now);
    crackFilter.frequency.exponentialRampToValueAtTime(isLocal ? 650 : 320, now + 0.085);
    crackFilter.Q.setValueAtTime(isLocal ? 0.85 : 1.0, now);

    const crackGain = ac.createGain();
    crackGain.gain.setValueAtTime(0.0001, now);
    crackGain.gain.linearRampToValueAtTime(0.88 * volScale, now + 0.002);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + (isLocal ? 0.095 : 0.12));

    crack.src.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(masterBus);
    crack.src.start(now, crack.offset, 0.14);

    // 2) Snappy low-end punch (180Hz -> 55Hz)
    const punchOsc = ac.createOscillator();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(180 * pitchJitter, now);
    punchOsc.frequency.exponentialRampToValueAtTime(55, now + 0.068);

    const punchGain = ac.createGain();
    punchGain.gain.setValueAtTime(0.0001, now);
    punchGain.gain.linearRampToValueAtTime((isLocal ? 0.78 : 0.24) * volScale, now + 0.0025);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    punchOsc.connect(punchGain);
    punchGain.connect(masterBus);
    punchOsc.start(now);
    punchOsc.stop(now + 0.095);

    // 3) Indoor mall atrium acoustic tail
    const tail = createNoiseSource(true);
    const tailFilter = ac.createBiquadFilter();
    tailFilter.type = 'lowpass';
    tailFilter.frequency.setValueAtTime(isLocal ? 1650 : 900, now);
    tailFilter.frequency.exponentialRampToValueAtTime(280, now + 0.24);

    const tailGain = ac.createGain();
    tailGain.gain.setValueAtTime(0.0001, now);
    tailGain.gain.linearRampToValueAtTime((isLocal ? 0.32 : 0.18) * volScale, now + 0.012);
    tailGain.gain.exponentialRampToValueAtTime(0.0001, now + (isLocal ? 0.24 : 0.28));

    tail.src.connect(tailFilter);
    tailFilter.connect(tailGain);
    tailGain.connect(masterBus);
    tail.src.start(now, tail.offset, 0.3);

    // 4) Crisp mechanical bolt-carrier click (local shooter only)
    if (isLocal) {
      const boltTime = now + 0.024;
      const boltNoise = createNoiseSource(false);
      const boltBP = ac.createBiquadFilter();
      boltBP.type = 'bandpass';
      boltBP.frequency.setValueAtTime(3550 * pitchJitter, boltTime);
      boltBP.Q.setValueAtTime(4.2, boltTime);

      const boltGain = ac.createGain();
      boltGain.gain.setValueAtTime(0.0001, boltTime);
      boltGain.gain.linearRampToValueAtTime(0.24, boltTime + 0.002);
      boltGain.gain.exponentialRampToValueAtTime(0.0001, boltTime + 0.032);

      boltNoise.src.connect(boltBP);
      boltBP.connect(boltGain);
      boltGain.connect(masterBus);
      boltNoise.src.start(boltTime, boltNoise.offset, 0.045);
    }
  }

  function headshot() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    // Iconic metallic FPS headshot DINK!! (1850Hz + 2950Hz + shimmer + crisp snap)
    const partials = [
      { freqStart: 1920, freqEnd: 1850, gain: 0.42, dur: 0.23, type: 'triangle' },
      { freqStart: 3020, freqEnd: 2950, gain: 0.34, dur: 0.19, type: 'sine' },
      { freqStart: 4410, freqEnd: 4320, gain: 0.16, dur: 0.11, type: 'sine' },
    ];

    for (const p of partials) {
      const osc = ac.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(p.freqEnd, now + 0.035);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

      osc.connect(g);
      g.connect(masterBus);
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    }

    // Crisp metallic crunch transient
    const snap = createNoiseSource(false);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3600, now);
    bp.Q.setValueAtTime(2.6, now);

    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.45, now + 0.0015);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    snap.src.connect(bp);
    bp.connect(sg);
    sg.connect(masterBus);
    snap.src.start(now, snap.offset, 0.045);
  }

  function hitmarker() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    // Tight, crisp high-frequency tick
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1750, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.028);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

    osc.connect(g);
    g.connect(masterBus);
    osc.start(now);
    osc.stop(now + 0.042);

    const tick = createNoiseSource(false);
    const hp = ac.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3100, now);
    hp.Q.setValueAtTime(2.2, now);

    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.32, now + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    tick.src.connect(hp);
    hp.connect(ng);
    ng.connect(masterBus);
    tick.src.start(now, tick.offset, 0.035);
  }

  function kill() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    // Clean punchy confirmation double-chime
    const notes = [
      { t: 0.0, f1: 880, f2: 1320, dur: 0.14, amp: 0.24 },
      { t: 0.068, f1: 1320, f2: 1980, dur: 0.24, amp: 0.28 },
    ];

    for (const n of notes) {
      const t0 = now + n.t;
      for (const [freq, weight] of [[n.f1, 1.0], [n.f2, 0.45]]) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);

        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(n.amp * weight, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

        osc.connect(g);
        g.connect(masterBus);
        osc.start(t0);
        osc.stop(t0 + n.dur + 0.02);
      }
    }

    // Subtle punchy low confirmation thump
    const sub = ac.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(68, now + 0.09);

    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.26, now + 0.004);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    sub.connect(sg);
    sg.connect(masterBus);
    sub.start(now);
    sub.stop(now + 0.12);
  }

  function reload() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    const mechClick = (offset, freq, q, vol, dur) => {
      const t0 = now + offset;
      const n = createNoiseSource(false);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t0);
      bp.Q.setValueAtTime(q, t0);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      n.src.connect(bp);
      bp.connect(g);
      g.connect(masterBus);
      n.src.start(t0, n.offset, dur + 0.02);
    };

    const mechSlide = (offset, fStart, fEnd, vol, dur) => {
      const t0 = now + offset;
      const n = createNoiseSource(true);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(fStart, t0);
      bp.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
      bp.Q.setValueAtTime(2.4, t0);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      n.src.connect(bp);
      bp.connect(g);
      g.connect(masterBus);
      n.src.start(t0, n.offset, dur + 0.02);
    };

    const mechThump = (offset, fStart, fEnd, vol, dur) => {
      const t0 = now + offset;
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fStart, t0);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(g);
      g.connect(masterBus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.015);
    };

    // 1) Mag-release catch click
    mechClick(0.08, 2500, 4.5, 0.28, 0.032);
    // 2) Mag sliding out of magwell
    mechSlide(0.20, 950, 420, 0.24, 0.16);
    // 3) Fresh mag sliding into magwell
    mechSlide(0.90, 520, 1280, 0.26, 0.11);
    // 4) Crisp mag-insert lock clack
    mechThump(1.03, 290, 110, 0.34, 0.055);
    mechClick(1.03, 2150, 3.2, 0.36, 0.045);
    // 5) Charging handle / bolt pull back
    mechSlide(1.36, 1500, 2700, 0.26, 0.095);
    // 6) Steel bolt release snap forward
    mechThump(1.50, 380, 130, 0.32, 0.05);
    mechClick(1.50, 3200, 4.0, 0.38, 0.055);
  }

  function footstep() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;

    // Crisp marble mall tile tap
    const tap = createNoiseSource(false);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850 * jitter, now);
    bp.Q.setValueAtTime(2.6, now);

    const tg = ac.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.14, now + 0.002);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    tap.src.connect(bp);
    bp.connect(tg);
    tg.connect(masterBus);
    tap.src.start(now, tap.offset, 0.045);

    // Subtle shoe-heel thud on marble
    const heel = ac.createOscillator();
    heel.type = 'sine';
    heel.frequency.setValueAtTime(175 * jitter, now);
    heel.frequency.exponentialRampToValueAtTime(72, now + 0.045);

    const hg = ac.createGain();
    hg.gain.setValueAtTime(0.0001, now);
    hg.gain.linearRampToValueAtTime(0.11, now + 0.003);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

    heel.connect(hg);
    hg.connect(masterBus);
    heel.start(now);
    heel.stop(now + 0.06);
  }

  function damaged() {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    // Heavy low body-impact thud
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.17);

    const og = ac.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.52, now + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(og);
    og.connect(masterBus);
    osc.start(now);
    osc.stop(now + 0.22);

    const dull = createNoiseSource(true);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + 0.16);

    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.36, now + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    dull.src.connect(lp);
    lp.connect(ng);
    ng.connect(masterBus);
    dull.src.start(now, dull.offset, 0.2);
  }

  function knife(isHit = false) {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const now = ac.currentTime;

    // Blade whoosh / metallic unsheathe sweep
    const sw = createNoiseSource(true);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.8, now);
    bp.frequency.setValueAtTime(1200, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.14);
    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.45, now + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    sw.src.connect(bp);
    bp.connect(sg);
    sg.connect(masterBus);
    sw.src.start(now, sw.offset, 0.22);

    // Metallic blade glint ring
    const ring = ac.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(2400, now);
    ring.frequency.exponentialRampToValueAtTime(3400, now + 0.09);
    const rg = ac.createGain();
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.14, now + 0.01);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    ring.connect(rg);
    rg.connect(masterBus);
    ring.start(now);
    ring.stop(now + 0.13);

    if (isHit) {
      // Timed heavy visceral plunge crunch + sub thud (~0.19s into lunge)
      const tHit = now + 0.18;
      const thud = ac.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(128, tHit);
      thud.frequency.exponentialRampToValueAtTime(38, tHit + 0.16);
      const tg = ac.createGain();
      tg.gain.setValueAtTime(0.0001, tHit);
      tg.gain.linearRampToValueAtTime(0.75, tHit + 0.006);
      tg.gain.exponentialRampToValueAtTime(0.0001, tHit + 0.20);
      thud.connect(tg);
      tg.connect(masterBus);
      thud.start(tHit);
      thud.stop(tHit + 0.22);

      const stab = createNoiseSource(true);
      const lp = ac.createBiquadFilter();
      lp.type = 'bandpass';
      lp.Q.setValueAtTime(1.1, tHit);
      lp.frequency.setValueAtTime(1600, tHit);
      lp.frequency.exponentialRampToValueAtTime(320, tHit + 0.14);
      const stg = ac.createGain();
      stg.gain.setValueAtTime(0.0001, tHit);
      stg.gain.linearRampToValueAtTime(0.72, tHit + 0.005);
      stg.gain.exponentialRampToValueAtTime(0.0001, tHit + 0.16);
      stab.src.connect(lp);
      lp.connect(stg);
      stg.connect(masterBus);
      stab.src.start(tHit, stab.offset, 0.18);
    }
  }

  function sniperShot(isLocal = true) {
    const ac = unlock();
    if (!ac || !masterBus) return;
    const t = ac.currentTime;
    const vol = isLocal ? 0.95 : 0.42;

    // 1) Heavy .338 Lapua supersonic crack
    const crack = createNoiseSource(false);
    if (crack) {
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, t);
      bp.Q.setValueAtTime(0.7, t);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(1.15 * vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      crack.src.connect(bp).connect(g).connect(masterBus);
      crack.src.start(t, crack.offset, 0.3);
    }

    // 2) Deep sub-bass sniper cannon thump
    const osc = ac.createOscillator();
    const og = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.26);
    og.gain.setValueAtTime(0.9 * vol, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(og).connect(masterBus);
    osc.start(t);
    osc.stop(t + 0.34);

    // 3) Crisp bolt-action chambering click-clack (local player only)
    if (isLocal) {
      [
        { dt: 0.36, f: 1150, d: 0.045 },
        { dt: 0.48, f: 780, d: 0.05 },
        { dt: 0.62, f: 1420, d: 0.045 },
      ].forEach(({ dt, f, d }) => {
        const b = ac.createOscillator();
        const bg = ac.createGain();
        b.type = 'square';
        b.frequency.setValueAtTime(f, t + dt);
        b.frequency.exponentialRampToValueAtTime(f * 0.65, t + dt + d);
        bg.gain.setValueAtTime(0.0001, t + dt);
        bg.gain.linearRampToValueAtTime(0.14, t + dt + 0.005);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + dt + d);
        b.connect(bg).connect(masterBus);
        b.start(t + dt);
        b.stop(t + dt + d + 0.01);
      });
    }
  }

  return {
    unlock,
    gunshot,
    sniperShot,
    headshot,
    hitmarker,
    kill,
    reload,
    footstep,
    damaged,
    knife,
  };
}

// ============================================================================
// Math / Easing Helpers
// ============================================================================

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// ============================================================================
// Main Factory: createWeaponSystem(camera)
// ============================================================================

export function createWeaponSystem(camera) {
  const audio = createProceduralAudio();

  // Root container attached directly to the FPS camera
  const group = new THREE.Group();
  group.name = 'M4X_WeaponSystem';
  if (camera) {
    camera.add(group);
  }

  // Weapon rig positioned in hip-fire stance and animated smoothly toward ADS
  const HIP_POS = new THREE.Vector3(0.24, -0.22, -0.46);
  const ADS_POS = new THREE.Vector3(0.0, -0.135, -0.34);

  const weaponRig = new THREE.Group();
  weaponRig.name = 'M4X_RifleRig';
  weaponRig.position.copy(HIP_POS);
  group.add(weaponRig);

  // Inner pivot for reload tilts, sprint cant, and recoil pitch
  const riflePivot = new THREE.Group();
  weaponRig.add(riflePivot);

  // Dedicated camera-space container for flying ejected brass shell casings
  const shellGroup = new THREE.Group();
  shellGroup.name = 'M4X_ShellCasings';
  group.add(shellGroup);

  // --------------------------------------------------------------------------
  // Procedural PBR Materials
  // --------------------------------------------------------------------------
  const gunmetalTex = createGunmetalTextures();
  const gripTex = createPolymerGripTexture();
  const gloveTex = createGloveTexture();
  const reticleTex = createReticleTexture();
  const flashTex = createMuzzleFlashTexture();

  const matReceiver = new THREE.MeshStandardMaterial({
    color: 0x353a43,
    map: gunmetalTex.map,
    roughnessMap: gunmetalTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.42,
  });

  const matDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x1d2026,
    map: gunmetalTex.map,
    metalness: 0.78,
    roughness: 0.36,
  });

  const matSteelBarrel = new THREE.MeshStandardMaterial({
    color: 0x2a2e35,
    metalness: 0.88,
    roughness: 0.28,
  });

  const matStainless = new THREE.MeshStandardMaterial({
    color: 0x9aa3ae,
    metalness: 0.92,
    roughness: 0.24,
  });

  const matPolymer = new THREE.MeshStandardMaterial({
    color: 0x22252b,
    map: gripTex,
    metalness: 0.08,
    roughness: 0.78,
  });

  const matPolymerSmooth = new THREE.MeshStandardMaterial({
    color: 0x242830,
    metalness: 0.12,
    roughness: 0.62,
  });

  const matTacticalTan = new THREE.MeshStandardMaterial({
    color: 0x5c5346,
    metalness: 0.18,
    roughness: 0.65,
  });

  const matBrassBolt = new THREE.MeshStandardMaterial({
    color: 0xc99c42,
    metalness: 0.9,
    roughness: 0.25,
  });

  const matShellBrass = new THREE.MeshStandardMaterial({
    color: 0xe0b145,
    metalness: 0.94,
    roughness: 0.2,
    depthTest: true,
  });

  const matCavityDark = new THREE.MeshStandardMaterial({
    color: 0x090a0d,
    metalness: 0.2,
    roughness: 0.9,
  });

  const matOpticGlass = new THREE.MeshStandardMaterial({
    color: 0x6fd0ff,
    metalness: 0.15,
    roughness: 0.08,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const matReticle = new THREE.MeshBasicMaterial({
    map: reticleTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const matGlove = new THREE.MeshStandardMaterial({
    color: 0x1e2128,
    map: gloveTex,
    metalness: 0.08,
    roughness: 0.82,
  });

  const matKnuckleGuard = new THREE.MeshStandardMaterial({
    color: 0x2c313b,
    metalness: 0.35,
    roughness: 0.52,
  });

  const matSleeve = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.05,
    roughness: 0.9,
  });

  const matRedAccent = new THREE.MeshBasicMaterial({
    color: 0xff2233,
    toneMapped: false,
  });

  // Helper to add a box quickly
  function addBox(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, rt, rb, h, segs, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }

  // --------------------------------------------------------------------------
  // 1) Upper & Lower Receiver + Ejection Port + Reciprocating Brass Bolt
  // --------------------------------------------------------------------------
  // Upper receiver body
  addBox(riflePivot, 0.038, 0.034, 0.174, 0, 0.062, 0.035, matReceiver);
  // Chamfered upper spine
  addBox(riflePivot, 0.030, 0.008, 0.174, 0, 0.082, 0.035, matReceiver);
  // Side contour ribs on upper receiver
  addBox(riflePivot, 0.041, 0.010, 0.155, 0, 0.053, 0.034, matDarkMetal);

  // Recessed ejection port on right side (+X)
  addBox(riflePivot, 0.006, 0.015, 0.054, 0.0172, 0.064, 0.010, matCavityDark);
  // Brass Bolt Carrier visible inside the ejection port (reciprocates on fire & reload!)
  const boltBaseZ = 0.010;
  const boltMesh = addBox(riflePivot, 0.0045, 0.0115, 0.048, 0.0185, 0.064, boltBaseZ, matBrassBolt);
  // Bolt serration notch detail
  addBox(boltMesh, 0.002, 0.007, 0.006, 0.002, 0, -0.008, matDarkMetal);

  // Open dust cover flap hinged below ejection port
  addBox(riflePivot, 0.0025, 0.013, 0.052, 0.0215, 0.051, 0.010, matDarkMetal, 0, 0, -0.35);
  // Brass deflector behind ejection port
  addBox(riflePivot, 0.009, 0.014, 0.012, 0.021, 0.064, 0.045, matReceiver, 0, 0.35, 0);
  // Forward assist plunger (right rear)
  addCyl(riflePivot, 0.0055, 0.0055, 0.022, 10, 0.021, 0.058, 0.072, matDarkMetal, Math.PI * 0.5, 0, -0.32);
  addCyl(riflePivot, 0.007, 0.006, 0.005, 10, 0.024, 0.058, 0.083, matSteelBarrel, Math.PI * 0.5, 0, -0.32);

  // Rear charging handle T-latch
  addBox(riflePivot, 0.036, 0.007, 0.012, 0, 0.079, 0.126, matDarkMetal);
  addBox(riflePivot, 0.014, 0.006, 0.014, 0, 0.079, 0.118, matDarkMetal);

  // Ejection port spawn anchor (for flying brass shells)
  const ejectionAnchor = new THREE.Object3D();
  ejectionAnchor.position.set(0.025, 0.065, 0.010);
  riflePivot.add(ejectionAnchor);

  // Lower receiver
  addBox(riflePivot, 0.035, 0.030, 0.152, 0, 0.030, 0.042, matReceiver);
  // Flared tactical magwell housing
  addBox(riflePivot, 0.039, 0.040, 0.054, 0, 0.017, -0.005, matReceiver);
  addBox(riflePivot, 0.042, 0.007, 0.057, 0, -0.002, -0.005, matDarkMetal);

  // Trigger guard & trigger
  addBox(riflePivot, 0.011, 0.004, 0.054, 0, 0.001, 0.048, matDarkMetal, 0.08, 0, 0);
  addBox(riflePivot, 0.010, 0.015, 0.005, 0, 0.008, 0.023, matDarkMetal);
  addBox(riflePivot, 0.004, 0.016, 0.004, 0, 0.012, 0.048, matSteelBarrel, -0.25, 0, 0);

  // Fire selector switch & pins (both sides)
  addCyl(riflePivot, 0.0045, 0.0045, 0.040, 8, 0, 0.029, 0.074, matDarkMetal, 0, 0, Math.PI * 0.5);
  addBox(riflePivot, 0.004, 0.005, 0.016, -0.0195, 0.030, 0.068, matSteelBarrel, 0.35, 0, 0);
  addBox(riflePivot, 0.004, 0.005, 0.016, 0.0195, 0.030, 0.068, matSteelBarrel, 0.35, 0, 0);
  // Mag release button (right side)
  addBox(riflePivot, 0.004, 0.008, 0.012, 0.020, 0.023, 0.010, matSteelBarrel);

  // --------------------------------------------------------------------------
  // 2) Top Picatinny Rail (Continuous notched rail across receiver + handguard)
  // --------------------------------------------------------------------------
  addBox(riflePivot, 0.021, 0.005, 0.338, 0, 0.0885, -0.046, matDarkMetal);
  for (let i = 0; i < 18; i++) {
    const rz = -0.206 + i * 0.0185;
    addBox(riflePivot, 0.024, 0.0038, 0.009, 0, 0.092, rz, matDarkMetal);
  }

  // --------------------------------------------------------------------------
  // 3) Holographic Red-Dot Reflex Sight (Center aligned to EXACTLY y = 0.135!)
  // --------------------------------------------------------------------------
  const opticGroup = new THREE.Group();
  opticGroup.name = 'M4X_HoloSight';
  riflePivot.add(opticGroup);

  const opticZ = 0.042;
  const dotY = 0.135; // Exact match for ADS_POS.y = -0.135 -> camera center y = 0!

  // Quick-detach rail mount base
  addBox(opticGroup, 0.034, 0.012, 0.078, 0, 0.099, opticZ - 0.004, matDarkMetal);
  // Left side mount thumbscrews
  addCyl(opticGroup, 0.0045, 0.0045, 0.007, 10, -0.019, 0.098, opticZ - 0.018, matSteelBarrel, 0, 0, Math.PI * 0.5);
  addCyl(opticGroup, 0.0045, 0.0045, 0.007, 10, -0.019, 0.098, opticZ + 0.014, matSteelBarrel, 0, 0, Math.PI * 0.5);

  // Forward low-profile battery housing (below optic window sill y = 0.106)
  addBox(opticGroup, 0.038, 0.014, 0.034, 0, 0.104, opticZ - 0.032, matReceiver);
  addCyl(opticGroup, 0.006, 0.006, 0.014, 10, 0.011, 0.105, opticZ - 0.046, matDarkMetal, Math.PI * 0.5, 0, 0);

  // Angled protective aluminum hood around the clear sight window (window: x in [-0.027, 0.027], y in [0.107, 0.163])
  // Lower left & right side walls
  addBox(opticGroup, 0.005, 0.034, 0.048, -0.030, 0.123, opticZ, matDarkMetal);
  addBox(opticGroup, 0.005, 0.034, 0.048, 0.030, 0.123, opticZ, matDarkMetal);
  // Upper chamfered left & right hood struts
  addBox(opticGroup, 0.005, 0.030, 0.048, -0.0265, 0.151, opticZ, matDarkMetal, 0, 0, -0.24);
  addBox(opticGroup, 0.005, 0.030, 0.048, 0.0265, 0.151, opticZ, matDarkMetal, 0, 0, 0.24);
  // Top protective hood bridge
  addBox(opticGroup, 0.048, 0.005, 0.048, 0, 0.166, opticZ, matDarkMetal);
  // Inner bezel trim
  addBox(opticGroup, 0.056, 0.004, 0.044, 0, 0.106, opticZ, matReceiver);

  // Tiny glowing red emitter LED dot inside bottom of optic housing
  addBox(opticGroup, 0.003, 0.002, 0.003, 0, 0.1085, opticZ + 0.012, matRedAccent);
  // Brightness control rubber buttons on rear-left
  addBox(opticGroup, 0.004, 0.006, 0.008, -0.033, 0.114, opticZ + 0.010, matPolymerSmooth);
  addBox(opticGroup, 0.004, 0.006, 0.008, -0.033, 0.114, opticZ - 0.002, matPolymerSmooth);

  // Tinted anti-reflective optic glass lens
  const lensMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.054), matOpticGlass);
  lensMesh.position.set(0, dotY, opticZ - 0.006);
  opticGroup.add(lensMesh);

  // Crisp glowing red-dot holographic reticle centered at (0, 0.135, opticZ)
  const reticleMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.044), matReticle);
  reticleMesh.position.set(0, dotY, opticZ);
  opticGroup.add(reticleMesh);

  // 3b) Tactical 4x ACOG Scope Tube (mounted on AR when 4x ACOG scope is selected)
  const acogGroup = new THREE.Group();
  acogGroup.name = 'M4X_AcogScope';
  acogGroup.visible = false;
  riflePivot.add(acogGroup);
  addBox(acogGroup, 0.032, 0.018, 0.072, 0, 0.104, opticZ - 0.004, matDarkMetal);
  addCyl(acogGroup, 0.021, 0.018, 0.145, 14, 0, 0.135, opticZ - 0.015, matReceiver, Math.PI * 0.5, 0, 0);
  addCyl(acogGroup, 0.025, 0.021, 0.036, 14, 0, 0.135, opticZ - 0.095, matDarkMetal, Math.PI * 0.5, 0, 0);
  addCyl(acogGroup, 0.023, 0.021, 0.028, 14, 0, 0.135, opticZ + 0.062, matPolymerSmooth, Math.PI * 0.5, 0, 0);
  addBox(acogGroup, 0.006, 0.006, 0.048, 0, 0.16, opticZ - 0.01, matRedAccent); // Fiber-optic top strip

  // 3c) AWM-X Bolt-Action Tactical Sniper Conversion Kit (long barrel, big scope, bipod, bolt!)
  const sniperKitGroup = new THREE.Group();
  sniperKitGroup.name = 'AWMX_SniperKit';
  sniperKitGroup.visible = false;
  riflePivot.add(sniperKitGroup);
  const matSniperChassis = new THREE.MeshStandardMaterial({ color: 0x3b4938, metalness: 0.32, roughness: 0.65 }); // Classic tactical olive-drab chassis!
  const matScopeLens = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });

  // Heavy tactical olive sniper chassis sleeve & cheek rest
  addBox(sniperKitGroup, 0.054, 0.072, 0.25, 0, 0.038, 0.01, matSniperChassis);
  addBox(sniperKitGroup, 0.044, 0.032, 0.11, 0, 0.088, 0.19, matPolymerSmooth); // Adjustable cheek riser
  // Extended fluted precision sniper barrel + chunky rectangular muzzle brake
  addCyl(sniperKitGroup, 0.014, 0.017, 0.34, 14, 0, 0.064, -0.46, matSteelBarrel, Math.PI * 0.5, 0, 0);
  addBox(sniperKitGroup, 0.036, 0.028, 0.072, 0, 0.064, -0.64, matDarkMetal); // Heavy muzzle brake
  // Folded precision sniper bipod under handguard
  for (const s of [-1, 1]) {
    addCyl(sniperKitGroup, 0.006, 0.006, 0.17, 8, s * 0.032, 0.022, -0.34, matDarkMetal, Math.PI * 0.5, 0, 0);
  }
  // Oversized tactical bolt handle on right flank
  const sniperBoltHandle = new THREE.Group();
  sniperBoltHandle.position.set(0.032, 0.068, 0.06);
  addCyl(sniperBoltHandle, 0.0055, 0.0055, 0.038, 8, 0.014, -0.006, 0, matSteelBarrel, 0, 0, Math.PI * 0.42);
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), matDarkMetal);
  boltKnob.position.set(0.032, -0.014, 0);
  sniperBoltHandle.add(boltKnob);
  sniperKitGroup.add(sniperBoltHandle);

  // High-magnification Long-Range Sniper Scope Tube (mounted high on twin tactical rings)
  const sniperScopeGroup = new THREE.Group();
  sniperKitGroup.add(sniperScopeGroup);
  addBox(sniperScopeGroup, 0.032, 0.026, 0.018, 0, 0.112, 0.055, matDarkMetal);
  addBox(sniperScopeGroup, 0.032, 0.026, 0.018, 0, 0.112, -0.055, matDarkMetal);
  addCyl(sniperScopeGroup, 0.018, 0.018, 0.25, 14, 0, 0.142, -0.01, matDarkMetal, Math.PI * 0.5, 0, 0); // Main tube
  addCyl(sniperScopeGroup, 0.028, 0.019, 0.075, 16, 0, 0.142, -0.165, matReceiver, Math.PI * 0.5, 0, 0); // Front objective bell
  addCyl(sniperScopeGroup, 0.025, 0.025, 0.006, 16, 0, 0.142, -0.201, matScopeLens, Math.PI * 0.5, 0, 0); // Sapphire front glass
  addCyl(sniperScopeGroup, 0.022, 0.019, 0.052, 14, 0, 0.142, 0.132, matPolymerSmooth, Math.PI * 0.5, 0, 0); // Rear eyepiece
  // Elevation & windage adjustment turrets
  addCyl(sniperScopeGroup, 0.011, 0.011, 0.024, 10, 0, 0.168, -0.005, matSteelBarrel, 0, 0, 0);
  addCyl(sniperScopeGroup, 0.010, 0.010, 0.022, 10, 0.024, 0.142, -0.005, matSteelBarrel, 0, 0, Math.PI * 0.5);

  let currentWeaponMode = 'ar';
  let currentScopeId = 'ar_reddot';
  let hiddenForScopeOverlay = false;

  function applyWeaponVisuals() {
    const isSniper = currentWeaponMode === 'sniper';
    sniperKitGroup.visible = isSniper;
    opticGroup.visible = !isSniper && currentScopeId !== 'ar_4x';
    acogGroup.visible = !isSniper && currentScopeId === 'ar_4x';
    muzzleAnchor.position.set(0, 0.064, isSniper ? -0.68 : -0.336);
    if (isSniper) {
      // Scale scope objective slightly larger for 8x / 12x long-range optics!
      const sScale = currentScopeId === 'sn_12x' ? 1.16 : currentScopeId === 'sn_8x' ? 1.06 : 0.94;
      sniperScopeGroup.scale.set(sScale, sScale, sScale);
    }
  }

  // --------------------------------------------------------------------------
  // 4) Ventilated Quad-Rail / M-LOK Handguard + Angled Tactical Foregrip
  // --------------------------------------------------------------------------
  // Handguard collar / barrel nut ring
  addCyl(riflePivot, 0.023, 0.023, 0.018, 12, 0, 0.064, -0.054, matDarkMetal, Math.PI * 0.5, 0, 0);

  // Main ventilated handguard top, bottom, and side rails
  const hgZ = -0.140;
  const hgLen = 0.168;
  // Upper & lower shroud bars
  addBox(riflePivot, 0.034, 0.012, hgLen, 0, 0.081, hgZ, matReceiver);
  addBox(riflePivot, 0.034, 0.012, hgLen, 0, 0.045, hgZ, matReceiver);
  // Left & right structural beams with dark cooling vent cutouts
  addBox(riflePivot, 0.007, 0.032, hgLen, -0.020, 0.063, hgZ, matReceiver);
  addBox(riflePivot, 0.007, 0.032, hgLen, 0.020, 0.063, hgZ, matReceiver);

  // Chamfered 45-degree corner rails for authentic tactical handguard silhouette
  addBox(riflePivot, 0.009, 0.009, hgLen, -0.017, 0.078, hgZ, matDarkMetal, 0, 0, Math.PI * 0.25);
  addBox(riflePivot, 0.009, 0.009, hgLen, 0.017, 0.078, hgZ, matDarkMetal, 0, 0, Math.PI * 0.25);
  addBox(riflePivot, 0.009, 0.009, hgLen, -0.017, 0.048, hgZ, matDarkMetal, 0, 0, Math.PI * 0.25);
  addBox(riflePivot, 0.009, 0.009, hgLen, 0.017, 0.048, hgZ, matDarkMetal, 0, 0, Math.PI * 0.25);

  // Ventilation slot recesses along both sides of handguard
  for (let i = 0; i < 4; i++) {
    const vz = -0.082 - i * 0.036;
    addBox(riflePivot, 0.003, 0.011, 0.022, -0.0225, 0.063, vz, matCavityDark);
    addBox(riflePivot, 0.003, 0.011, 0.022, 0.0225, 0.063, vz, matCavityDark);
  }

  // Bottom tactical Picatinny rail under handguard
  addBox(riflePivot, 0.018, 0.005, hgLen - 0.012, 0, 0.038, hgZ, matDarkMetal);
  // Side rail panels (left & right)
  addBox(riflePivot, 0.004, 0.014, 0.075, -0.024, 0.063, -0.155, matPolymer);

  // Compact tactical laser/PEQ module on right side rail (stays well clear of ADS view!)
  addBox(riflePivot, 0.016, 0.020, 0.056, 0.028, 0.064, -0.175, matTacticalTan);
  addCyl(riflePivot, 0.0045, 0.0045, 0.006, 10, 0.029, 0.067, -0.204, matCavityDark, Math.PI * 0.5, 0, 0);
  addCyl(riflePivot, 0.0035, 0.0035, 0.006, 10, 0.029, 0.058, -0.204, matDarkMetal, Math.PI * 0.5, 0, 0);

  // Folded low-profile front backup iron sight (below optic sill)
  addBox(riflePivot, 0.022, 0.007, 0.024, 0, 0.096, -0.208, matDarkMetal);

  // Angled Tactical Foregrip
  addBox(riflePivot, 0.022, 0.010, 0.064, 0, 0.034, -0.148, matPolymerSmooth);
  addBox(riflePivot, 0.021, 0.054, 0.025, 0, 0.010, -0.145, matPolymer, 0.26, 0, 0);
  addBox(riflePivot, 0.023, 0.008, 0.029, 0, -0.015, -0.152, matDarkMetal, 0.26, 0, 0);

  // --------------------------------------------------------------------------
  // 5) Steel Barrel, Gas Block & Slotted Muzzle Brake / Compensator
  // --------------------------------------------------------------------------
  // Heavy blued steel barrel extending forward from receiver through handguard
  addCyl(riflePivot, 0.0088, 0.0095, 0.255, 14, 0, 0.064, -0.175, matSteelBarrel, Math.PI * 0.5, 0, 0);
  // Stainless steel gas tube above barrel
  addCyl(riflePivot, 0.0028, 0.0028, 0.180, 8, 0, 0.075, -0.145, matStainless, Math.PI * 0.5, 0, 0);
  // Low-profile steel gas block
  addBox(riflePivot, 0.018, 0.024, 0.022, 0, 0.068, -0.236, matDarkMetal);

  // Tactical Muzzle Brake / Compensator
  const brakeZ = -0.312;
  addCyl(riflePivot, 0.0115, 0.0105, 0.012, 12, 0, 0.064, -0.296, matDarkMetal, Math.PI * 0.5, 0, 0);
  addBox(riflePivot, 0.022, 0.020, 0.034, 0, 0.064, brakeZ, matSteelBarrel);
  // Compensator side port baffle cutouts
  addBox(riflePivot, 0.0235, 0.011, 0.007, 0, 0.064, brakeZ + 0.007, matCavityDark);
  addBox(riflePivot, 0.0235, 0.011, 0.007, 0, 0.064, brakeZ - 0.006, matCavityDark);
  // Dark recessed barrel bore
  addCyl(riflePivot, 0.0068, 0.0068, 0.006, 12, 0, 0.064, -0.329, matCavityDark, Math.PI * 0.5, 0, 0);

  // Exact muzzle tip world-pos anchor
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.name = 'M4X_MuzzleAnchor';
  muzzleAnchor.position.set(0, 0.064, -0.336);
  riflePivot.add(muzzleAnchor);

  // --------------------------------------------------------------------------
  // 6) Muzzle Flash (Layered Crossed Starbursts + Dynamic PointLight)
  // --------------------------------------------------------------------------
  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(0, 0, -0.022);
  muzzleFlashGroup.visible = false;
  muzzleAnchor.add(muzzleFlashGroup);

  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  // Forward-facing rosette starburst (super crisp in first-person view)
  const flashFront = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), flashMat);
  flashFront.position.set(0, 0, -0.015);
  muzzleFlashGroup.add(flashFront);

  // Three crossed longitudinal flame fins fanned evenly around barrel Z axis
  const finGeo = new THREE.PlaneGeometry(0.22, 0.11);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(finGeo, flashMat);
    fin.position.set(0, 0, -0.065);
    fin.rotation.order = 'ZYX';
    fin.rotation.set(0, Math.PI * 0.5, (i * Math.PI) / 3);
    muzzleFlashGroup.add(fin);
  }

  // Dynamic orange-gold muzzle light (flashes brightly for ~45ms per shot)
  const muzzleLight = new THREE.PointLight(0xffaa44, 0, 7);
  muzzleLight.position.set(0, 0.02, -0.05);
  muzzleAnchor.add(muzzleLight);

  // --------------------------------------------------------------------------
  // 7) Curved 30-Round Polymer Magazine (Animated independently on reload!)
  // --------------------------------------------------------------------------
  const magBasePos = new THREE.Vector3(0, 0.008, -0.005);
  const magMesh = new THREE.Group();
  magMesh.name = 'M4X_Magazine';
  magMesh.position.copy(magBasePos);
  riflePivot.add(magMesh);

  // Upper straight body seating inside magwell
  addBox(magMesh, 0.025, 0.048, 0.045, 0, -0.012, 0, matPolymerSmooth);
  // Subtle brass top cartridge peek (visible when mag drops during reload)
  addCyl(magMesh, 0.0038, 0.0038, 0.036, 8, 0.004, 0.014, -0.002, matBrassBolt, Math.PI * 0.5, 0, 0);
  addCyl(magMesh, 0.0038, 0.0038, 0.036, 8, -0.004, 0.012, -0.002, matBrassBolt, Math.PI * 0.5, 0, 0);

  // Curved lower 30-round PMAG body (curves naturally forward toward muzzle -Z)
  const magLower = new THREE.Group();
  magLower.position.set(0, -0.034, -0.001);
  magLower.rotation.x = 0.22;
  magMesh.add(magLower);

  addBox(magLower, 0.026, 0.086, 0.046, 0, -0.038, 0, matPolymer);
  // Tactical polymer grip ribs
  addBox(magLower, 0.0285, 0.007, 0.048, 0, -0.018, 0, matPolymerSmooth);
  addBox(magLower, 0.0285, 0.007, 0.048, 0, -0.040, 0, matPolymerSmooth);
  addBox(magLower, 0.0285, 0.007, 0.048, 0, -0.062, 0, matPolymerSmooth);
  // Flared polymer baseplate
  addBox(magLower, 0.030, 0.011, 0.052, 0, -0.084, -0.002, matDarkMetal);
  // Translucent ammo window indicator stripe on side
  addBox(magLower, 0.002, 0.026, 0.010, 0.0135, -0.030, 0.003, matBrassBolt);

  // --------------------------------------------------------------------------
  // 8) Collapsible Tactical Buttstock & Pistol Grip (Safe from near plane!)
  // --------------------------------------------------------------------------
  // Buffer tube + castle nut (ends at z <= +0.212 so camera z <= -0.09 even at ADS max recoil)
  addCyl(riflePivot, 0.016, 0.016, 0.010, 12, 0, 0.060, 0.125, matDarkMetal, Math.PI * 0.5, 0, 0);
  addCyl(riflePivot, 0.0135, 0.0135, 0.078, 12, 0, 0.060, 0.165, matSteelBarrel, Math.PI * 0.5, 0, 0);

  // Compact SOPMOD collapsible stock body (rear edge at z = +0.212)
  addBox(riflePivot, 0.034, 0.034, 0.064, 0, 0.058, 0.178, matPolymerSmooth);
  addBox(riflePivot, 0.026, 0.044, 0.052, 0, 0.032, 0.184, matPolymerSmooth, 0.18, 0, 0);
  // Cheek weld side tubes
  addCyl(riflePivot, 0.010, 0.010, 0.056, 10, -0.016, 0.055, 0.180, matPolymer, Math.PI * 0.5, 0, 0);
  addCyl(riflePivot, 0.010, 0.010, 0.056, 10, 0.016, 0.055, 0.180, matPolymer, Math.PI * 0.5, 0, 0);
  // Rubberized buttpad
  addBox(riflePivot, 0.032, 0.074, 0.009, 0, 0.038, 0.211, matGlove);

  // Pistol grip
  addBox(riflePivot, 0.026, 0.078, 0.034, 0, -0.020, 0.092, matPolymer, -0.34, 0, 0);
  addBox(riflePivot, 0.028, 0.010, 0.036, 0, -0.056, 0.104, matDarkMetal, -0.34, 0, 0);

  // --------------------------------------------------------------------------
  // 9) Stylized Dark Tactical Gloved Hands & Sleeves
  // --------------------------------------------------------------------------
  // Right shooting hand on pistol grip
  const rightHand = new THREE.Group();
  riflePivot.add(rightHand);

  // Palm & back of gloved hand
  addBox(rightHand, 0.036, 0.048, 0.044, 0.008, -0.018, 0.094, matGlove, -0.30, 0, 0);
  // Reinforced carbon knuckle guard
  addBox(rightHand, 0.010, 0.036, 0.014, 0.025, -0.016, 0.080, matKnuckleGuard, -0.30, 0, 0);
  // Curled fingers around front of pistol grip
  addBox(rightHand, 0.030, 0.011, 0.018, 0.002, -0.016, 0.074, matGlove, -0.25, 0, 0);
  addBox(rightHand, 0.030, 0.011, 0.018, 0.002, -0.028, 0.078, matGlove, -0.25, 0, 0);
  addBox(rightHand, 0.028, 0.010, 0.016, 0.002, -0.040, 0.082, matGlove, -0.25, 0, 0);
  // Index trigger finger reaching forward cleanly to trigger
  addBox(rightHand, 0.009, 0.010, 0.034, 0.015, 0.006, 0.062, matGlove, 0.10, -0.20, 0);
  // Thumb wrapped on left side
  addBox(rightHand, 0.012, 0.013, 0.030, -0.015, 0.004, 0.084, matGlove, 0.15, 0.25, 0);
  // Right tactical wrist & forearm sleeve angling down-back-right (stays safely z <= 0.195)
  addCyl(rightHand, 0.023, 0.029, 0.145, 10, 0.049, -0.062, 0.145, matSleeve, -0.86, 0.0, 0.55);
  addCyl(rightHand, 0.024, 0.024, 0.016, 10, 0.022, -0.033, 0.112, matKnuckleGuard, -0.86, 0.0, 0.55);

  // Left support hand cradling handguard & angled foregrip (animates during reload!)
  const leftHand = new THREE.Group();
  const leftHandBasePos = new THREE.Vector3(0, 0, 0);
  riflePivot.add(leftHand);

  // Palm & fingers wrapped around angled foregrip
  addBox(leftHand, 0.040, 0.038, 0.052, -0.012, 0.026, -0.146, matGlove, 0.18, 0.12, 0.22);
  // Reinforced carbon knuckle pad on left outer side
  addBox(leftHand, 0.010, 0.028, 0.042, -0.032, 0.030, -0.148, matKnuckleGuard, 0.18, 0.12, 0.15);
  // Curled support fingers under & right side of foregrip
  addBox(leftHand, 0.028, 0.012, 0.040, 0.008, 0.008, -0.146, matGlove, 0.22, 0, 0.20);
  // Thumb in modern tactical C-clamp along left rail (below optic window!)
  addBox(leftHand, 0.013, 0.013, 0.036, -0.024, 0.068, -0.136, matGlove, -0.12, -0.15, -0.25);
  // Left tactical wrist & forearm angling down-back-left (stays safely z <= 0.05)
  addCyl(leftHand, 0.023, 0.030, 0.235, 10, -0.085, -0.036, -0.042, matSleeve, -1.06, 0.0, -0.53);
  addCyl(leftHand, 0.024, 0.024, 0.018, 10, -0.035, 0.004, -0.116, matKnuckleGuard, -1.06, 0.0, -0.53);

  // --------------------------------------------------------------------------
  // 9B) 3D Close-Quarter Carbon-Titanium Tanto Combat Knife (Execution + Slash)
  // --------------------------------------------------------------------------
  const knifeRig = new THREE.Group();
  knifeRig.name = 'TacticalCombatKnife';
  knifeRig.visible = false;
  group.add(knifeRig);

  const knifePivot = new THREE.Group();
  knifeRig.add(knifePivot);

  // Polymer ribbed handle grip + pommel
  addBox(knifePivot, 0.022, 0.028, 0.115, 0, 0, 0.055, matPolymer);
  addBox(knifePivot, 0.024, 0.032, 0.014, 0, 0, 0.116, matDarkMetal); // skull-crusher pommel
  // Tactical crossguard
  addBox(knifePivot, 0.028, 0.046, 0.012, 0, 0.006, -0.004, matDarkMetal);
  // Heavy carbon-spine & polished stainless tanto blade pointing along -Z
  addBox(knifePivot, 0.006, 0.026, 0.145, 0, 0.005, -0.078, matStainless);
  addBox(knifePivot, 0.007, 0.009, 0.135, 0, 0.015, -0.073, matDarkMetal); // dark fuller spine
  // Sharp Tanto chisel tip
  const tipGeo = new THREE.ConeGeometry(0.018, 0.058, 4);
  tipGeo.rotateY(Math.PI * 0.25);
  tipGeo.rotateX(-Math.PI * 0.5);
  tipGeo.scale(0.24, 0.85, 1);
  const tipMesh = new THREE.Mesh(tipGeo, matStainless);
  tipMesh.position.set(0, 0.004, -0.175);
  knifePivot.add(tipMesh);

  // Tactical gloved knife hand + sleeve cradling the handle
  addBox(knifePivot, 0.038, 0.044, 0.078, 0.008, -0.004, 0.052, matGlove);
  addBox(knifePivot, 0.012, 0.032, 0.045, 0.025, 0.002, 0.046, matKnuckleGuard);
  addCyl(knifePivot, 0.025, 0.031, 0.18, 10, 0.035, -0.03, 0.16, matSleeve, -1.25, 0.15, 0.25);

  // Ensure EVERY mesh in the weapon hierarchy obeys shadow & culling rules
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = false;
    }
  });

  // --------------------------------------------------------------------------
  // 10) Pooled Ejected Brass Shell Casings (10 metallic brass cylinders)
  // --------------------------------------------------------------------------
  const SHELL_COUNT = 10;
  const shellGeo = new THREE.CylinderGeometry(0.0036, 0.0040, 0.020, 8);
  const shells = [];
  let nextShellIdx = 0;

  for (let i = 0; i < SHELL_COUNT; i++) {
    const mesh = new THREE.Mesh(shellGeo, matShellBrass);
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    shellGroup.add(mesh);

    shells.push({
      mesh,
      active: false,
      life: 0,
      maxLife: 0.72,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
    });
  }

  const _tmpSpawnPos = new THREE.Vector3();
  const _tmpInvMat = new THREE.Matrix4();

  function ejectShell() {
    const s = shells[nextShellIdx];
    nextShellIdx = (nextShellIdx + 1) % SHELL_COUNT;

    // Convert ejection port position into group (camera) local space
    weaponRig.updateMatrixWorld(true);
    group.updateMatrixWorld(true);
    ejectionAnchor.getWorldPosition(_tmpSpawnPos);
    _tmpInvMat.copy(group.matrixWorld).invert();
    _tmpSpawnPos.applyMatrix4(_tmpInvMat);

    s.mesh.position.copy(_tmpSpawnPos);
    s.mesh.rotation.set(
      Math.PI * 0.5 + (Math.random() - 0.5) * 0.4,
      (Math.random() - 0.5) * 0.4,
      Math.random() * Math.PI
    );
    s.mesh.visible = true;
    s.active = true;
    s.life = 0;
    s.maxLife = 0.65 + Math.random() * 0.18;

    // Crisp upward-right ejection arc
    s.vel.set(
      0.85 + Math.random() * 0.42,
      0.72 + Math.random() * 0.34,
      0.16 + Math.random() * 0.22
    );
    s.angVel.set(
      14 + Math.random() * 14,
      -12 + Math.random() * 24,
      18 + Math.random() * 16
    );
  }

  // --------------------------------------------------------------------------
  // Animation & Recoil State
  // --------------------------------------------------------------------------
  let time = 0;
  let bobPhase = 0;
  let adsFactor = 0;
  let sprintFactor = 0;
  let wasGrounded = true;
  let landDip = 0;
  let airOffset = 0;

  // Recoil & muzzle flash state
  let recoilZ = 0;
  let recoilPitch = 0;
  let recoilYaw = 0;
  let recoilRoll = 0;
  let boltKick = 0;
  let muzzleFlashTimer = 0;
  const MUZZLE_FLASH_DURATION = 0.046; // ~46ms flash burst

  // Combat Knife slash / execution cutscene state
  let knifeTimer = 0;
  let knifeDuration = 0.34;
  let knifeIsExec = false;
  let rifleHideOffset = 0;

  const _targetPos = new THREE.Vector3();

  // --------------------------------------------------------------------------
  // Public API Methods
  // --------------------------------------------------------------------------

  function triggerShot() {
    const isSniper = currentWeaponMode === 'sniper';
    // Recoil scaled smoothly for ADS vs Hip-fire (heavier punch on Bolt-Action Sniper!)
    const hipWeight = 1 - adsFactor * 0.42;
    const mult = isSniper ? 1.9 : 1.0;
    recoilZ = Math.min(0.08, recoilZ + 0.032 * hipWeight * mult);
    recoilPitch = Math.min(0.22, recoilPitch + 0.056 * hipWeight * mult);
    recoilYaw += (Math.random() - 0.5) * 0.016 * hipWeight;
    recoilRoll += (Math.random() - 0.5) * 0.034 * hipWeight;

    // Visual reciprocating bolt carrier kick
    boltKick = 1.0;

    // Trigger layered starburst muzzle flash & dynamic light
    muzzleFlashTimer = isSniper ? MUZZLE_FLASH_DURATION * 1.45 : MUZZLE_FLASH_DURATION;
    muzzleFlashGroup.visible = !hiddenForScopeOverlay;
    muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    const flashScale = (isSniper ? 1.35 : 0.85) + Math.random() * 0.38;
    muzzleFlashGroup.scale.set(flashScale, flashScale, flashScale);
    muzzleLight.intensity = isSniper ? 8.5 : 6.0;

    // Eject spinning brass casing
    ejectShell();

    // Play local M4 rifle or booming .338 AWM-X Sniper crack
    if (isSniper) audio.sniperShot(true);
    else audio.gunshot(true);
  }

  function setWeaponMode(mode) {
    currentWeaponMode = mode === 'sniper' ? 'sniper' : 'ar';
    applyWeaponVisuals();
  }

  function setScopeVisual(scopeId) {
    currentScopeId = String(scopeId || 'ar_reddot');
    applyWeaponVisuals();
  }

  function setScopedOverlayHidden(hide) {
    hiddenForScopeOverlay = Boolean(hide);
    weaponRig.visible = !hiddenForScopeOverlay;
  }

  function triggerKnife(isExecution = false) {
    knifeIsExec = Boolean(isExecution);
    knifeDuration = knifeIsExec ? 0.56 : 0.34;
    knifeTimer = knifeDuration;
    audio.knife(knifeIsExec);
  }

  function startReloadSound() {
    audio.reload();
  }

  function getMuzzleWorldPos(outVec3 = new THREE.Vector3()) {
    muzzleAnchor.updateWorldMatrix(true, false);
    muzzleAnchor.getWorldPosition(outVec3);
    return outVec3;
  }

  function setVisible(flag) {
    group.visible = Boolean(flag);
  }

  function update(dt, state = {}) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    time += safeDt;

    const moving = Boolean(state.moving);
    const sprinting = Boolean(state.sprinting);
    const grounded = state.grounded !== undefined ? Boolean(state.grounded) : true;
    const reloading = Boolean(state.reloading);
    const reloadProgress = clamp01(typeof state.reloadProgress === 'number' ? state.reloadProgress : 0);
    const wantsAds = Boolean(state.ads) && !reloading;
    const wantsSprint = sprinting && moving && !wantsAds && !reloading;

    // 1) Smooth ADS & Sprint blend factors
    const adsRate = 1 - Math.exp(-16 * safeDt);
    adsFactor += ((wantsAds ? 1 : 0) - adsFactor) * adsRate;

    const sprintRate = 1 - Math.exp(-10 * safeDt);
    sprintFactor += ((wantsSprint ? 1 : 0) - sprintFactor) * sprintRate;

    // 2) Landing dip & airborne inertia
    if (grounded && !wasGrounded) {
      landDip = -0.022;
    }
    wasGrounded = grounded;
    landDip += (0 - landDip) * (1 - Math.exp(-14 * safeDt));

    const targetAir = grounded ? 0 : 0.012;
    airOffset += (targetAir - airOffset) * (1 - Math.exp(-9 * safeDt));

    // 3) Figure-8 walk/sprint sway & subtle idle breathing
    let bobX = 0;
    let bobY = 0;
    let bobRoll = 0;

    if (moving && grounded) {
      const freq = wantsSprint ? 13.2 : 9.4;
      bobPhase += safeDt * freq;
      const moveScale = (wantsSprint ? 1.55 : 1.0) * (1 - adsFactor * 0.80);
      bobX = Math.cos(bobPhase) * 0.011 * moveScale;
      bobY = -Math.abs(Math.sin(bobPhase)) * 0.010 * moveScale + 0.004 * moveScale;
      bobRoll = Math.cos(bobPhase) * 0.018 * moveScale;
    } else {
      // Gently decay phase and apply subtle breathing sway
      const idleScale = 1 - adsFactor * 0.82;
      bobX = Math.sin(time * 1.45) * 0.0022 * idleScale;
      bobY = Math.cos(time * 2.15) * 0.0018 * idleScale;
      bobRoll = Math.sin(time * 1.1) * 0.004 * idleScale;
    }

    // 4) Snappy recoil & bolt recovery
    const recDecay = Math.exp(-18 * safeDt);
    recoilZ *= recDecay;
    recoilPitch *= Math.exp(-16 * safeDt);
    recoilYaw *= Math.exp(-15 * safeDt);
    recoilRoll *= Math.exp(-15 * safeDt);
    boltKick *= Math.exp(-26 * safeDt);

    // 5) Reload choreography (weapon tilt + mag drop/insert + bolt rack)
    let reloadPosX = 0;
    let reloadPosY = 0;
    let reloadPosZ = 0;
    let reloadRotX = 0;
    let reloadRotY = 0;
    let reloadRotZ = 0;
    let magDropY = 0;
    let magTiltX = 0;
    let magVis = true;
    let leftOffX = 0;
    let leftOffY = 0;
    let leftOffZ = 0;
    let reloadBoltPull = 0;

    if (reloading) {
      const p = reloadProgress;
      // Overall tilt envelope (tilts in 0..0.18, holds, returns 0.86..1.0)
      const tiltIn = smoothstep(0.0, 0.16, p);
      const tiltOut = 1 - smoothstep(0.86, 1.0, p);
      const tiltEnv = tiltIn * tiltOut;

      reloadPosX = -0.045 * tiltEnv;
      reloadPosY = -0.032 * tiltEnv;
      reloadPosZ = 0.022 * tiltEnv;
      reloadRotX = 0.18 * tiltEnv;
      reloadRotY = 0.28 * tiltEnv;
      reloadRotZ = 0.42 * tiltEnv;

      // Magazine drop out (0.16..0.44), offscreen swap (0.44..0.52), slide back in (0.52..0.72)
      if (p >= 0.16 && p < 0.46) {
        const t = smoothstep(0.16, 0.44, p);
        magDropY = -0.26 * t;
        magTiltX = 0.25 * t;
      } else if (p >= 0.46 && p < 0.52) {
        magDropY = -0.28;
        magVis = false;
      } else if (p >= 0.52 && p < 0.72) {
        const t = smoothstep(0.52, 0.70, p);
        magDropY = -0.26 * (1 - t);
        magTiltX = 0.18 * (1 - t);
      }

      // Crisp upward bump when fresh magazine locks home (~0.69..0.76)
      if (p >= 0.68 && p <= 0.78) {
        const bump = Math.sin(((p - 0.68) / 0.10) * Math.PI);
        reloadPosY += 0.015 * bump;
        reloadRotX += 0.045 * bump;
      }

      // Support hand dips with magazine during mag swap (0.14..0.76)
      const handIn = smoothstep(0.12, 0.26, p);
      const handOut = 1 - smoothstep(0.68, 0.82, p);
      const handEnv = handIn * handOut;
      leftOffX = 0.015 * handEnv;
      leftOffY = -0.085 * handEnv + magDropY * 0.35;
      leftOffZ = 0.115 * handEnv;

      // Bolt rack pull & release (0.78..0.90)
      if (p >= 0.78 && p <= 0.90) {
        const pull = smoothstep(0.78, 0.84, p);
        const release = 1 - smoothstep(0.84, 0.89, p);
        reloadBoltPull = pull * release;
        reloadRotZ -= 0.10 * reloadBoltPull;
        reloadPosZ += 0.014 * reloadBoltPull;
      }
    }

    // Apply magazine & support hand & reciprocating bolt transforms
    magMesh.visible = magVis;
    magMesh.position.set(magBasePos.x, magBasePos.y + magDropY, magBasePos.z);
    magMesh.rotation.set(magTiltX, 0, 0);

    leftHand.position.set(
      leftHandBasePos.x + leftOffX,
      leftHandBasePos.y + leftOffY,
      leftHandBasePos.z + leftOffZ
    );

    const totalBoltSlide = Math.min(1, boltKick + reloadBoltPull);
    boltMesh.position.z = boltBaseZ + totalBoltSlide * 0.024;

    // 5B) Close-Quarter Knife Slash / Execution Cutscene Animation
    if (knifeTimer > 0) {
      knifeTimer = Math.max(0, knifeTimer - safeDt);
      const prog = clamp01(1 - knifeTimer / Math.max(0.01, knifeDuration));
      rifleHideOffset += (1 - rifleHideOffset) * (1 - Math.exp(-26 * safeDt));
      knifeRig.visible = true;

      if (knifeIsExec) {
        // Dramatic 0.56s two-hand Execution Plunge right into chest/throat!
        const windUp = smoothstep(0.0, 0.24, prog);
        const strike = smoothstep(0.24, 0.44, prog);
        const holdOut = 1 - smoothstep(0.72, 1.0, prog);

        const kx = (0.28 - 0.10 * windUp - 0.19 * strike) * holdOut + 0.34 * (1 - holdOut);
        const ky = (-0.16 + 0.11 * windUp - 0.05 * strike) * holdOut - 0.36 * (1 - holdOut);
        const kz = (-0.28 + 0.06 * windUp - 0.20 * strike) * holdOut;

        knifeRig.position.set(kx, ky, kz);
        knifePivot.rotation.set(
          -0.25 + 0.65 * windUp - 1.15 * strike,
          0.35 - 0.55 * strike,
          0.45 + 0.55 * windUp - 1.35 * strike
        );
      } else {
        // Snappy diagonal Quick-Knife Slash swipe across screen
        const sweep = smoothstep(0.10, 0.68, prog);
        const exit = 1 - smoothstep(0.68, 1.0, prog);
        knifeRig.position.set(
          0.30 - sweep * 0.58,
          -0.14 - Math.sin(sweep * Math.PI) * 0.10 - (1 - exit) * 0.26,
          -0.30 - Math.sin(sweep * Math.PI) * 0.14
        );
        knifePivot.rotation.set(
          -0.55 + sweep * 0.4,
          0.95 - sweep * 2.1,
          0.90 + sweep * 1.1
        );
      }
    } else {
      knifeRig.visible = false;
      rifleHideOffset += (0 - rifleHideOffset) * (1 - Math.exp(-18 * safeDt));
    }

    // 6) Compose final weaponRig position (Hip <-> ADS + sway + sprint + recoil + reload + knife dip)
    _targetPos.lerpVectors(HIP_POS, ADS_POS, adsFactor);
    weaponRig.position.set(
      _targetPos.x + bobX + reloadPosX - 0.042 * sprintFactor,
      _targetPos.y + bobY + landDip + airOffset + reloadPosY - 0.028 * sprintFactor - 0.30 * rifleHideOffset,
      _targetPos.z + recoilZ + reloadPosZ + 0.016 * sprintFactor + 0.06 * rifleHideOffset
    );

    // Subtle hip resting cant lerps to exact (0,0,0) in ADS for razor-true sight alignment
    const hipRestY = 0.018 * (1 - adsFactor);
    const hipRestZ = -0.012 * (1 - adsFactor);

    riflePivot.rotation.set(
      recoilPitch + reloadRotX - 0.15 * sprintFactor,
      hipRestY + recoilYaw + reloadRotY + 0.42 * sprintFactor,
      hipRestZ + bobRoll + recoilRoll + reloadRotZ + 0.15 * sprintFactor
    );

    // 7) Update muzzle flash & dynamic light decay (~45ms)
    if (muzzleFlashTimer > 0) {
      muzzleFlashTimer -= safeDt;
      if (muzzleFlashTimer <= 0) {
        muzzleFlashTimer = 0;
        muzzleFlashGroup.visible = false;
        muzzleLight.intensity = 0;
      } else {
        const frac = muzzleFlashTimer / MUZZLE_FLASH_DURATION;
        muzzleLight.intensity = 6.0 * frac;
        flashMat.opacity = 0.35 + 0.65 * frac;
      }
    }

    // 8) Update flying ejected brass shell casings
    for (let i = 0; i < SHELL_COUNT; i++) {
      const s = shells[i];
      if (!s.active) continue;

      s.life += safeDt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      // Gravity & ballistic motion in camera space
      s.vel.y -= 7.8 * safeDt;
      s.mesh.position.addScaledVector(s.vel, safeDt);
      s.mesh.rotation.x += s.angVel.x * safeDt;
      s.mesh.rotation.y += s.angVel.y * safeDt;
      s.mesh.rotation.z += s.angVel.z * safeDt;
    }
  }

  return {
    group,
    update,
    triggerShot,
    triggerKnife,
    startReloadSound,
    getMuzzleWorldPos,
    setVisible,
    setWeaponMode,
    setScopeVisual,
    setScopedOverlayHidden,
    audio,
  };
}
