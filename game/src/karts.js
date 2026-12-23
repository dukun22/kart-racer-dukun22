// Volcano Kart Cup — kart + driver vector sprites (rear three-quarter view).
// Every kart is drawn from shapes so it stays crisp at any projected size:
// big rear tyres, saturated bodywork with a dark outline, spoiler with a
// race number, helmeted driver, exhaust flames under boost, spin stars.

export const KART_DEFS = [
  { name: 'YOU',   body: '#e63b2e', dark: '#8f1d14', helmet: '#f4f6ff', suit: '#2456c8', number: 7 },
  { name: 'KAI',   body: '#1e9be0', dark: '#0f5d8a', helmet: '#ffffff', suit: '#e63b2e', number: 3 },
  { name: 'MIRA',  body: '#ff8ac2', dark: '#c24d84', helmet: '#7b3fe4', suit: '#ffffff', number: 5 },
  { name: 'BORO',  body: '#37c24d', dark: '#1e7a30', helmet: '#ff8a2a', suit: '#173a6b', number: 9 },
  { name: 'ZELDA', body: '#8a4fe8', dark: '#552a96', helmet: '#37e0c8', suit: '#2b2b3a', number: 4 },
  { name: 'PICO',  body: '#ffb02a', dark: '#b5720d', helmet: '#e63b2e', suit: '#1e7a30', number: 8 },
  { name: 'NINA',  body: '#22c8b2', dark: '#117a6c', helmet: '#ff5e8a', suit: '#ffd23e', number: 2 },
  { name: 'GORO',  body: '#4a5a6a', dark: '#26313d', helmet: '#c8d4e0', suit: '#e63b2e', number: 6 },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw a kart centred at (x, y) where y is the ground contact line and w is
// the kart width in pixels. opts: lean (-1..1), boost 0..1, spin (radians),
// shield bool, flamePhase, smoke 0..1, brake bool.
export function drawKart(ctx, x, y, w, def, opts = {}) {
  const h = w * 0.78;
  const lean = opts.lean || 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.rotate(lean * 0.06);
  ctx.scale(1, 1);

  // Ground shadow.
  ctx.fillStyle = 'rgba(20,10,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.015, w * 0.52, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();

  // Drift smoke puffs.
  if (opts.smoke > 0) {
    ctx.fillStyle = 'rgba(240,240,245,0.55)';
    for (let i = 0; i < 5; i++) {
      const px = (i - 2) * w * 0.16 + Math.sin((opts.flamePhase || 0) * 7 + i * 2.1) * w * 0.03;
      const py = -h * (0.03 + (i % 3) * 0.035);
      ctx.beginPath();
      ctx.arc(px, py, w * (0.05 + (i % 2) * 0.025), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const wheelW = w * 0.175, wheelH = h * 0.32;
  const drawWheel = (wx) => {
    ctx.fillStyle = '#191922';
    rr(ctx, wx - wheelW / 2, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.008);
    ctx.stroke();
    // Tread highlights + hub.
    ctx.fillStyle = '#33333f';
    rr(ctx, wx - wheelW * 0.34, -wheelH * 0.92, wheelW * 0.68, wheelH * 0.16, wheelW * 0.08);
    ctx.fill();
    ctx.fillStyle = '#d8dee8';
    ctx.beginPath();
    ctx.arc(wx, -wheelH * 0.42, wheelW * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(wx, -wheelH * 0.42, wheelW * 0.1, 0, Math.PI * 2);
    ctx.fill();
  };
  drawWheel(-w * 0.40);
  drawWheel(w * 0.40);

  // Boost flames from the exhausts (behind body, above ground).
  if (opts.boost > 0) {
    const f = 0.75 + Math.sin((opts.flamePhase || 0) * 40) * 0.25;
    for (const ex of [-w * 0.17, w * 0.17]) {
      const len = h * 0.58 * opts.boost * f;
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + len);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.35, '#ffb02a');
      grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.075, -h * 0.17);
      ctx.lineTo(ex + w * 0.075, -h * 0.17);
      ctx.lineTo(ex, -h * 0.17 + len);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Main body: wide rear cowl tapering to the nose (seen from behind).
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.62, 0, -h * 0.08);
  bodyGrad.addColorStop(0, def.body);
  bodyGrad.addColorStop(1, def.dark);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(15,10,25,0.65)';
  ctx.lineWidth = Math.max(1.2, w * 0.01);
  ctx.beginPath();
  ctx.moveTo(-w * 0.40, -h * 0.10);
  ctx.lineTo(-w * 0.34, -h * 0.42);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.56, -w * 0.16, -h * 0.58);
  ctx.lineTo(w * 0.16, -h * 0.58);
  ctx.quadraticCurveTo(w * 0.30, -h * 0.56, w * 0.34, -h * 0.42);
  ctx.lineTo(w * 0.40, -h * 0.10);
  ctx.quadraticCurveTo(0, -h * 0.02, -w * 0.40, -h * 0.10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White racing stripe down the cowl.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.055, -h * 0.575);
  ctx.lineTo(w * 0.055, -h * 0.575);
  ctx.lineTo(w * 0.085, -h * 0.12);
  ctx.lineTo(-w * 0.085, -h * 0.12);
  ctx.closePath();
  ctx.fill();

  // Rear bumper + exhaust pipes + brake lights.
  ctx.fillStyle = '#22222e';
  rr(ctx, -w * 0.34, -h * 0.20, w * 0.68, h * 0.09, h * 0.04);
  ctx.fill();
  for (const ex of [-w * 0.17, w * 0.17]) {
    ctx.fillStyle = '#9aa6b5';
    ctx.beginPath();
    ctx.arc(ex, -h * 0.155, w * 0.042, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2b36';
    ctx.beginPath();
    ctx.arc(ex, -h * 0.155, w * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = opts.brake ? '#ff2a2a' : '#a01818';
  for (const lx of [-w * 0.30, w * 0.30]) {
    rr(ctx, lx - w * 0.045, -h * 0.30, w * 0.09, h * 0.055, h * 0.025);
    ctx.fill();
  }

  // Seat back.
  ctx.fillStyle = '#2b2b3a';
  rr(ctx, -w * 0.17, -h * 0.72, w * 0.34, h * 0.30, w * 0.06);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.stroke();

  // Driver torso + arms gripping the wheel.
  ctx.fillStyle = def.suit;
  ctx.beginPath();
  ctx.moveTo(-w * 0.15, -h * 0.55);
  ctx.quadraticCurveTo(-w * 0.16, -h * 0.78, 0, -h * 0.80);
  ctx.quadraticCurveTo(w * 0.16, -h * 0.78, w * 0.15, -h * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = def.suit;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.13, -h * 0.72);
    ctx.quadraticCurveTo(s * w * 0.27, -h * 0.66, s * w * 0.24, -h * 0.52);
    ctx.stroke();
    // Glove.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * w * 0.24, -h * 0.52, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helmet with stripe and shine.
  const helmR = w * 0.145;
  const helmY = -h * 0.88;
  const helmGrad = ctx.createRadialGradient(-helmR * 0.35, helmY - helmR * 0.4, helmR * 0.2, 0, helmY, helmR * 1.15);
  helmGrad.addColorStop(0, '#ffffff');
  helmGrad.addColorStop(0.25, def.helmet);
  helmGrad.addColorStop(1, def.dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, helmY, helmR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,10,25,0.55)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.ellipse(0, helmY - helmR * 0.15, helmR * 0.21, helmR * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-helmR * 0.42, helmY - helmR * 0.45, helmR * 0.2, helmR * 0.34, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Spoiler wing on struts, with the race number.
  ctx.fillStyle = '#22222e';
  for (const s of [-1, 1]) ctx.fillRect(s * w * 0.20 - w * 0.018, -h * 0.60, w * 0.036, h * 0.16);
  const wingGrad = ctx.createLinearGradient(0, -h * 0.70, 0, -h * 0.56);
  wingGrad.addColorStop(0, def.dark);
  wingGrad.addColorStop(1, def.body);
  ctx.fillStyle = wingGrad;
  rr(ctx, -w * 0.42, -h * 0.70, w * 0.84, h * 0.14, h * 0.05);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,10,25,0.6)';
  ctx.stroke();
  if (w > 46) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(h * 0.115)}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(def.number), 0, -h * 0.63);
  }

  // Shield bubble.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(90,220,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.014);
    ctx.fillStyle = 'rgba(90,220,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.45, w * 0.56, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Spin stars orbiting the helmet.
  if (opts.spinStars) {
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i++) {
      const a = (opts.flamePhase || 0) * 6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * w * 0.24;
      const sy = helmY - helmR * 1.25 + Math.sin(a) * h * 0.05;
      drawStar(ctx, sx, sy, w * 0.045);
    }
  }
  ctx.restore();
}

export function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
