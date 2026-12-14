import * as THREE from './vendor/three.module.js';

// ============================================================================
// PROCEDURAL CANVAS TEXTURE GENERATORS (100% self-contained, zero external URLs)
// ============================================================================

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/**
 * Glossy cream & charcoal checkered marble tile floor with subtle veining & brass grout.
 */
function createMarbleTileTexture(repeatX, repeatY) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const half = size / 2;

  const drawTile = (ox, oy, isLight) => {
    const grad = ctx.createLinearGradient(ox, oy, ox + half, oy + half);
    if (isLight) {
      grad.addColorStop(0, '#f4efe6');
      grad.addColorStop(0.5, '#eae2d3');
      grad.addColorStop(1, '#dfd5c3');
    } else {
      grad.addColorStop(0, '#363b45');
      grad.addColorStop(0.5, '#2b303a');
      grad.addColorStop(1, '#232730');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, half, half);

    // Subtle organic marble veins
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, half, half);
    ctx.clip();
    ctx.strokeStyle = isLight ? 'rgba(155, 145, 130, 0.22)' : 'rgba(195, 210, 230, 0.14)';
    for (let v = 0; v < 5; v++) {
      ctx.lineWidth = 1 + (v % 2) * 1.2;
      ctx.beginPath();
      const startY = oy + ((v * 57 + 19) % half);
      ctx.moveTo(ox - 10, startY);
      ctx.bezierCurveTo(
        ox + half * 0.35, startY + (v % 2 === 0 ? 28 : -24),
        ox + half * 0.7, startY + (v % 2 === 0 ? -18 : 30),
        ox + half + 10, startY + 12
      );
      ctx.stroke();
    }
    // Glossy diagonal sheen
    const sheen = ctx.createLinearGradient(ox, oy, ox + half, oy + half);
    sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(ox, oy, half, half);
    ctx.restore();

    // Inner bevel + brass grout line
    ctx.strokeStyle = isLight ? 'rgba(180, 165, 140, 0.45)' : 'rgba(120, 130, 145, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 1.5, oy + 1.5, half - 3, half - 3);
  };

  drawTile(0, 0, true);
  drawTile(half, 0, false);
  drawTile(0, half, false);
  drawTile(half, half, true);

  return toTexture(c, repeatX, repeatY);
}

/**
 * Brushed architectural concrete pillar texture with horizontal reveal seams and warm trim.
 */
function createConcretePillarTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  const base = ctx.createLinearGradient(0, 0, 256, 0);
  base.addColorStop(0, '#cfd5de');
  base.addColorStop(0.5, '#dfe4ec');
  base.addColorStop(1, '#c5ccd6');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle brushed aggregate grain
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(70,80,95,0.08)';
    ctx.fillRect(x, y, 3, 1);
  }

  // Horizontal architectural panel seams
  ctx.strokeStyle = 'rgba(75, 85, 99, 0.45)';
  ctx.lineWidth = 3;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Dark marble plinth base & mezzanine accent band
  ctx.fillStyle = '#272c35';
  ctx.fillRect(0, 456, 256, 56);
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(0, 452, 256, 5);

  // Mid-height sleek brushed aluminum collar + glowing strip
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 240, 256, 26);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 251, 256, 5);

  return toTexture(c, 1, 1);
}

/**
 * Illuminated 2-shop panoramic storefront canvas (diffuse + emissive maps).
 * Each shop gets half of a crisp 2048x512 canvas: dark aluminum framing,
 * glowing neon marquee header, warm glass showcase interior, and display silhouettes.
 */
function createStorefrontTextures(shopLeft, shopRight) {
  const W = 2048;
  const H = 512;
  const diffCanvas = makeCanvas(W, H);
  const dctx = diffCanvas.getContext('2d');
  const emCanvas = makeCanvas(W, H);
  const ectx = emCanvas.getContext('2d');

  // Dark architectural mullion backdrop
  dctx.fillStyle = '#181c24';
  dctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  const drawShop = (ox, w, shop) => {
    const pad = 26;
    const x0 = ox + pad;
    const sw = w - pad * 2;

    // Outer sleek frame surround
    dctx.fillStyle = '#232936';
    dctx.fillRect(x0, 12, sw, H - 24);

    // Top Signboard Fascia (y: 22..136)
    const signGrad = dctx.createLinearGradient(x0, 22, x0 + sw, 136);
    signGrad.addColorStop(0, shop.signBgA);
    signGrad.addColorStop(1, shop.signBgB);
    dctx.fillStyle = signGrad;
    dctx.fillRect(x0 + 10, 22, sw - 20, 114);

    // Emissive signboard glow
    ectx.fillStyle = shop.signGlow;
    ectx.globalAlpha = 0.35;
    ectx.fillRect(x0 + 10, 22, sw - 20, 114);
    ectx.globalAlpha = 1.0;

    // Accent neon underline bar
    dctx.fillStyle = shop.accent;
    dctx.fillRect(x0 + 10, 128, sw - 20, 8);
    ectx.fillStyle = shop.accent;
    ectx.fillRect(x0 + 10, 128, sw - 20, 8);

    // Bold Shop Name Typography
    dctx.font = '900 66px "Segoe UI", Arial, sans-serif';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillStyle = '#ffffff';
    dctx.fillText(shop.name, x0 + sw / 2, 74);

    ectx.font = '900 66px "Segoe UI", Arial, sans-serif';
    ectx.textAlign = 'center';
    ectx.textBaseline = 'middle';
    ectx.fillStyle = shop.textGlow || '#ffffff';
    ectx.fillText(shop.name, x0 + sw / 2, 74);

    // Subtitle / tagline
    dctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    dctx.fillStyle = shop.accent;
    dctx.fillText(shop.sub, x0 + sw / 2, 113);

    // Glowing Glass Showcase Window (y: 152..474)
    const winX = x0 + 16;
    const winY = 152;
    const winW = sw - 32;
    const winH = 324;

    const intGrad = dctx.createLinearGradient(winX, winY, winX, winY + winH);
    intGrad.addColorStop(0, shop.intTop);
    intGrad.addColorStop(0.55, shop.intMid);
    intGrad.addColorStop(1, shop.intBot);
    dctx.fillStyle = intGrad;
    dctx.fillRect(winX, winY, winW, winH);

    // Warm interior emissive backing so storefronts illuminate the mall
    const emWin = ectx.createLinearGradient(winX, winY, winX, winY + winH);
    emWin.addColorStop(0, shop.intGlow);
    emWin.addColorStop(1, '#1a1610');
    ectx.fillStyle = emWin;
    ectx.globalAlpha = 0.55;
    ectx.fillRect(winX, winY, winW, winH);
    ectx.globalAlpha = 1.0;

    // Ceiling spotlight cones inside the shop
    for (let s = 0; s < 5; s++) {
      const sx = winX + winW * (0.12 + s * 0.19);
      const cone = dctx.createRadialGradient(sx, winY + 12, 4, sx, winY + 115, 120);
      cone.addColorStop(0, 'rgba(255, 252, 235, 0.72)');
      cone.addColorStop(1, 'rgba(255, 252, 235, 0.0)');
      dctx.fillStyle = cone;
      dctx.fillRect(sx - 110, winY, 220, 210);
    }

    // Interior backlit merchandise shelves / displays
    dctx.fillStyle = 'rgba(20, 25, 36, 0.55)';
    for (let col = 0; col < 3; col++) {
      const bx = winX + 42 + col * (winW / 3 - 10);
      const bw = winW / 3 - 78;
      // Display counter or shelving rack
      dctx.fillRect(bx, winY + 195, bw, 115);
      // Glowing shelf strips
      dctx.fillStyle = shop.accent;
      dctx.fillRect(bx + 12, winY + 100, bw - 24, 6);
      dctx.fillRect(bx + 12, winY + 148, bw - 24, 6);
      ectx.fillStyle = shop.accent;
      ectx.fillRect(bx + 12, winY + 100, bw - 24, 5);
      ectx.fillRect(bx + 12, winY + 148, bw - 24, 5);
      // Product boxes / screens on shelves
      dctx.fillStyle = 'rgba(245, 248, 255, 0.8)';
      for (let p = 0; p < 4; p++) {
        dctx.fillRect(bx + 20 + p * ((bw - 44) / 4), winY + 72, 24, 26);
        dctx.fillRect(bx + 20 + p * ((bw - 44) / 4), winY + 120, 24, 26);
      }
      dctx.fillStyle = 'rgba(20, 25, 36, 0.55)';
    }

    // Central glass entrance doorway silhouette
    const doorW = 175;
    const doorX = winX + (winW - doorW) / 2;
    dctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    dctx.fillRect(doorX, winY + 34, doorW, winH - 34);
    dctx.strokeStyle = '#cbd5e1';
    dctx.lineWidth = 4;
    dctx.strokeRect(doorX, winY + 34, doorW, winH - 34);
    // Door chrome handles
    dctx.fillStyle = '#e2e8f0';
    dctx.fillRect(doorX + doorW / 2 - 12, winY + 170, 5, 58);
    dctx.fillRect(doorX + doorW / 2 + 7, winY + 170, 5, 58);

    // Diagonal glass window reflection streaks
    dctx.save();
    dctx.beginPath();
    dctx.rect(winX, winY, winW, winH);
    dctx.clip();
    dctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    dctx.beginPath();
    dctx.moveTo(winX + 80, winY);
    dctx.lineTo(winX + 185, winY);
    dctx.lineTo(winX + 40, winY + winH);
    dctx.lineTo(winX - 65, winY + winH);
    dctx.closePath();
    dctx.fill();

    dctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    dctx.beginPath();
    dctx.moveTo(winX + 520, winY);
    dctx.lineTo(winX + 610, winY);
    dctx.lineTo(winX + 465, winY + winH);
    dctx.lineTo(winX + 375, winY + winH);
    dctx.closePath();
    dctx.fill();
    dctx.restore();

    // Sleek black aluminum vertical mullions
    dctx.fillStyle = '#111621';
    dctx.fillRect(winX + winW * 0.33, winY, 10, winH);
    dctx.fillRect(winX + winW * 0.67, winY, 10, winH);
    // Base kickplate
    dctx.fillStyle = '#1e2430';
    dctx.fillRect(winX, winY + winH - 18, winW, 18);
  };

  drawShop(0, W / 2, shopLeft);
  drawShop(W / 2, W / 2, shopRight);

  // Center architectural column strip dividing the two shops
  dctx.fillStyle = '#2d3444';
  dctx.fillRect(W / 2 - 16, 0, 32, H);
  dctx.fillStyle = '#475569';
  dctx.fillRect(W / 2 - 4, 0, 8, H);

  return {
    map: toTexture(diffCanvas),
    emissiveMap: toTexture(emCanvas),
  };
}

/**
 * Escalator ribbed metallic step treads with bright yellow safety edge stripes.
 */
function createEscalatorTreadTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 512);

  // Step grooves
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(14, y + 2, 228, 22);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, y + 24, 228, 8);
    // Vertical ribbed comb lines
    ctx.fillStyle = '#64748b';
    for (let x = 22; x < 236; x += 12) {
      ctx.fillRect(x, y + 4, 4, 18);
    }
    // Yellow safety nosing stripe on every step
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14, y + 21, 228, 3);
  }

  // Left & right yellow safety side borders + chrome skirt
  ctx.fillStyle = '#facc15';
  ctx.fillRect(8, 0, 8, 512);
  ctx.fillRect(240, 0, 8, 512);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 8, 512);
  ctx.fillRect(248, 0, 8, 512);

  return toTexture(c, 1, 3);
}

/**
 * Tinted glass railing texture with brushed chrome top handrail & vertical posts.
 */
function createGlassRailingTexture(repeatX = 4) {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');

  // Tinted translucent cyan-glass panel
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
  g.addColorStop(0.5, 'rgba(125, 211, 252, 0.24)');
  g.addColorStop(1, 'rgba(56, 189, 248, 0.36)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 14, 256, 102);

  // Brushed chrome top handrail bar
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 12, 256, 3);

  // Bottom metal mounting shoe
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 114, 256, 14);

  // Vertical stainless posts
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 12, 8, 106);
  ctx.fillRect(248, 12, 8, 106);

  return toTexture(c, repeatX, 1);
}

/**
 * Sunlit skylight glass roof with bright blue sky, soft clouds & aluminum mullion grid.
 */
function createSkylightTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 512, 512);
  sky.addColorStop(0, '#bae6fd');
  sky.addColorStop(0.45, '#e0f2fe');
  sky.addColorStop(1, '#93c5fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);

  // Bright sun-glow bloom
  const sun = ctx.createRadialGradient(180, 170, 20, 180, 170, 220);
  sun.addColorStop(0, 'rgba(255, 253, 240, 0.95)');
  sun.addColorStop(0.5, 'rgba(255, 250, 230, 0.45)');
  sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  // Aluminum skylight frame grid
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  return toTexture(c, 3, 3);
}

/**
 * Glowing cyan fountain water surface texture with gentle concentric ripples.
 */
function createWaterTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 140);
  g.addColorStop(0, '#a5f3fc');
  g.addColorStop(0.45, '#22d3ee');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2.5;
  for (let r = 24; r <= 116; r += 22) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  return toTexture(c);
}

/**
 * Sleek mall kiosk / cover crate texture with backlit brand stripe.
 */
function createKioskTexture(title, accentHex) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 256);

  // Warm wood-slat accent panel
  ctx.fillStyle = '#b08968';
  for (let x = 16; x < 496; x += 22) {
    ctx.fillRect(x, 78, 14, 152);
  }

  // Sleek top counter lip + LED accent strip
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 28);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 28, 512, 10);

  // Brand nameplate
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(96, 46, 320, 44);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(96, 46, 320, 44);

  ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 68);

  return toTexture(c);
}

/**
 * Tactical supply / delivery crate texture for mall corridor cover.
 */
function createCoverCrateTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#475569';
  ctx.fillRect(16, 16, 224, 224);

  // Diagonal reinforced ribs
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(236, 236);
  ctx.moveTo(236, 20);
  ctx.lineTo(20, 236);
  ctx.stroke();

  // Hazard stripe badge
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(68, 106, 120, 44);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 20px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MALL CARGO', 128, 128);

  return toTexture(c);
}

/**
 * Perimeter ceiling soffit with recessed warm architectural LED panels.
 */
function createCeilingSoffitTexture(repeatX, repeatY) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e8edf3';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);

  // Bright recessed LED troffer
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(48, 96, 160, 64);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 96, 160, 64);

  return toTexture(c, repeatX, repeatY);
}

// ============================================================================
// TRAINING ROOM PROCEDURAL TEXTURES
// ============================================================================

/**
 * Training room polished concrete floor with painted yellow 10m / 15m / 20m lines.
 * Covers x in [-13, 13] (26m) and z in [-14, 14] (28m).
 * Player spawns at z = +9.5 facing -Z:
 *   - 10m line => z = -0.5
 *   - 15m line => z = -5.5
 *   - 20m line => z = -10.5
 */
function createTrainingFloorTexture() {
  const W = 1024;
  const H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Polished tactical concrete tile grid
  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, W, H);

  const cell = 64;
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      const alt = ((x / cell) + (y / cell)) % 2 === 0;
      ctx.fillStyle = alt ? '#394252' : '#323a48';
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }

  // Helper: map world (x, z) to canvas (u, v) on PlaneGeometry(26, 28) rotated -PI/2 around X
  // For PlaneGeometry rotated -PI/2 around X:
  //   world x = -13 -> u = 0, world x = +13 -> u = W
  //   world z = -14 -> v = 0, world z = +14 -> v = H
  const wx = (x) => ((x + 13) / 26) * W;
  const wz = (z) => ((z + 14) / 28) * H;

  // Firing box around spawn (z = 8.0 .. 11.2)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.strokeRect(wx(-5.5), wz(7.8), wx(5.5) - wx(-5.5), wz(11.2) - wz(7.8));
  ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.fillRect(wx(-5.5), wz(7.8), wx(5.5) - wx(-5.5), wz(11.2) - wz(7.8));

  ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.textAlign = 'center';
  ctx.fillText('FIRING LINE // START', wx(0), wz(10.6));

  // Painted yellow tactical distance lines (10m, 15m, 20m from spawn z=9.5)
  const lines = [
    { z: -0.5, label: '10M' },
    { z: -5.5, label: '15M' },
    { z: -10.5, label: '20M' },
  ];
  for (const ln of lines) {
    const py = wz(ln.z);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(wx(-12.2), py - 4, wx(12.2) - wx(-12.2), 8);

    // Distance stencil badge
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx(-1.1), py - 18, 92, 36);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx(-1.1), py - 18, 92, 36);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ln.label, wx(-1.1) + 46, py);
  }

  // Bay zone labels
  ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('RECOIL LAB', wx(-6.5), wz(3.2));
  ctx.fillText('TARGET GALLERY', wx(5.2), wz(3.2));

  // Subtle bay dividing yellow dashed line at x = -1.4
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(wx(-1.4), wz(-13.2));
  ctx.lineTo(wx(-1.4), wz(7.2));
  ctx.stroke();
  ctx.setLineDash([]);

  return toTexture(c);
}

/**
 * Crisp white painted Recoil Spray Wall with grid & concentric bullseye rings.
 */
function createRecoilWallTexture() {
  const W = 1024;
  const H = 716;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Crisp matte off-white board so dark bullet decals pop cleanly
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Measurement grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 64; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 76);
    ctx.lineTo(x, H - 24);
    ctx.stroke();
  }
  for (let y = 76; y < H - 24; y += 64) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(W - 24, y);
    ctx.stroke();
  }

  // Top header strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 64, W, 6);
  ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE RECOIL SPRAY WALL  //  AR-15 PATTERN LAB', W / 2, 34);

  // Outer border
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Concentric bullseye rings (centered slightly lower for comfortable spray climb room)
  const cx = W / 2;
  const cy = H * 0.62;
  const rings = [210, 160, 112, 66, 26];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 4 ? '#ef4444' : '#334155';
    ctx.lineWidth = idx === 0 || idx === 4 ? 5 : 3;
    ctx.stroke();
  });

  // Crosshair axes through bullseye
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 245, cy);
  ctx.lineTo(cx + 245, cy);
  ctx.moveTo(cx, cy - 260);
  ctx.lineTo(cx, cy + 220);
  ctx.stroke();

  // Crisp red bullseye center dot
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  return toTexture(c);
}

/**
 * Reusable sleek banner canvas for Training Room signage & buttons.
 */
function createBannerTexture(title, subtitle, bgHex, accentHex, w = 1024, h = 192) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = accentHex;
  ctx.fillRect(16, h - 22, w - 32, 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(h * 0.34)}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(title, w / 2, subtitle ? h * 0.40 : h * 0.50);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = `800 ${Math.round(h * 0.17)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(subtitle, w / 2, h * 0.72);
  }

  return toTexture(c);
}

/**
 * Tactical acoustic-panel wall texture for the Training Room.
 */
function createRangeWallTexture(repeatX = 4) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(0, 0, 512, 512);

  // Lower charcoal ballistic wainscot
  ctx.fillStyle = '#2c3545';
  ctx.fillRect(0, 315, 512, 197);

  // Cyan & gold tactical stripe
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 305, 512, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 315, 512, 5);

  // Vertical acoustic panel grooves
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  return toTexture(c, repeatX, 1);
}

// ============================================================================
// GEOMETRY HELPERS
// ============================================================================

function addCollider(colliders, minX, maxX, minY, maxY, minZ, maxZ) {
  colliders.push({ minX, maxX, minY, maxY, minZ, maxZ });
}

function addBox(group, shootables, colliders, opts) {
  const {
    x, y, z, w, h, d,
    material,
    collide = true,
    shootable = true,
    castShadow = false,
    receiveShadow = true,
    colliderMaxY = null,
  } = opts;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);

  if (shootable && shootables) {
    shootables.push(mesh);
  }
  if (collide && colliders) {
    addCollider(
      colliders,
      x - w / 2,
      x + w / 2,
      y - h / 2,
      colliderMaxY !== null ? colliderMaxY : y + h / 2,
      z - d / 2,
      z + d / 2
    );
  }
  return mesh;
}

// ============================================================================
// 1. BUILD 2-STORY 3D SHOPPING MALL MAP
// ============================================================================

export function buildMallMap(scene) {
  const group = new THREE.Group();
  const colliders = [];
  const ramps = [];
  const floors = [];
  const shootables = [];

  // Bright modern daylight sky backdrop & airy distance haze
  scene.background = new THREE.Color(0xc8e1f5);
  scene.fog = new THREE.Fog(0xdbeafe, 46, 98);

  // ---- LIGHTING (Bright, crisp, modern mall — zero dark muddy corners) ----
  const hemi = new THREE.HemisphereLight(0xf4f9ff, 0x9aa7ba, 1.2);
  hemi.position.set(0, 12, 0);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff7e8, 1.35);
  sun.position.set(14, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  group.add(sun);

  const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.58);
  fillLight.position.set(-16, 18, -14);
  group.add(fillLight);

  const fountainGlow = new THREE.PointLight(0xbae6fd, 1.35, 22, 1.35);
  fountainGlow.position.set(0, 3.0, 0);
  group.add(fountainGlow);

  const atriumGlow = new THREE.PointLight(0xfff4e0, 1.15, 34, 1.15);
  atriumGlow.position.set(0, 8.2, 0);
  group.add(atriumGlow);

  // ---- SHARED PROCEDURAL MATERIALS ----
  const marbleFloorMat = new THREE.MeshStandardMaterial({
    map: createMarbleTileTexture(9, 9),
    roughness: 0.25,
    metalness: 0.12,
  });

  const mezzFloorMat = new THREE.MeshStandardMaterial({
    map: createMarbleTileTexture(9, 2),
    roughness: 0.26,
    metalness: 0.12,
  });

  const mezzSideMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.2,
  });

  const mezzSlabMaterials = [
    mezzSideMat,
    mezzSideMat,
    mezzFloorMat,
    mezzSideMat,
    mezzSideMat,
    mezzSideMat,
  ];

  const pillarMat = new THREE.MeshStandardMaterial({
    map: createConcretePillarTexture(),
    roughness: 0.52,
    metalness: 0.14,
  });

  const marbleTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece3,
    roughness: 0.28,
    metalness: 0.1,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x263040,
    roughness: 0.35,
    metalness: 0.65,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    roughness: 0.22,
    metalness: 0.78,
  });

  const waterMat = new THREE.MeshStandardMaterial({
    map: createWaterTexture(),
    emissive: 0x06b6d4,
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.15,
  });

  const planterMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3,
    roughness: 0.38,
    metalness: 0.08,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x228b4e,
    roughness: 0.78,
    metalness: 0.02,
  });

  const crateMat = new THREE.MeshStandardMaterial({
    map: createCoverCrateTexture(),
    roughness: 0.58,
    metalness: 0.2,
  });

  const glassRailMat = new THREE.MeshStandardMaterial({
    map: createGlassRailingTexture(5),
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });

  const escalatorTreadMat = new THREE.MeshStandardMaterial({
    map: createEscalatorTreadTexture(),
    roughness: 0.42,
    metalness: 0.45,
  });

  const escalatorSideMat = new THREE.MeshStandardMaterial({
    map: createGlassRailingTexture(3),
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });

  // ---- 1. GROUND FLOOR (36m x 36m at y = 0) ----
  const groundFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), marbleFloorMat);
  groundFloor.rotation.x = -Math.PI / 2;
  groundFloor.receiveShadow = true;
  group.add(groundFloor);
  shootables.push(groundFloor);

  // ---- 2. OUTER WALL COLLIDERS (x = +-18, z = +-18) ----
  addCollider(colliders, -19, 19, 0, 10.5, -19, -18); // North
  addCollider(colliders, -19, 19, 0, 10.5, 18, 19);   // South
  addCollider(colliders, -19, -18, 0, 10.5, -19, 19); // West
  addCollider(colliders, 18, 19, 0, 10.5, -19, 19);   // East

  // ---- 3. ILLUMINATED STOREFRONT WALLS (8 panels = 16 vibrant shops across 2 stories) ----
  const storefrontDefs = [
    // GROUND FLOOR (y: 0 .. 3.85)
    {
      pos: [0, 1.925, -17.95], rotY: 0, w: 36, h: 3.85,
      left: {
        name: 'TECH ZONE', sub: 'GAMING RIGS · AI · AUDIO',
        signBgA: '#0b1e3b', signBgB: '#123666', signGlow: '#0ea5e9', accent: '#38bdf8',
        intTop: '#1e3a5f', intMid: '#2a4d7a', intBot: '#1b2d47', intGlow: '#38bdf8',
      },
      right: {
        name: 'SNEAKER LAB', sub: 'LIMITED DROPS · STREETWEAR',
        signBgA: '#2a160c', signBgB: '#4d2312', signGlow: '#f97316', accent: '#fb923c',
        intTop: '#573624', intMid: '#734a31', intBot: '#382317', intGlow: '#fdba74',
      },
    },
    {
      pos: [0, 1.925, 17.95], rotY: Math.PI, w: 36, h: 3.85,
      left: {
        name: 'CYBER ARCADE', sub: 'VR ARENA · ESPORTS LOUNGE',
        signBgA: '#260b3d', signBgB: '#4a1275', signGlow: '#d946ef', accent: '#e879f9',
        intTop: '#3e1a61', intMid: '#562285', intBot: '#241038', intGlow: '#e879f9',
      },
      right: {
        name: 'ESPRESSO BAR', sub: 'ARTISAN ROAST · PASTRIES',
        signBgA: '#2b1e10', signBgB: '#4a3319', signGlow: '#f59e0b', accent: '#fbbf24',
        intTop: '#6e4e2a', intMid: '#8a6539', intBot: '#3b2916', intGlow: '#fde68a',
      },
    },
    {
      pos: [-17.95, 1.925, 0], rotY: Math.PI / 2, w: 36, h: 3.85,
      left: {
        name: 'URBAN FIT', sub: 'ATHLEISURE · MODERN STUDIO',
        signBgA: '#0d2e22', signBgB: '#144d38', signGlow: '#10b981', accent: '#34d399',
        intTop: '#245242', intMid: '#316e59', intBot: '#18362c', intGlow: '#6ee7b7',
      },
      right: {
        name: 'LUXE WATCH', sub: 'SWISS CHRONOGRAPHS · GOLD',
        signBgA: '#131a2e', signBgB: '#222d4f', signGlow: '#eab308', accent: '#facc15',
        intTop: '#453c28', intMid: '#5e5237', intBot: '#292318', intGlow: '#fef08a',
      },
    },
    {
      pos: [17.95, 1.925, 0], rotY: -Math.PI / 2, w: 36, h: 3.85,
      left: {
        name: 'GAME STOPPER', sub: 'CONSOLES · COLLECTIBLES',
        signBgA: '#360d18', signBgB: '#5c1428', signGlow: '#f43f5e', accent: '#fb7185',
        intTop: '#4f1e2e', intMid: '#6b293f', intBot: '#2e121b', intGlow: '#fda4af',
      },
      right: {
        name: 'FOOD COURT', sub: 'RAMEN · BURGERS · GELATO',
        signBgA: '#3b1c0b', signBgB: '#662f12', signGlow: '#fb923c', accent: '#fde047',
        intTop: '#784624', intMid: '#945930', intBot: '#472914', intGlow: '#fed7aa',
      },
    },

    // UPPER MEZZANINE FLOOR (y: 4.0 .. 9.2)
    {
      pos: [0, 6.6, -17.95], rotY: 0, w: 36, h: 5.2,
      left: {
        name: 'TECH ZONE PRO', sub: 'LEVEL 2 · CREATOR SHOWROOM',
        signBgA: '#0b213d', signBgB: '#154275', signGlow: '#38bdf8', accent: '#7dd3fc',
        intTop: '#22456e', intMid: '#315d91', intBot: '#1d324d', intGlow: '#7dd3fc',
      },
      right: {
        name: 'FOOD COURT TERRACE', sub: 'LEVEL 2 · SKYLINE DINING',
        signBgA: '#3b180e', signBgB: '#6b2a18', signGlow: '#fb923c', accent: '#facc15',
        intTop: '#7a4b29', intMid: '#995e35', intBot: '#4a2c17', intGlow: '#fde68a',
      },
    },
    {
      pos: [0, 6.6, 17.95], rotY: Math.PI, w: 36, h: 5.2,
      left: {
        name: 'SNEAKER LAB VIP', sub: 'LEVEL 2 · CUSTOM STUDIO',
        signBgA: '#2e160d', signBgB: '#592916', signGlow: '#f97316', accent: '#fdba74',
        intTop: '#5e3b28', intMid: '#7a4e36', intBot: '#382216', intGlow: '#fed7aa',
      },
      right: {
        name: 'CYBER ARCADE VIP', sub: 'LEVEL 2 · TOURNAMENT DECK',
        signBgA: '#280e45', signBgB: '#4c1885', signGlow: '#c084fc', accent: '#f0abfc',
        intTop: '#421d69', intMid: '#5c2a91', intBot: '#271240', intGlow: '#f0abfc',
      },
    },
    {
      pos: [-17.95, 6.6, 0], rotY: Math.PI / 2, w: 36, h: 5.2,
      left: {
        name: 'ESPRESSO BAR LOUNGE', sub: 'LEVEL 2 · RESERVE ROASTERY',
        signBgA: '#291c0e', signBgB: '#4f351a', signGlow: '#f59e0b', accent: '#fcd34d',
        intTop: '#6b4d2b', intMid: '#8a6439', intBot: '#3d2a16', intGlow: '#fef08a',
      },
      right: {
        name: 'URBAN FIT STUDIO', sub: 'LEVEL 2 · RUNWAY EDITION',
        signBgA: '#0b2b20', signBgB: '#16523c', signGlow: '#10b981', accent: '#6ee7b7',
        intTop: '#265746', intMid: '#357860', intBot: '#19382d', intGlow: '#a7f3d0',
      },
    },
    {
      pos: [17.95, 6.6, 0], rotY: -Math.PI / 2, w: 36, h: 5.2,
      left: {
        name: 'LUXE WATCH GALLERY', sub: 'LEVEL 2 · PRIVATE BOUTIQUE',
        signBgA: '#131b30', signBgB: '#26345c', signGlow: '#facc15', accent: '#fde047',
        intTop: '#4a402b', intMid: '#66593c', intBot: '#2e271a', intGlow: '#fef08a',
      },
      right: {
        name: 'GAME STOPPER ARENA', sub: 'LEVEL 2 · PRO GEAR & MERCH',
        signBgA: '#380e19', signBgB: '#66182d', signGlow: '#fb7185', accent: '#38bdf8',
        intTop: '#522031', intMid: '#702d44', intBot: '#30131d', intGlow: '#fda4af',
      },
    },
  ];

  for (const sf of storefrontDefs) {
    const { map, emissiveMap } = createStorefrontTextures(sf.left, sf.right);
    const mat = new THREE.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.15,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(sf.w, sf.h), mat);
    wall.position.set(sf.pos[0], sf.pos[1], sf.pos[2]);
    wall.rotation.y = sf.rotY;
    wall.receiveShadow = true;
    group.add(wall);
    shootables.push(wall);
  }

  // ---- 4. 2-LEVEL MEZZANINE WALKWAYS (y = 4.0, width = 4.5m along all 4 sides) ----
  // Slab visual spans y = 3.65 .. 4.0; collider maxY = 3.94 so walking onto y=4.0 off ramps never snags!
  const mezzDecks = [
    { x: 0, z: -15.75, w: 36, d: 4.5, fMinX: -18, fMaxX: 18, fMinZ: -18, fMaxZ: -13.5 },
    { x: 0, z: 15.75, w: 36, d: 4.5, fMinX: -18, fMaxX: 18, fMinZ: 13.5, fMaxZ: 18 },
    { x: -15.75, z: 0, w: 4.5, d: 27, fMinX: -18, fMaxX: -13.5, fMinZ: -13.5, fMaxZ: 13.5 },
    { x: 15.75, z: 0, w: 4.5, d: 27, fMinX: 13.5, fMaxX: 18, fMinZ: -13.5, fMaxZ: 13.5 },
  ];

  for (const deck of mezzDecks) {
    addBox(group, shootables, colliders, {
      x: deck.x,
      y: 3.825,
      z: deck.z,
      w: deck.w,
      h: 0.35,
      d: deck.d,
      material: mezzSlabMaterials,
      collide: true,
      shootable: true,
      castShadow: true,
      receiveShadow: true,
      colliderMaxY: 3.94,
    });
    floors.push({
      minX: deck.fMinX,
      maxX: deck.fMaxX,
      minZ: deck.fMinZ,
      maxZ: deck.fMaxZ,
      y: 4.0,
    });
  }

  // ---- 5. 4 CENTRAL ATRIUM ARCHITECTURAL CONCRETE PILLARS ----
  const pillarCoords = [
    [-13.5, -13.5],
    [13.5, -13.5],
    [-13.5, 13.5],
    [13.5, 13.5],
  ];
  for (const [px, pz] of pillarCoords) {
    addBox(group, shootables, colliders, {
      x: px,
      y: 4.75,
      z: pz,
      w: 0.9,
      h: 9.5,
      d: 0.9,
      material: pillarMat,
      collide: true,
      shootable: true,
      castShadow: true,
      receiveShadow: true,
    });
  }

  // ---- 6. MEZZANINE TINTED GLASS RAILINGS (y = 4.0 .. 4.95, open at escalator landings) ----
  // Low enough (0.95m) to aim & shoot cleanly over while standing, or jump-peek!
  const railingDefs = [
    // North railing: leaves [-13.05 .. -10.3] open for West escalator top landing
    { x: 1.375, z: -13.5, w: 23.35, d: 0.14 },
    // South railing: leaves [+10.3 .. +13.05] open for East escalator top landing
    { x: -1.375, z: 13.5, w: 23.35, d: 0.14 },
    // West railing: spans between NW and SW pillars
    { x: -13.5, z: 0, w: 0.14, d: 26.1 },
    // East railing: spans between NE and SE pillars
    { x: 13.5, z: 0, w: 0.14, d: 26.1 },
  ];
  for (const r of railingDefs) {
    const glassMesh = addBox(group, shootables, colliders, {
      x: r.x,
      y: 4.475,
      z: r.z,
      w: r.w,
      h: 0.95,
      d: r.d,
      material: glassRailMat,
      collide: true,
      shootable: true,
      castShadow: false,
      receiveShadow: false,
      colliderMaxY: 4.82,
    });
    glassMesh.userData.isGlassWindow = true;
  }

  // ---- 7. 2 WIDE WALKABLE ESCALATOR RAMPS (y = 0 -> y = 4.0) ----
  const buildEscalator = ({ minX, maxX, minZ, maxZ, y0, y1, axis, dir }) => {
    ramps.push({ minX, maxX, minZ, maxZ, y0, y1, axis, dir });

    const width = maxX - minX;
    const dz = maxZ - minZ;
    const dy = y1 - y0;
    const slopeLen = Math.hypot(dz, dy);
    const theta = Math.atan2(dy, dz);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const deckThickness = 0.28;
    // Exact center Y so top sloped plane matches linear interpolation y(z) to the millimeter
    const deckCenterY = (y0 + y1) / 2 - (deckThickness / 2) / Math.cos(theta);
    // dir = -1 => high at minZ (-Z), low at maxZ (+Z) => rotation.x = +theta
    // dir = +1 => high at maxZ (+Z), low at minZ (-Z) => rotation.x = -theta
    const rotX = dir === -1 ? theta : -theta;

    // Sloped walkable escalator tread deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, deckThickness, slopeLen),
      escalatorTreadMat
    );
    deck.position.set(cx, deckCenterY, cz);
    deck.rotation.x = rotX;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    shootables.push(deck);

    // Sleek angled glass + chrome side balustrades (left & right of treads)
    const railH = 1.05;
    const railCenterY = (y0 + y1) / 2 + (railH / 2 - 0.12) / Math.cos(theta);
    for (const side of [-1, 1]) {
      const sideX = cx + side * (width / 2 + 0.06);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, railH, slopeLen),
        escalatorSideMat
      );
      rail.position.set(sideX, railCenterY, cz);
      rail.rotation.x = rotX;
      rail.userData.isGlassWindow = true;
      group.add(rail);
      shootables.push(rail);
    }

    // Thin outer cheek-wall collider along the atrium-facing side only (prevents side clipping
    // from ground floor without ever overlapping the walkable ramp interior [minX..maxX])
    const innerEdgeX = cx < 0 ? maxX : minX;
    const outerEdgeX = cx < 0 ? minX : maxX;
    if (cx < 0) {
      addCollider(colliders, innerEdgeX + 0.02, innerEdgeX + 0.18, 0, 2.1, minZ + 0.2, maxZ - 0.2);
      addCollider(colliders, outerEdgeX - 0.18, outerEdgeX - 0.02, 0, 3.6, minZ + 0.2, maxZ - 0.2);
    } else {
      addCollider(colliders, innerEdgeX - 0.18, innerEdgeX - 0.02, 0, 2.1, minZ + 0.2, maxZ - 0.2);
      addCollider(colliders, outerEdgeX + 0.02, outerEdgeX + 0.18, 0, 3.6, minZ + 0.2, maxZ - 0.2);
    }
  };

  // West Escalator: climbs northward from z = -3.5 (y=0) to z = -13.5 (y=4.0, North Mezzanine)
  buildEscalator({
    minX: -12.9, maxX: -10.3,
    minZ: -13.5, maxZ: -3.5,
    y0: 0, y1: 4.0,
    axis: 'z', dir: -1,
  });

  // East Escalator: climbs southward from z = +3.5 (y=0) to z = +13.5 (y=4.0, South Mezzanine)
  buildEscalator({
    minX: 10.3, maxX: 12.9,
    minZ: 3.5, maxZ: 13.5,
    y0: 0, y1: 4.0,
    axis: 'z', dir: 1,
  });

  // ---- 8. CENTRAL ATRIUM FOUNTAIN / PLANTER COVER ISLAND at (0, 0, 0) ----
  // Tiered marble basin (waist/chest-high cover: 5.4m x 5.4m, height 0.95m)
  addBox(group, shootables, colliders, {
    x: 0, y: 0.475, z: 0, w: 5.4, h: 0.95, d: 5.4,
    material: marbleTrimMat,
    castShadow: true,
    receiveShadow: true,
  });

  // Glowing cyan water pool inset on top of the basin
  const waterPool = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 4.5), waterMat);
  waterPool.position.set(0, 0.96, 0);
  group.add(waterPool);

  // Sculptural central marble/chrome spire breaking direct center cross-map sightlines
  addBox(group, shootables, colliders, {
    x: 0, y: 1.9, z: 0, w: 1.5, h: 1.9, d: 1.5,
    material: pillarMat,
    castShadow: true,
    receiveShadow: true,
  });

  // Glowing cyan crown ring atop the fountain spire
  const spireCrown = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.22, 1.75),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.3,
    })
  );
  spireCrown.position.set(0, 2.9, 0);
  group.add(spireCrown);

  // ---- 9. TACTICAL KIOSKS, PLANTER BENCHES & COVER CRATES (GROUND + MEZZANINE) ----
  const northKioskMat = new THREE.MeshStandardMaterial({
    map: createKioskTexture('TECH KIOSK // POP-UP', '#38bdf8'),
    roughness: 0.36,
    metalness: 0.2,
  });
  const southKioskMat = new THREE.MeshStandardMaterial({
    map: createKioskTexture('ESPRESSO // SNACK BAR', '#f59e0b'),
    roughness: 0.36,
    metalness: 0.2,
  });

  // North & South Atrium Kiosks
  addBox(group, shootables, colliders, {
    x: 0, y: 0.675, z: -9.2, w: 3.6, h: 1.35, d: 1.8,
    material: northKioskMat,
    castShadow: true,
  });
  addBox(group, shootables, colliders, {
    x: 0, y: 0.675, z: 9.2, w: 3.6, h: 1.35, d: 1.8,
    material: southKioskMat,
    castShadow: true,
  });

  // 4 Atrium Tactical Planter Benches (crisp peek cover around central lanes)
  const planterSpecs = [
    { x: -6.2, z: -5.0, w: 2.6, d: 1.2 },
    { x: 6.2, z: 5.0, w: 2.6, d: 1.2 },
    { x: -6.2, z: 5.0, w: 1.2, d: 2.6 },
    { x: 6.2, z: -5.0, w: 1.2, d: 2.6 },
  ];
  for (const p of planterSpecs) {
    addBox(group, shootables, colliders, {
      x: p.x, y: 0.55, z: p.z, w: p.w, h: 1.1, d: p.d,
      material: planterMat,
      castShadow: true,
    });
    // Ornamental sculpted greenery hedge on top (non-blocking foliage visual)
    const hedge = new THREE.Mesh(
      new THREE.BoxGeometry(p.w * 0.78, 0.34, p.d * 0.78),
      foliageMat
    );
    hedge.position.set(p.x, 1.26, p.z);
    group.add(hedge);
  }

  // 4 Ground-Floor Corridor Cover Crates & Benches
  addBox(group, shootables, colliders, {
    x: -15.5, y: 0.7, z: 0, w: 1.4, h: 1.4, d: 1.4,
    material: crateMat, castShadow: true,
  });
  addBox(group, shootables, colliders, {
    x: 15.5, y: 0.7, z: 0, w: 1.4, h: 1.4, d: 1.4,
    material: crateMat, castShadow: true,
  });
  addBox(group, shootables, colliders, {
    x: 0, y: 0.525, z: -15.6, w: 2.4, h: 1.05, d: 1.0,
    material: planterMat, castShadow: true,
  });
  addBox(group, shootables, colliders, {
    x: 0, y: 0.525, z: 15.6, w: 2.4, h: 1.05, d: 1.0,
    material: planterMat, castShadow: true,
  });

  // 4 Mezzanine Level Cover Counters (y = 4.0)
  const mezzCovers = [
    { x: 0, z: -15.4, w: 2.4, d: 1.0 },
    { x: 0, z: 15.4, w: 2.4, d: 1.0 },
    { x: -15.4, z: 0, w: 1.0, d: 2.4 },
    { x: 15.4, z: 0, w: 1.0, d: 2.4 },
  ];
  for (const mc of mezzCovers) {
    addBox(group, shootables, colliders, {
      x: mc.x, y: 4.575, z: mc.z, w: mc.w, h: 1.15, d: mc.d,
      material: crateMat,
      castShadow: true,
    });
  }

  // ---- 10. SKYLIGHT ATRIUM CEILING (y = 9.5) + ARCHING METALLIC BEAMS ----
  const skylightMat = new THREE.MeshStandardMaterial({
    map: createSkylightTexture(),
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.62,
    roughness: 0.15,
    metalness: 0.1,
  });
  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(27.2, 27.2), skylightMat);
  skylight.position.set(0, 9.5, 0);
  skylight.rotation.x = Math.PI / 2;
  group.add(skylight);

  // Perimeter ceiling soffits with glowing recessed ceiling panels (y = 9.2)
  const soffitLongMat = new THREE.MeshStandardMaterial({
    map: createCeilingSoffitTexture(9, 1),
    emissive: 0xfff8eb,
    emissiveIntensity: 0.28,
    roughness: 0.6,
  });
  const soffitShortMat = new THREE.MeshStandardMaterial({
    map: createCeilingSoffitTexture(7, 1),
    emissive: 0xfff8eb,
    emissiveIntensity: 0.28,
    roughness: 0.6,
  });

  const soffitSpecs = [
    { x: 0, z: -15.75, w: 36, d: 4.5, mat: soffitLongMat },
    { x: 0, z: 15.75, w: 36, d: 4.5, mat: soffitLongMat },
    { x: -15.75, z: 0, w: 4.5, d: 27, mat: soffitShortMat },
    { x: 15.75, z: 0, w: 4.5, d: 27, mat: soffitShortMat },
  ];
  for (const s of soffitSpecs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.d), s.mat);
    m.position.set(s.x, 9.2, s.z);
    m.rotation.x = Math.PI / 2;
    group.add(m);
  }

  // 4 Sleek metallic skylight ceiling truss beams spanning across the atrium
  for (const bz of [-9.5, -3.2, 3.2, 9.5]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(27.4, 0.34, 0.36), chromeMat);
    beam.position.set(0, 9.22, bz);
    group.add(beam);
  }

  // Longitudinal central skylight spine beam
  const spineBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 27.4), darkMetalMat);
  spineBeam.position.set(0, 9.2, 0);
  group.add(spineBeam);

  // ---- 11. 10 SAFE SPAWN POINTS (6 ground floor, 4 mezzanine — verified clear of all colliders) ----
  const spawns = [
    // Ground floor (y = 0)
    { x: -15.5, y: 0, z: -15.5, yaw: -Math.PI * 0.75 },
    { x: 15.5, y: 0, z: -15.5, yaw: Math.PI * 0.75 },
    { x: -15.5, y: 0, z: 15.5, yaw: -Math.PI * 0.25 },
    { x: 15.5, y: 0, z: 15.5, yaw: Math.PI * 0.25 },
    { x: -8.5, y: 0, z: 0, yaw: -Math.PI * 0.5 },
    { x: 8.5, y: 0, z: 0, yaw: Math.PI * 0.5 },
    // Mezzanine (y = 4.0)
    { x: 6.5, y: 4.0, z: -15.8, yaw: Math.PI },
    { x: -6.5, y: 4.0, z: 15.8, yaw: 0 },
    { x: -15.8, y: 4.0, z: 6.5, yaw: -Math.PI * 0.5 },
    { x: 15.8, y: 4.0, z: -6.5, yaw: Math.PI * 0.5 },
  ];

  scene.add(group);

  return {
    group,
    colliders,
    ramps,
    floors,
    spawns,
    shootables,
  };
}

// ============================================================================
// 2. BUILD INDOOR MALL TACTICAL AIM & RECOIL TRAINING ROOM
// ============================================================================

export function buildTrainingMap(scene) {
  const group = new THREE.Group();
  const colliders = [];
  const shootables = [];

  scene.background = new THREE.Color(0x1e293b);
  scene.fog = new THREE.Fog(0x1e293b, 38, 72);

  // ---- LIGHTING (Crisp, bright indoor range — high visibility on targets & decals) ----
  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.3);
  hemi.position.set(0, 6.5, 0);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(6, 12, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  group.add(keyLight);

  const rangeGlowFront = new THREE.PointLight(0xe0f2fe, 1.1, 26, 1.2);
  rangeGlowFront.position.set(0, 5.4, -7.5);
  group.add(rangeGlowFront);

  const rangeGlowBack = new THREE.PointLight(0xf8fafc, 0.9, 24, 1.2);
  rangeGlowBack.position.set(0, 5.4, 6.5);
  group.add(rangeGlowBack);

  // ---- 1. FLOOR & CEILING (26m wide x 28m deep, y = 0 .. 6.5) ----
  const floorMat = new THREE.MeshStandardMaterial({
    map: createTrainingFloorTexture(),
    roughness: 0.34,
    metalness: 0.14,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 28), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  shootables.push(floor);

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.72,
    metalness: 0.15,
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(26, 28), ceilingMat);
  ceiling.position.set(0, 6.5, 0);
  ceiling.rotation.x = Math.PI / 2;
  group.add(ceiling);

  // 4 Bright overhead LED ceiling light bars
  const ledBarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });
  for (const lz of [-9.0, -3.0, 3.0, 9.0]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 0.55), ledBarMat);
    bar.position.set(0, 6.42, lz);
    group.add(bar);
  }

  // ---- 2. PERIMETER WALLS & COLLIDERS (x in [-13, 13], z in [-14, 14]) ----
  const wallLongMat = new THREE.MeshStandardMaterial({
    map: createRangeWallTexture(5),
    roughness: 0.52,
    metalness: 0.12,
  });
  const wallWideMat = new THREE.MeshStandardMaterial({
    map: createRangeWallTexture(4),
    roughness: 0.52,
    metalness: 0.12,
  });

  // Front wall (z = -14)
  addBox(group, shootables, colliders, {
    x: 0, y: 3.25, z: -14.25, w: 27, h: 6.5, d: 0.5,
    material: wallWideMat,
  });
  // Back wall (z = +14)
  addBox(group, shootables, colliders, {
    x: 0, y: 3.25, z: 14.25, w: 27, h: 6.5, d: 0.5,
    material: wallWideMat,
  });
  // West wall (x = -13)
  addBox(group, shootables, colliders, {
    x: -13.25, y: 3.25, z: 0, w: 0.5, h: 6.5, d: 28,
    material: wallLongMat,
  });
  // East wall (x = +13)
  addBox(group, shootables, colliders, {
    x: 13.25, y: 3.25, z: 0, w: 0.5, h: 6.5, d: 28,
    material: wallLongMat,
  });

  // ---- 3. MALL-BRANDED RANGE BANNERS ----
  const mainBannerTex = createBannerTexture(
    'MALL STRIKE // AIM & RECOIL LAB',
    'LIVE SPRAY CONTROL  ·  1-TAP HEADSHOT DRILLS  ·  MOVING TARGET GALLERY',
    '#0f172a',
    '#38bdf8',
    1024,
    192
  );
  const mainBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2.2),
    new THREE.MeshStandardMaterial({
      map: mainBannerTex,
      emissive: 0xffffff,
      emissiveMap: mainBannerTex,
      emissiveIntensity: 0.32,
      roughness: 0.35,
    })
  );
  mainBanner.position.set(0, 5.25, -13.92);
  group.add(mainBanner);

  const sideBannerLeftTex = createBannerTexture(
    'AR-15 SPRAY CONTROL',
    'PULL DOWN & COUNTER-CORRECT',
    '#0f172a',
    '#f59e0b',
    768,
    192
  );
  const sideBannerLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.6),
    new THREE.MeshStandardMaterial({
      map: sideBannerLeftTex,
      emissive: 0xffffff,
      emissiveMap: sideBannerLeftTex,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    })
  );
  sideBannerLeft.position.set(-12.92, 4.4, -4.0);
  sideBannerLeft.rotation.y = Math.PI / 2;
  group.add(sideBannerLeft);

  const sideBannerRightTex = createBannerTexture(
    'HEADSHOT GALLERY',
    'STATIC 10M–18M  ·  STRAFING BOTS',
    '#0f172a',
    '#38bdf8',
    768,
    192
  );
  const sideBannerRight = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.6),
    new THREE.MeshStandardMaterial({
      map: sideBannerRightTex,
      emissive: 0xffffff,
      emissiveMap: sideBannerRightTex,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    })
  );
  sideBannerRight.position.set(12.92, 4.4, -4.0);
  sideBannerRight.rotation.y = -Math.PI / 2;
  group.add(sideBannerRight);

  // ---- 4. LIVE RECOIL SPRAY WALL (left-front: x = -6.5, y = 2.4, z = -11.5, 6m x 4.2m) ----
  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.55,
  });

  // Steel mounting frame behind the target board
  addBox(group, shootables, colliders, {
    x: -6.5, y: 2.25, z: -11.72, w: 6.35, h: 4.5, d: 0.24,
    material: darkFrameMat,
    castShadow: true,
  });

  const recoilWallMat = new THREE.MeshStandardMaterial({
    map: createRecoilWallTexture(),
    roughness: 0.55,
    metalness: 0.05,
  });
  const recoilWallMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 4.2, 0.16),
    recoilWallMat
  );
  recoilWallMesh.position.set(-6.5, 2.4, -11.5);
  recoilWallMesh.userData.isRecoilWall = true;
  recoilWallMesh.receiveShadow = true;
  group.add(recoilWallMesh);
  shootables.push(recoilWallMesh);
  addCollider(colliders, -9.5, -3.5, 0.3, 4.5, -11.6, -11.4);

  // ---- 5. SHOOTABLE RED "CLEAR WALL" RESET BUTTON (x = -2.6, y = 1.6, z = -11.4) ----
  // Mounting console housing
  addBox(group, shootables, colliders, {
    x: -2.6, y: 1.45, z: -11.62, w: 1.25, h: 2.9, d: 0.22,
    material: darkFrameMat,
    castShadow: true,
  });

  const clearBtnTex = createBannerTexture('CLEAR', 'WALL', '#b91c1c', '#fca5a5', 256, 256);
  const resetBtnMat = new THREE.MeshStandardMaterial({
    map: clearBtnTex,
    color: 0xff4d4d,
    emissive: 0xdc2626,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.2,
  });
  const resetButtonMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.72, 0.22),
    resetBtnMat
  );
  resetButtonMesh.position.set(-2.6, 1.6, -11.4);
  resetButtonMesh.userData.isResetBtn = true;
  group.add(resetButtonMesh);
  shootables.push(resetButtonMesh);

  // "SHOOT TO CLEAR" bright sign panel right above the red reset button
  const clearSignTex = createBannerTexture('SHOOT TO CLEAR', 'RESET DECALS', '#1e293b', '#ef4444', 512, 192);
  const clearSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.56),
    new THREE.MeshStandardMaterial({
      map: clearSignTex,
      emissive: 0xffffff,
      emissiveMap: clearSignTex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );
  clearSign.position.set(-2.6, 2.38, -11.48);
  group.add(clearSign);

  // ---- 6. TARGET GALLERY BAY DIVIDERS & TRACK RAILS (x = -1..+10, z = -4..-11) ----
  const dividerMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.35,
  });

  // Low range bay divider separating Recoil Wall bay from Target Gallery bay
  addBox(group, shootables, colliders, {
    x: -1.4, y: 0.55, z: -7.6, w: 0.22, h: 1.1, d: 7.4,
    material: dividerMat,
    castShadow: true,
  });

  // Sleek side ballistic partition along the outer right lane edge
  addBox(group, shootables, colliders, {
    x: 11.2, y: 0.55, z: -7.6, w: 0.22, h: 1.1, d: 7.4,
    material: dividerMat,
    castShadow: true,
  });

  // Low side firing-bench wings near the player's sides (leaves center 13m wide open!)
  addBox(group, shootables, colliders, {
    x: -9.8, y: 0.52, z: 6.4, w: 5.6, h: 1.04, d: 0.8,
    material: dividerMat,
    castShadow: true,
  });
  addBox(group, shootables, colliders, {
    x: 9.8, y: 0.52, z: 6.4, w: 5.6, h: 1.04, d: 0.8,
    material: dividerMat,
    castShadow: true,
  });

  // 5 Target Zones: 3 static (10m / 14m / 18m progression) + 2 strafing horizontally (12m / 16m)
  const targetZones = [
    { x: 1.5, y: 0, z: -4.0, strafeRange: 0, speed: 0 },
    { x: 6.2, y: 0, z: -5.8, strafeRange: 2.6, speed: 2.2 },
    { x: 3.5, y: 0, z: -7.5, strafeRange: 0, speed: 0 },
    { x: 5.5, y: 0, z: -9.2, strafeRange: 3.4, speed: 2.8 },
    { x: 8.8, y: 0, z: -10.8, strafeRange: 0, speed: 0 },
  ];

  // Visual floor target pads (static) & metallic strafing rails (moving targets)
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.6,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.4,
  });

  for (const tz of targetZones) {
    if (tz.strafeRange > 0) {
      const track = new THREE.Mesh(
        new THREE.BoxGeometry(tz.strafeRange * 2 + 0.9, 0.05, 0.24),
        railMat
      );
      track.position.set(tz.x, 0.025, tz.z);
      group.add(track);
    } else {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 1.1), padMat);
      pad.position.set(tz.x, 0.025, tz.z);
      group.add(pad);
    }
  }

  scene.add(group);

  return {
    group,
    colliders,
    ramps: [],
    floors: [],
    spawns: [{ x: 0, y: 0, z: 9.5, yaw: 0 }],
    shootables,
    recoilWallMesh,
    resetButtonMesh,
    targetZones,
  };
}
