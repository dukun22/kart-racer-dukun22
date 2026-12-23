// Volcano Kart Cup — pickups: turbo boost, banana peel, homing shell, shield.
// Item boxes float over the road in rows of three; driving through one rolls
// a random item into the HUD slot, fired with Space.

export const ITEMS = {
  turbo:  { name: 'TURBO',  color: '#ff8a2a' },
  banana: { name: 'BANANA', color: '#ffd23e' },
  shell:  { name: 'SHELL',  color: '#37c24d' },
  shield: { name: 'SHIELD', color: '#3ec8e8' },
};

export function rollItem(rng) {
  // Turbo is the most common roll; shells stay spicy but rarer.
  const table = ['turbo', 'turbo', 'banana', 'banana', 'shell', 'shield'];
  return table[Math.floor(rng() * table.length)];
}

// Floating rotating item box with a glowing "?" — drawn at projected size.
export function drawItemBox(ctx, x, y, size, phase) {
  const bob = Math.sin(phase * 3.2) * size * 0.08;
  const squash = 0.82 + Math.abs(Math.cos(phase * 2.4)) * 0.18;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(squash, 1);
  // Glow halo.
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.95);
  glow.addColorStop(0, 'rgba(255,210,62,0.55)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
  ctx.fill();
  // Cube faces (front + top + side) for a chunky 3D read.
  const s = size * 0.5;
  ctx.fillStyle = '#ffb02a';
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.72); ctx.lineTo(-s * 0.55, -s * 1.12);
  ctx.lineTo(s * 0.55, -s * 1.12); ctx.lineTo(s, -s * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e07f14';
  ctx.beginPath();
  ctx.moveTo(s, -s * 0.72); ctx.lineTo(s * 0.55, -s * 1.12);
  ctx.lineTo(s * 0.55, s * 0.55); ctx.lineTo(s, s * 0.95);
  ctx.closePath(); ctx.fill();
  const front = ctx.createLinearGradient(0, -s, 0, s);
  front.addColorStop(0, '#ffe08a');
  front.addColorStop(1, '#ff9a1e');
  ctx.fillStyle = front;
  ctx.strokeStyle = 'rgba(120,60,0,0.8)';
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.beginPath();
  ctx.rect(-s, -s * 0.72, s * 1.55, s * 1.67);
  ctx.fill();
  ctx.stroke();
  // Question mark.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(160,80,0,0.9)';
  ctx.lineWidth = Math.max(1, size * 0.025);
  ctx.font = `900 ${Math.round(size * 0.95)}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('?', -s * 0.22, s * 0.14);
  ctx.fillText('?', -s * 0.22, s * 0.14);
  ctx.restore();
}

export function drawBanana(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,10,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.06, size * 0.5, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8b90e';
  ctx.lineWidth = size * 0.22;
  ctx.lineCap = 'round';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.28);
    ctx.quadraticCurveTo(Math.sin(a) * size * 0.42, -size * 0.1, Math.sin(a) * size * 0.55, size * 0.18);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = size * 0.13;
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.3);
    ctx.quadraticCurveTo(Math.sin(a) * size * 0.42, -size * 0.12, Math.sin(a) * size * 0.55, size * 0.16);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a5a14';
  ctx.fillRect(-size * 0.05, -size * 0.48, size * 0.1, size * 0.22);
  ctx.restore();
}

export function drawShell(ctx, x, y, size, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,10,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.34, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(-size * 0.15, -size * 0.2, size * 0.08, 0, 0, size * 0.55);
  grad.addColorStop(0, '#b8ffc8');
  grad.addColorStop(0.5, '#37c24d');
  grad.addColorStop(1, '#1e7a30');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(10,60,25,0.8)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.5, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shell plate pattern + white rim.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = size * 0.07;
  ctx.beginPath();
  ctx.ellipse(0, size * 0.05, size * 0.34, size * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.02, size * 0.16, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1, size * 0.045);
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const yy = i * size * 0.2 + Math.sin(phase * 30 + i) * size * 0.02;
    ctx.beginPath();
    ctx.moveTo(-size * 0.62, yy);
    ctx.lineTo(-size * (0.95 + (i === 0 ? 0.25 : 0)), yy);
    ctx.stroke();
  }
  ctx.restore();
}

// HUD slot icon for the held item.
export function drawItemIcon(ctx, item, x, y, size) {
  if (!item) return;
  if (item === 'banana') { drawBanana(ctx, x, y + size * 0.1, size * 0.85); return; }
  if (item === 'shell') { drawShell(ctx, x, y, size * 0.9, 0); return; }
  ctx.save();
  ctx.translate(x, y);
  if (item === 'turbo') {
    // Rocket-flame mushroom boost icon.
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.arc(0, -size * 0.05, size * 0.42, Math.PI, 0);
    ctx.quadraticCurveTo(size * 0.42, size * 0.22, size * 0.2, size * 0.22);
    ctx.lineTo(-size * 0.2, size * 0.22);
    ctx.quadraticCurveTo(-size * 0.42, size * 0.22, -size * 0.42, -size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const [sx, sy, sr] of [[-0.18, -0.22, 0.11], [0.16, -0.3, 0.09], [0.02, -0.08, 0.08]]) {
      ctx.beginPath();
      ctx.arc(sx * size, sy * size, sr * size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe8c8';
    ctx.fillRect(-size * 0.16, size * 0.2, size * 0.32, size * 0.26);
    ctx.fillStyle = '#ffb02a';
    ctx.beginPath();
    ctx.moveTo(-size * 0.14, size * 0.46);
    ctx.lineTo(size * 0.14, size * 0.46);
    ctx.lineTo(0, size * 0.72);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'shield') {
    ctx.strokeStyle = '#3ec8e8';
    ctx.fillStyle = 'rgba(62,200,232,0.25)';
    ctx.lineWidth = size * 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = size * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(size * 0.4)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 0, size * 0.02);
  }
  ctx.restore();
}
