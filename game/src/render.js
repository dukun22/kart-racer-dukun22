// Volcano Kart Cup — pseudo-3D renderer: gradient sky with parallax volcano,
// segmented road with rumble strips and fog, projected roadside sprites,
// rival karts, item boxes, gantry, HUD, title and results overlays.

import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, project, fogAmount, makeRng } from './road.js';
import { drawKart, KART_DEFS, drawStar } from './karts.js';
import { drawItemBox, drawBanana, drawShell, drawItemIcon, ITEMS } from './items.js';

export const PALETTES = {
  morning: {
    sky: ['#5db9f2', '#a8dcf7', '#e8f6ff', '#fff3d6'], sun: '#fff7cc', sunY: 0.30,
    volcano: '#5d7d99', volcanoDark: '#44617c', hills: '#7ab87e', hillsFar: '#a5d3a8',
    ground: ['#5cb56b', '#4ea35e'], road: ['#5a5a66', '#545460'], rumble: ['#e63b2e', '#f4f4f4'],
    lane: '#f8f8f8', fog: '#dff0f8', cloud: 'rgba(255,255,255,0.92)', stars: 0,
  },
  sunset: {
    sky: ['#2e2a72', '#8a2f6e', '#e85e4a', '#ffb02a'], sun: '#ffd23e', sunY: 0.52,
    volcano: '#4a3054', volcanoDark: '#35223e', hills: '#4a5a3a', hillsFar: '#6e5a44',
    ground: ['#47784a', '#3d6b40'], road: ['#4c4c58', '#464652'], rumble: ['#e63b2e', '#f4f4f4'],
    lane: '#ffe8b0', fog: '#e88a5a', cloud: 'rgba(255,180,160,0.85)', stars: 0,
  },
  dusk: {
    sky: ['#1c1445', '#4a2470', '#93357e', '#e85e8a'], sun: '#ff9ab0', sunY: 0.58,
    volcano: '#33204d', volcanoDark: '#241538', hills: '#2e4a3e', hillsFar: '#4a3560',
    ground: ['#32604a', '#2a5340'], road: ['#444452', '#3e3e4a'], rumble: ['#c22e6e', '#e8e0f0'],
    lane: '#f0d8ff', fog: '#7a3a72', cloud: 'rgba(200,150,220,0.7)', stars: 40,
  },
  night: {
    sky: ['#06122b', '#0d2a4d', '#14506e', '#1e8a8a'], sun: '#e8f4ff', sunY: 0.24,
    volcano: '#1c2f47', volcanoDark: '#122036', hills: '#173d33', hillsFar: '#1f4a52',
    ground: ['#1f5240', '#1a4636'], road: ['#3a3f4d', '#343947'], rumble: ['#e63b2e', '#d8e4ee'],
    lane: '#bfe8ff', fog: '#14506e', cloud: 'rgba(160,200,230,0.5)', stars: 130,
  },
};

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- background ----------

function drawSky(ctx, W, H, pal, skyOffset, phase, paletteName) {
  const horizon = H * 0.52;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  pal.sky.forEach((c, i) => grad.addColorStop(i / (pal.sky.length - 1), c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars (dusk/night).
  if (pal.stars > 0) {
    const rng = makeRng(777);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < pal.stars; i++) {
      const sx = rng() * W, sy = rng() * horizon * 0.75;
      const tw = 0.5 + 0.5 * Math.sin(phase * 2 + i * 1.7);
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon with glow, drifting slowly with the sky parallax.
  const sunX = W * 0.72 - (skyOffset * 0.06 % (W * 0.3));
  const sunY = H * pal.sunY;
  const sunR = paletteName === 'night' ? 26 : 44;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 4.2);
  glow.addColorStop(0, paletteName === 'night' ? 'rgba(190,225,255,0.5)' : 'rgba(255,210,90,0.75)');
  glow.addColorStop(1, 'rgba(255,210,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  if (paletteName === 'night') {
    ctx.fillStyle = 'rgba(160,190,220,0.55)';
    for (const [cx, cy, cr] of [[-8, -6, 6], [10, 8, 4.5], [4, -14, 3.5]]) {
      ctx.beginPath(); ctx.arc(sunX + cx, sunY + cy, cr, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Clouds (two parallax layers).
  ctx.fillStyle = pal.cloud;
  const cloudLayer = (parallax, yBase, scale, seed) => {
    const rng = makeRng(seed);
    for (let i = 0; i < 7; i++) {
      const span = W * 1.5;
      let cx = (rng() * span - (skyOffset * parallax) % span + span) % span - W * 0.25;
      const cy = yBase + rng() * H * 0.14;
      const s = scale * (0.7 + rng() * 0.7);
      for (const [ox, oy, orr] of [[0, 0, 30], [-34, 6, 22], [34, 6, 24], [-14, -10, 20], [16, -8, 18]]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox * s, cy + oy * s, orr * s * 1.5, orr * s * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  cloudLayer(0.05, H * 0.07, 0.85, 4242);
  cloudLayer(0.12, H * 0.20, 0.95, 9191);

  // Far hills silhouette.
  ctx.fillStyle = pal.hillsFar;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 32) {
    const y = horizon - 26 - Math.sin((x - skyOffset * 0.22) * 0.006) * 30 - Math.sin((x - skyOffset * 0.22) * 0.017) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, horizon);
  ctx.closePath();
  ctx.fill();

  // The volcano: big cone left of centre, lava crater, smoke plume.
  const vx = W * 0.30 - ((skyOffset * 0.3) % (W * 0.9));
  const vBase = horizon + 6;
  const vH = H * 0.46;
  const vW = W * 0.46;
  const vGrad = ctx.createLinearGradient(vx - vW / 2, 0, vx + vW / 2, 0);
  vGrad.addColorStop(0, pal.volcanoDark);
  vGrad.addColorStop(0.55, pal.volcano);
  vGrad.addColorStop(1, pal.volcanoDark);
  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.moveTo(vx - vW / 2, vBase);
  ctx.quadraticCurveTo(vx - vW * 0.16, vBase - vH * 0.82, vx - vW * 0.075, vBase - vH);
  ctx.lineTo(vx + vW * 0.075, vBase - vH);
  ctx.quadraticCurveTo(vx + vW * 0.16, vBase - vH * 0.82, vx + vW / 2, vBase);
  ctx.closePath();
  ctx.fill();
  // Lava streaks down the cone.
  ctx.strokeStyle = 'rgba(255,110,30,0.9)';
  ctx.lineCap = 'round';
  for (const [off, len, wid] of [[-0.03, 0.55, 5], [0.015, 0.75, 6.5], [0.055, 0.42, 4]]) {
    ctx.lineWidth = wid;
    ctx.beginPath();
    ctx.moveTo(vx + vW * off, vBase - vH + 4);
    ctx.quadraticCurveTo(vx + vW * (off * 2.2), vBase - vH * (1 - len * 0.55), vx + vW * off * 3.4, vBase - vH * (1 - len));
    ctx.stroke();
  }
  // Crater glow + smoke.
  const craterGlow = ctx.createRadialGradient(vx, vBase - vH, 2, vx, vBase - vH, 70);
  craterGlow.addColorStop(0, 'rgba(255,150,40,0.95)');
  craterGlow.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = craterGlow;
  ctx.beginPath(); ctx.ellipse(vx, vBase - vH, 70, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = paletteName === 'morning' ? 'rgba(240,244,248,0.85)' : 'rgba(90,70,100,0.75)';
  for (let i = 0; i < 6; i++) {
    const t = ((phase * 0.14 + i / 6) % 1);
    const px = vx + t * 90 + Math.sin(phase + i * 2) * 8;
    const py = vBase - vH - 14 - t * H * 0.30;
    const pr = 13 + t * 42;
    ctx.globalAlpha = 0.85 - t * 0.6;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Near hills.
  ctx.fillStyle = pal.hills;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 4);
  for (let x = 0; x <= W; x += 32) {
    const y = horizon + 2 - Math.sin((x - skyOffset * 0.45) * 0.009 + 2) * 17 - Math.sin((x - skyOffset * 0.45) * 0.023) * 7;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, horizon + 4);
  ctx.closePath();
  ctx.fill();
}

// ---------- roadside sprites ----------

function drawPalm(ctx, x, y, h, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(h * 0.06, -h * 0.55, h * 0.20, -h * 0.92);
  ctx.stroke();
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = Math.max(1, h * 0.02);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const px = h * 0.20 * t * t + h * 0.02 * t;
    const py = -h * 0.92 * t;
    ctx.beginPath(); ctx.moveTo(px - h * 0.025, py); ctx.lineTo(px + h * 0.025, py - h * 0.015); ctx.stroke();
  }
  // Coconuts.
  ctx.fillStyle = '#8a6238';
  for (const [cx, cy] of [[0.16, -0.90], [0.24, -0.88], [0.20, -0.85]]) {
    ctx.beginPath(); ctx.arc(h * cx, h * cy, h * 0.035, 0, Math.PI * 2); ctx.fill();
  }
  // Fronds.
  const topX = h * 0.20, topY = -h * 0.94;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.95;
    const len = h * (0.42 + (i % 2) * 0.08);
    const ex = topX + Math.cos(a) * len;
    const ey = topY + Math.sin(a) * len * 0.55 + len * 0.34;
    ctx.strokeStyle = i % 2 ? '#2e8a4a' : '#37a558';
    ctx.lineWidth = Math.max(2, h * 0.035);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * len * 0.6, topY + Math.sin(a) * len * 0.5 - h * 0.05, ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, h, lava) {
  ctx.save();
  ctx.translate(x, y);
  const w = h * 1.25;
  ctx.fillStyle = 'rgba(20,10,30,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.55, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(0, -h, 0, 0);
  grad.addColorStop(0, lava ? '#4a3a44' : '#8a94a2');
  grad.addColorStop(1, lava ? '#2b2129' : '#5d6774');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(15,10,25,0.5)';
  ctx.lineWidth = Math.max(1, h * 0.02);
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(-w * 0.34, -h * 0.62);
  ctx.lineTo(-w * 0.08, -h);
  ctx.lineTo(w * 0.24, -h * 0.78);
  ctx.lineTo(w * 0.5, -h * 0.3);
  ctx.lineTo(w * 0.44, 0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.08, -h); ctx.lineTo(w * 0.24, -h * 0.78); ctx.lineTo(w * 0.05, -h * 0.4); ctx.lineTo(-w * 0.2, -h * 0.55);
  ctx.closePath(); ctx.fill();
  if (lava) {
    ctx.strokeStyle = '#ff7a1e';
    ctx.lineWidth = Math.max(1.5, h * 0.035);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, -h * 0.92);
    ctx.lineTo(w * 0.06, -h * 0.55);
    ctx.lineTo(-w * 0.04, -h * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.06, -h * 0.55);
    ctx.lineTo(w * 0.26, -h * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBush(ctx, x, y, h) {
  ctx.save();
  ctx.translate(x, y);
  for (const [ox, oy, r, c] of [[-0.3, -0.32, 0.34, '#2e7a42'], [0.05, -0.5, 0.42, '#37a558'], [0.38, -0.3, 0.32, '#2e8a4a'], [0, -0.24, 0.36, '#45b96a']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(h * ox, h * oy, h * r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff5e8a';
  const rng = makeRng(31);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc((rng() - 0.5) * h * 0.9, -h * (0.25 + rng() * 0.5), Math.max(1.5, h * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSign(ctx, x, y, h, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#6a6a76';
  ctx.fillRect(-h * 0.03, -h * 0.95, h * 0.06, h * 0.95);
  ctx.fillStyle = '#e63b2e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, h * 0.03);
  ctx.beginPath();
  const bw = h * 0.85, bh = h * 0.34;
  ctx.moveTo(-bw / 2, -h * 0.98);
  ctx.lineTo(bw / 2 - bh * 0.4, -h * 0.98);
  ctx.lineTo(bw / 2 + (flip > 0 ? bh * 0.35 : -bh * 0.1), -h * 0.98 + bh / 2);
  ctx.lineTo(bw / 2 - bh * 0.4, -h * 0.98 + bh);
  ctx.lineTo(-bw / 2, -h * 0.98 + bh);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(h * 0.2)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KART', 0, -h * 0.98 + bh / 2);
  ctx.restore();
}

function drawTotem(ctx, x, y, h) {
  ctx.save();
  ctx.translate(x, y);
  const cols = ['#e63b2e', '#ffb02a', '#37c24d', '#1e9be0'];
  const w = h * 0.34;
  for (let i = 0; i < 4; i++) {
    const by = -h * (i + 1) * 0.24;
    ctx.fillStyle = cols[i];
    rr(ctx, -w / 2, by, w, h * 0.24, h * 0.03);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,10,25,0.55)';
    ctx.lineWidth = Math.max(1, h * 0.015);
    ctx.stroke();
    // Eyes + grin.
    ctx.fillStyle = '#ffffff';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * w * 0.2, by + h * 0.09, h * 0.038, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1c26';
      ctx.beginPath(); ctx.arc(s * w * 0.2, by + h * 0.09, h * 0.018, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
    }
    ctx.strokeStyle = '#1c1c26';
    ctx.lineWidth = Math.max(1, h * 0.02);
    ctx.beginPath();
    ctx.arc(0, by + h * 0.13, w * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // Feather crest.
  ctx.fillStyle = '#ff5e8a';
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(i * w * 0.16, -h * 0.96);
    ctx.rotate(i * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.09, h * 0.035, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBanner(ctx, x, y, h, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#4a4a56';
  ctx.fillRect(-h * 0.025, -h, h * 0.05, h);
  const cols = ['#e63b2e', '#ffd23e', '#1e9be0', '#37c24d'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = cols[i];
    const fy = -h + i * h * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.quadraticCurveTo(flip * h * 0.34, fy + h * 0.05, flip * h * 0.52, fy + h * 0.12);
    ctx.quadraticCurveTo(flip * h * 0.3, fy + h * 0.15, 0, fy + h * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLavaPool(ctx, x, y, w, phase) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, w * 0.05, 0, 0, w * 0.62);
  glow.addColorStop(0, 'rgba(255,150,40,0.85)');
  glow.addColorStop(0.55, 'rgba(240,90,20,0.55)');
  glow.addColorStop(1, 'rgba(200,50,10,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.62, w * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(0, 0, 1, 0, 0, w * 0.42);
  core.addColorStop(0, '#ffe08a');
  core.addColorStop(0.5, '#ff8a1e');
  core.addColorStop(1, '#d63c0e');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.42, w * 0.115, 0, 0, Math.PI * 2); ctx.fill();
  // Bubbles.
  ctx.fillStyle = 'rgba(255,240,180,0.9)';
  const rng = makeRng(97);
  for (let i = 0; i < 5; i++) {
    const bx = (rng() - 0.5) * w * 0.6;
    const by = (rng() - 0.5) * w * 0.1;
    const br = w * (0.02 + 0.018 * Math.abs(Math.sin(phase * 2.4 + i * 1.9)));
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawStand(ctx, x, y, w, seed) {
  const h = w * 0.42;
  ctx.save();
  ctx.translate(x, y);
  // Base + tiered seating.
  ctx.fillStyle = '#3c4454';
  ctx.fillRect(-w / 2, -h * 0.16, w, h * 0.16);
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const ty = -h * (0.16 + t * 0.15);
    const inset = t * w * 0.035;
    ctx.fillStyle = t % 2 ? '#5a6a82' : '#66788f';
    ctx.fillRect(-w / 2 + inset, ty - h * 0.15, w - inset * 2, h * 0.15);
    // Crowd dots.
    const rng = makeRng(seed * 131 + t * 17);
    const cols = ['#ffd23e', '#ff5e8a', '#3ec8e8', '#ffffff', '#ff8a2a', '#37c24d', '#e63b2e'];
    const dots = Math.max(6, Math.floor(w / 14));
    for (let i = 0; i < dots; i++) {
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      const dx = -w / 2 + inset + rng() * (w - inset * 2);
      const dy = ty - h * 0.04 - rng() * h * 0.09;
      ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.4, w * 0.011), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Roof on posts.
  ctx.fillStyle = '#8a2f3a';
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, -h * 0.86);
  ctx.lineTo(0, -h * 1.02);
  ctx.lineTo(w * 0.56, -h * 0.86);
  ctx.lineTo(w * 0.5, -h * 0.78);
  ctx.lineTo(-w * 0.5, -h * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e63b2e';
  ctx.fillRect(-w * 0.5, -h * 0.80, w, h * 0.045);
  ctx.fillStyle = '#2c3442';
  for (const s of [-0.46, 0.46]) ctx.fillRect(w * s - w * 0.012, -h * 0.78, w * 0.024, h * 0.2);
  ctx.restore();
}

function drawGantry(ctx, cx, roadHalfW, groundY, scaleH, phase) {
  const postH = scaleH;
  const leftX = cx - roadHalfW * 1.18;
  const rightX = cx + roadHalfW * 1.18;
  const topY = groundY - postH;
  ctx.save();
  // Posts with checkered wrap.
  for (const px of [leftX, rightX]) {
    const pw = Math.max(4, roadHalfW * 0.07);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#1c1c26' : '#f4f4f4';
      ctx.fillRect(px - pw / 2, groundY - (postH / 8) * (i + 1), pw, postH / 8);
    }
    ctx.strokeStyle = 'rgba(15,10,25,0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px - pw / 2, topY, pw, postH);
  }
  // Banner beam.
  const beamH = postH * 0.24;
  const grad = ctx.createLinearGradient(0, topY - beamH, 0, topY);
  grad.addColorStop(0, '#ff7a2a');
  grad.addColorStop(1, '#d63c0e');
  ctx.fillStyle = grad;
  rr(ctx, leftX - roadHalfW * 0.06, topY - beamH, (rightX - leftX) + roadHalfW * 0.12, beamH, beamH * 0.18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,20,0,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Checkered trim.
  const trimY = topY - beamH * 0.16;
  const sq = beamH * 0.16;
  for (let x = leftX - roadHalfW * 0.06, i = 0; x < rightX + roadHalfW * 0.06; x += sq, i++) {
    ctx.fillStyle = i % 2 ? '#1c1c26' : '#f4f4f4';
    ctx.fillRect(x, trimY, sq, sq);
  }
  if (beamH > 26) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(90,20,0,0.9)';
    ctx.lineWidth = Math.max(2, beamH * 0.07);
    ctx.font = `900 ${Math.round(beamH * 0.52)}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = 'VOLCANO KART CUP';
    ctx.strokeText(label, cx, topY - beamH * 0.58);
    ctx.fillText(label, cx, topY - beamH * 0.58);
  }
  // Start lights hanging under the beam.
  const lightR = Math.max(3, beamH * 0.13);
  for (let i = 0; i < 3; i++) {
    const lx = cx + (i - 1) * lightR * 3;
    ctx.fillStyle = '#1c1c26';
    ctx.beginPath(); ctx.arc(lx, topY + lightR * 1.3, lightR * 1.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ['#e63b2e', '#ffb02a', '#37c24d'][i];
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(phase * 3 + i * 2);
    ctx.beginPath(); ctx.arc(lx, topY + lightR * 1.3, lightR, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------- main scene ----------

const SPRITE_WORLD = {
  palm: 2500, rock: 950, lavaRock: 1100, bush: 800, sign: 1050,
  totem: 1500, banner: 1700, lavaPool: 2600, stand: 4600,
};

export function drawScene(ctx, state, W, H) {
  const pal = PALETTES[state.palette];
  const segments = state.segments;
  const position = state.position;
  const playerX = state.playerX;
  const phase = state.time;

  drawSky(ctx, W, H, pal, state.skyOffset, phase, state.palette);

  const baseSegment = segments[Math.floor(position / SEG_LEN) % segments.length];
  const basePercent = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = segments[Math.floor((position + CAM_H * CAM_DEPTH) / SEG_LEN) % segments.length];
  const playerPercent = ((position + CAM_H * CAM_DEPTH) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxy = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = fogAmount(n / DRAW_DIST);
    segment.clip = maxy;
    const camZ = position - (segment.looped ? state.trackLength : 0);
    project(segment.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(segment.p2, playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAM_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
    drawn.push(segment);
    renderSegment(ctx, W, pal, segment);
    maxy = segment.p1.screen.y;
  }

  // Sprites, boxes, bananas, shells and rival karts, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const segment = drawn[n];
    const scale = segment.p1.screen.scale;
    const clipY = segment.clip;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, clipY);
    ctx.clip();

    for (const sprite of segment.sprites) {
      if (sprite.type === 'gantry') {
        drawGantry(ctx, segment.p1.screen.x, segment.p1.screen.w, segment.p1.screen.y,
          segment.p1.screen.w * 0.62, phase);
        continue;
      }
      const destX = segment.p1.screen.x + (scale * sprite.offset * ROAD_W * W) / 2;
      const destY = segment.p1.screen.y;
      const size = (SPRITE_WORLD[sprite.type] * scale * W) / 2;
      if (size < 3 || destX < -size * 2 || destX > W + size * 2) continue;
      const flip = sprite.offset < 0 ? -1 : 1;
      if (sprite.type === 'palm') drawPalm(ctx, destX, destY, size, flip);
      else if (sprite.type === 'rock') drawRock(ctx, destX, destY, size, false);
      else if (sprite.type === 'lavaRock') drawRock(ctx, destX, destY, size, true);
      else if (sprite.type === 'bush') drawBush(ctx, destX, destY, size);
      else if (sprite.type === 'sign') drawSign(ctx, destX, destY, size, flip);
      else if (sprite.type === 'totem') drawTotem(ctx, destX, destY, size);
      else if (sprite.type === 'banner') drawBanner(ctx, destX, destY, size, flip);
      else if (sprite.type === 'lavaPool') drawLavaPool(ctx, destX, destY, size, phase);
      else if (sprite.type === 'stand') drawStand(ctx, destX, destY, size, segment.index);
    }

    for (const box of segment.boxes) {
      if (box.taken > 0) continue;
      const destX = segment.p1.screen.x + (scale * box.offset * ROAD_W * W) / 2;
      const size = (430 * scale * W) / 2;
      if (size < 4) continue;
      drawItemBox(ctx, destX, segment.p1.screen.y - size * 0.75, size, phase + segment.index);
    }

    for (const banana of state.bananas) {
      if (banana.segmentIndex !== segment.index) continue;
      const destX = segment.p1.screen.x + (scale * banana.offset * ROAD_W * W) / 2;
      const size = (400 * scale * W) / 2;
      if (size >= 4) drawBanana(ctx, destX, segment.p1.screen.y - size * 0.1, size);
    }
    for (const shell of state.shells) {
      if (shell.segmentIndex !== segment.index) continue;
      const destX = segment.p1.screen.x + (scale * shell.offset * ROAD_W * W) / 2;
      const size = (420 * scale * W) / 2;
      if (size >= 4) drawShell(ctx, destX, segment.p1.screen.y - size * 0.35, size, phase);
    }

    // Rival karts standing on this segment.
    for (const kart of state.rivals) {
      if (kart.segmentIndex !== segment.index) continue;
      const pct = kart.percent;
      const kx = segment.p1.screen.x + (segment.p2.screen.x - segment.p1.screen.x) * pct
        + (scale * kart.offset * ROAD_W * W) / 2;
      const ky = segment.p1.screen.y + (segment.p2.screen.y - segment.p1.screen.y) * pct;
      const kw = (620 * scale * W) / 2;
      if (kw < 6) continue;
      drawKart(ctx, kx, ky, kw, KART_DEFS[kart.defIndex], {
        lean: kart.lean || 0,
        boost: kart.boost > 0 ? 1 : 0,
        spin: kart.spinTimer > 0 ? Math.sin(phase * 14) * 0.5 : 0,
        spinStars: kart.spinTimer > 0,
        shield: kart.shield > 0,
        smoke: kart.spinTimer > 0 ? 1 : 0,
        flamePhase: phase + kart.defIndex,
      });
      if (kw > 54) {
        ctx.fillStyle = 'rgba(15,10,30,0.62)';
        const label = KART_DEFS[kart.defIndex].name;
        ctx.font = `800 ${Math.max(12, Math.round(kw * 0.13))}px Arial, sans-serif`;
        const tw = ctx.measureText(label).width + 14;
        rr(ctx, kx - tw / 2, ky - kw * 0.92, tw, Math.max(17, kw * 0.19), 7);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, kx, ky - kw * 0.92 + Math.max(17, kw * 0.19) / 2);
      }
    }
    ctx.restore();

    // Fog wash.
    if (segment.fog > 0.02) {
      ctx.globalAlpha = segment.fog * 0.85;
      ctx.fillStyle = pal.fog;
      ctx.fillRect(0, segment.p2.screen.y, W, segment.p1.screen.y - segment.p2.screen.y);
      ctx.globalAlpha = 1;
    }
  }

  // Player kart, large in the foreground.
  if (state.showPlayer) {
    const bounce = Math.sin(phase * 26) * (state.speedRatio > 0.05 ? 2.2 : 0.6);
    const px = W / 2 + state.steerVisual * W * 0.035;
    const py = H - 24 + bounce;
    const pw = 330;
    if (state.palette === 'night') {
      const beam = ctx.createLinearGradient(0, py - 90, 0, H * 0.42);
      beam.addColorStop(0, 'rgba(255,240,180,0.30)');
      beam.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.32, py - 70);
      ctx.lineTo(px + pw * 0.32, py - 70);
      ctx.lineTo(px + pw * 0.95, H * 0.40);
      ctx.lineTo(px - pw * 0.95, H * 0.40);
      ctx.closePath();
      ctx.fill();
    }
    // Speed streaks at the screen edges under boost.
    if (state.boost > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const rng = makeRng(Math.floor(phase * 18));
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1;
        const sx = W / 2 + side * (W * 0.30 + rng() * W * 0.18);
        const sy = rng() * H;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + side * (26 + rng() * 40), sy + 8);
        ctx.stroke();
      }
    }
    drawKart(ctx, px, py, pw, KART_DEFS[0], {
      lean: state.steerVisual,
      boost: state.boost > 0 ? 1 : 0,
      spin: state.spinTimer > 0 ? Math.sin(phase * 14) * 0.45 : 0,
      spinStars: state.spinTimer > 0,
      shield: state.shield > 0,
      smoke: state.drifting ? 1 : 0,
      brake: state.braking,
      flamePhase: phase,
    });
  }
}

function renderSegment(ctx, W, pal, segment) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const c = segment.color;
  // Ground.
  ctx.fillStyle = pal.ground[c];
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // Ash shoulder inside the rumble strips.
  const r1 = p1.w * 1.16, r2 = p2.w * 1.16;
  polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y, c ? '#6e5a4a' : '#77624f');
  // Rumble strips.
  const rw1 = p1.w * 1.07, rw2 = p2.w * 1.07;
  polygon(ctx, p1.x - rw1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - rw2, p2.y, pal.rumble[c]);
  polygon(ctx, p1.x + rw1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + rw2, p2.y, pal.rumble[c]);
  // Asphalt.
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, pal.road[c]);
  // Start/finish checkered line.
  if (segment.index === 0 || segment.index === 1) {
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const t0 = i / cols, t1 = (i + 1) / cols;
      const x1a = p1.x - p1.w + p1.w * 2 * t0, x1b = p1.x - p1.w + p1.w * 2 * t1;
      const x2a = p2.x - p2.w + p2.w * 2 * t0, x2b = p2.x - p2.w + p2.w * 2 * t1;
      polygon(ctx, x1a, p1.y, x1b, p1.y, x2b, p2.y, x2a, p2.y, (i + segment.index) % 2 ? '#1c1c26' : '#f4f4f4');
    }
    return;
  }
  // Lane markers.
  if (c === 0) {
    const lw1 = Math.max(1, p1.w * 0.018), lw2 = Math.max(1, p2.w * 0.018);
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(ctx,
        p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
        p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, pal.lane);
    }
  }
}

// ---------- HUD & overlays ----------

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function panel(ctx, x, y, w, h, fill = 'rgba(16,12,34,0.66)') {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

let minimapCache = null;
function minimapPoints(segments) {
  if (minimapCache) return minimapCache;
  let heading = 0, px = 0, py = 0;
  const pts = [];
  for (const seg of segments) {
    heading += seg.curve * 0.0026;
    px += Math.sin(heading);
    py -= Math.cos(heading);
    pts.push([px, py]);
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [a, b] of pts) {
    minX = Math.min(minX, a); maxX = Math.max(maxX, a);
    minY = Math.min(minY, b); maxY = Math.max(maxY, b);
  }
  minimapCache = { pts, minX, maxX, minY, maxY };
  return minimapCache;
}

export function drawHUD(ctx, state, W, H) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Lap panel, top-left.
  panel(ctx, 18, 16, 196, 74);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 17px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 36, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px "Arial Black", Arial, sans-serif';
  ctx.fillText(`${Math.min(state.lap, 3)}`, 36, 70);
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('/ 3', 82, 72);
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText(formatTime(state.raceTime), 132, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText(state.bestLap ? `BEST ${formatTime(state.bestLap)}` : 'VOLCANO GP', 124, 66);

  // Position, top-right.
  panel(ctx, W - 214, 16, 196, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 17px Arial, sans-serif';
  ctx.fillText('POSITION', W - 36, 38);
  ctx.fillStyle = state.positionRank === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = '900 46px "Arial Black", Arial, sans-serif';
  ctx.fillText(ORDINALS[state.positionRank - 1], W - 86, 70);
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('/ 8', W - 36, 72);

  // Item slot, top-centre (hidden during the countdown).
  if (state.screen !== 'countdown') {
  const slotW = 150, slotH = 84, slotX = W / 2 - slotW / 2, slotY = 14;
  panel(ctx, slotX, slotY, slotW, slotH, state.item ? 'rgba(90,40,10,0.78)' : 'rgba(16,12,34,0.55)');
  if (state.item) {
    ctx.strokeStyle = ITEMS[state.item].color;
    ctx.lineWidth = 3;
    rr(ctx, slotX + 2, slotY + 2, slotW - 4, slotH - 4, 12);
    ctx.stroke();
    drawItemIcon(ctx, state.item, W / 2 - 34, slotY + slotH / 2 - 4, 52);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px Arial, sans-serif';
    ctx.fillText(ITEMS[state.item].name, W / 2 - 2, slotY + 30);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 14px Arial, sans-serif';
    ctx.fillText('SPACE ▸ USE', W / 2 - 2, slotY + 56);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '900 30px "Arial Black", Arial, sans-serif';
    ctx.fillText('?', W / 2, slotY + 32);
    ctx.font = '700 13.5px Arial, sans-serif';
    ctx.fillText('GRAB AN ITEM BOX', W / 2, slotY + 62);
  }

  }
  // Speedometer, bottom-right.
  const kmh = Math.round(state.speedRatio * 168);
  panel(ctx, W - 196, H - 92, 178, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Arial Black", Arial, sans-serif';
  ctx.fillText(String(kmh), W - 84, H - 52);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 16px Arial, sans-serif';
  ctx.fillText('km/h', W - 36, H - 44);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, W - 178, H - 30, 142, 9, 4);
  ctx.fill();
  const barGrad = ctx.createLinearGradient(W - 178, 0, W - 36, 0);
  barGrad.addColorStop(0, '#37c24d');
  barGrad.addColorStop(0.65, '#ffd23e');
  barGrad.addColorStop(1, '#e63b2e');
  ctx.fillStyle = barGrad;
  rr(ctx, W - 178, H - 30, 142 * Math.min(1, state.speedRatio), 9, 4);
  ctx.fill();

  // Minimap, bottom-left.
  const mm = minimapPoints(state.segments);
  const boxX = 18, boxY = H - 128, boxW = 150, boxH = 112;
  panel(ctx, boxX, boxY, boxW, boxH, 'rgba(16,12,34,0.58)');
  const toMap = (i) => {
    const [a, b] = mm.pts[((i % mm.pts.length) + mm.pts.length) % mm.pts.length];
    return [
      boxX + 14 + ((a - mm.minX) / (mm.maxX - mm.minX)) * (boxW - 28),
      boxY + 12 + ((b - mm.minY) / (mm.maxY - mm.minY)) * (boxH - 24),
    ];
  };
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  mm.pts.forEach((_, i) => {
    const [mx, my] = toMap(i);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  for (const kart of state.rivals) {
    const [mx, my] = toMap(kart.segmentIndex);
    ctx.fillStyle = KART_DEFS[kart.defIndex].body;
    ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
  }
  const [pmx, pmy] = toMap(Math.floor(state.position / SEG_LEN));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e63b2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(pmx, pmy, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Centre flash message (lap / final lap / item name).
  if (state.flash && state.flashTimer > 0) {
    ctx.globalAlpha = Math.min(1, state.flashTimer);
    ctx.textAlign = 'center';
    ctx.font = '900 54px "Arial Black", Arial, sans-serif';
    ctx.strokeStyle = 'rgba(60,10,40,0.9)';
    ctx.lineWidth = 9;
    ctx.strokeText(state.flash, W / 2, H * 0.30);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(state.flash, W / 2, H * 0.30);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawTitleBanner(ctx, W, y, scale = 1) {
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(scale, scale);
  // Ribbon.
  const grad = ctx.createLinearGradient(0, -46, 0, 46);
  grad.addColorStop(0, '#ff8a2a');
  grad.addColorStop(0.55, '#e63b2e');
  grad.addColorStop(1, '#a01818');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(70,10,0,0.9)';
  ctx.lineWidth = 3;
  rr(ctx, -330, -48, 660, 96, 20);
  ctx.fill(); ctx.stroke();
  // Checkered edges.
  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#1c1c26' : '#f4f4f4';
        ctx.fillRect(side * 330 - (side > 0 ? 44 : 0) + c * 22, -44 + r * 22, 22, 22);
      }
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 57px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = 'rgba(70,10,0,0.95)';
  ctx.lineWidth = 8;
  ctx.strokeText('VOLCANO KART CUP', 0, -8);
  const textGrad = ctx.createLinearGradient(0, -38, 0, 22);
  textGrad.addColorStop(0, '#fff7cc');
  textGrad.addColorStop(0.55, '#ffd23e');
  textGrad.addColorStop(1, '#ff9a1e');
  ctx.fillStyle = textGrad;
  ctx.fillText('VOLCANO KART CUP', 0, -8);
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('3 LAPS · 8 KARTS · ITEMS · ONE VOLCANO', 0, 30);
  ctx.restore();
}

export function drawCountdown(ctx, W, H, value) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = value > 0 ? String(value) : 'GO!';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.35, 62, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,12,34,0.66)';
  ctx.fill();
  ctx.strokeStyle = value > 0 ? '#ffd23e' : '#37c24d';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = '900 72px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = 'rgba(60,10,40,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeText(label, W / 2, H * 0.35 + 4);
  ctx.fillStyle = value > 0 ? '#ffffff' : '#7dff8a';
  ctx.fillText(label, W / 2, H * 0.35 + 4);
  ctx.restore();
}

export function drawConfetti(ctx, W, H, phase, seed = 5150) {
  const rng = makeRng(seed);
  const cols = ['#ffd23e', '#ff5e8a', '#3ec8e8', '#37c24d', '#ff8a2a', '#ffffff'];
  ctx.save();
  for (let i = 0; i < 130; i++) {
    const x0 = rng() * W;
    const speed = 40 + rng() * 90;
    const y = ((rng() * H + phase * speed) % (H + 30)) - 15;
    const x = x0 + Math.sin(phase * 3 + i * 1.3) * 16;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(phase * (2 + rng() * 3) + i);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function drawResults(ctx, state, W, H) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Big placement callout, left.
  ctx.textAlign = 'left';
  ctx.font = '900 76px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = 'rgba(40,8,40,0.92)';
  ctx.lineWidth = 12;
  const label = `${ORDINALS[state.positionRank - 1]} PLACE!`;
  ctx.strokeText(label, 88, 92);
  const grad = ctx.createLinearGradient(0, 50, 0, 130);
  grad.addColorStop(0, '#fff7cc');
  grad.addColorStop(0.6, '#ffd23e');
  grad.addColorStop(1, '#ff9a1e');
  ctx.fillStyle = grad;
  ctx.fillText(label, 88, 92);
  ctx.font = '800 21px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(40,8,40,0.85)';
  ctx.lineWidth = 5;
  const sub = `Race time ${formatTime(state.raceTime)} · Best lap ${state.bestLap ? formatTime(state.bestLap) : '--'}`;
  ctx.strokeText(sub, 92, 142);
  ctx.fillText(sub, 92, 142);

  // Standings panel, right.
  const px = W - 372, py = 34, pw = 338, ph = 356;
  panel(ctx, px, py, pw, ph, 'rgba(14,16,40,0.86)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 23px "Arial Black", Arial, sans-serif';
  ctx.fillText('FINAL STANDINGS', px + 24, py + 32);
  state.standings.forEach((entry, i) => {
    const ry = py + 66 + i * 35;
    if (entry.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.22)';
      rr(ctx, px + 12, ry - 15, pw - 24, 31, 8);
      ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd23e' : 'rgba(255,255,255,0.85)';
    ctx.font = '900 19px Arial, sans-serif';
    ctx.fillText(ORDINALS[i], px + 24, ry);
    // Colour chip + name.
    ctx.fillStyle = KART_DEFS[entry.defIndex].body;
    rr(ctx, px + 78, ry - 10, 26, 20, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = entry.isPlayer ? '900 20px Arial, sans-serif' : '700 19px Arial, sans-serif';
    ctx.fillText(KART_DEFS[entry.defIndex].name, px + 116, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '700 17px Arial, sans-serif';
    ctx.fillText(entry.gap, px + pw - 24, ry);
    ctx.textAlign = 'left';
    if (i === 0) drawStar(ctx, px + pw - 108, ry, 11);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillText('Press ENTER to race again', px + 24, py + ph - 22);
  ctx.restore();
}

export function drawTitleScreen(ctx, state, W, H) {
  ctx.save();
  drawTitleBanner(ctx, W, 86, 1.06);
  // Controls card.
  const cw = 560, ch = 168, cx = W / 2 - cw / 2, cy = H - ch - 26;
  panel(ctx, cx, cy, cw, ch, 'rgba(14,12,38,0.78)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 24px "Arial Black", Arial, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, cy + 34);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('← → / A D  steer      ↑ / W  accelerate      ↓ / S  brake', W / 2, cy + 76);
  ctx.fillText('SPACE  use item      SHIFT  drift-boost      M  mute', W / 2, cy + 106);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillText('Grab item boxes for turbo, bananas, shells and shields. Finish 1st!', W / 2, cy + 140);
  ctx.restore();
}
