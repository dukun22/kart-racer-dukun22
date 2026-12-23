// Volcano Kart Cup — game loop, physics, AI rivals, items, laps and screens.
// A 3-lap pseudo-3D kart race around a volcanic island against 7 AI karts.
// The sky shifts as the race goes on: morning grid, sunset lap two, dusk
// final lap — and a teal night finish under the gantry lights.

import { buildTrack, findSegment, SEG_LEN, makeRng } from './road.js';
import { drawScene, drawHUD, drawTitleBanner, drawTitleScreen, drawCountdown, drawResults, drawConfetti, formatTime } from './render.js';
import { KART_DEFS } from './karts.js';
import { rollItem, ITEMS } from './items.js';
import { ensureAudio, toggleMute, sfx, startEngine, setEngineSpeed, stopEngine } from './audio.js';

const W = 1280;
const H = 480;
const MAX_SPEED = 12500;            // world units per second
const ACCEL = MAX_SPEED / 4.2;
const BRAKING = -MAX_SPEED * 0.85;
const DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED / 1.1;
const OFFROAD_LIMIT = MAX_SPEED / 4;
const CENTRIFUGAL = 0.31;
const TOTAL_LAPS = 3;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const track = buildTrack();
const segments = track.segments;
const trackLength = track.trackLength;

const state = {
  screen: 'title',            // title | countdown | race | results
  segments,
  trackLength,
  position: 0,                // camera z within the lap
  playerX: 0,
  playerDist: 0,              // total race distance (can start negative on grid)
  speed: 0,
  speedRatio: 0,
  steerVisual: 0,
  braking: false,
  drifting: false,
  boost: 0,
  shield: 0,
  spinTimer: 0,
  item: null,
  lap: 1,
  lapStartTime: 0,
  bestLap: 0,
  raceTime: 0,
  positionRank: 8,
  rivals: [],
  bananas: [],
  shells: [],
  skyOffset: 0,
  time: 0,
  palette: 'sunset',
  showPlayer: true,
  flash: '',
  flashTimer: 0,
  countdown: 3,
  countdownTimer: 0,
  standings: [],
  finished: false,
  shotMode: 0,
};

const rng = makeRng(20261223);
const keys = {};
let lastCountBeep = 99;

function makeRivals() {
  const rivals = [];
  for (let i = 1; i < 8; i++) {
    rivals.push({
      defIndex: i,
      dist: 0,
      offset: 0,
      speed: 0,
      baseSpeed: MAX_SPEED * (0.80 + rng() * 0.13),
      aggression: 0.7 + rng() * 0.6,
      wobble: rng() * Math.PI * 2,
      spinTimer: 0,
      boost: 0,
      shield: 0,
      lean: 0,
      segmentIndex: 0,
      percent: 0,
      finishedAt: 0,
    });
  }
  return rivals;
}

// Grid: two columns behind the line, player last (8th) for a proper fight.
function resetRace() {
  state.playerDist = -4000;
  state.playerX = -0.42;
  state.speed = 0;
  state.item = null;
  state.boost = 0;
  state.shield = 0;
  state.spinTimer = 0;
  state.lap = 1;
  state.raceTime = 0;
  state.lapStartTime = 0;
  state.bestLap = 0;
  state.finished = false;
  state.bananas = [];
  state.shells = [];
  state.flash = '';
  state.palette = 'morning';
  state.rivals = makeRivals();
  state.rivals.forEach((kart, i) => {
    const row = Math.floor(i / 2);
    kart.dist = -700 - row * 700;
    kart.offset = i % 2 === 0 ? 0.42 : -0.42;
  });
  for (const seg of segments) for (const box of seg.boxes) box.taken = 0;
  syncPositions();
}

function syncPositions() {
  state.position = ((state.playerDist % trackLength) + trackLength) % trackLength;
  for (const kart of state.rivals) {
    const z = ((kart.dist % trackLength) + trackLength) % trackLength;
    kart.segmentIndex = Math.floor(z / SEG_LEN) % segments.length;
    kart.percent = (z % SEG_LEN) / SEG_LEN;
  }
  for (const banana of state.bananas) {
    banana.segmentIndex = Math.floor((((banana.dist % trackLength) + trackLength) % trackLength) / SEG_LEN) % segments.length;
  }
  for (const shell of state.shells) {
    shell.segmentIndex = Math.floor((((shell.dist % trackLength) + trackLength) % trackLength) / SEG_LEN) % segments.length;
  }
  // Rank by total distance.
  let rank = 1;
  for (const kart of state.rivals) if (kart.dist > state.playerDist) rank++;
  state.positionRank = rank;
}

function flash(message, seconds = 1.6) {
  state.flash = message;
  state.flashTimer = seconds;
}

function startCountdown() {
  ensureAudio();
  resetRace();
  state.screen = 'countdown';
  state.countdown = 3;
  state.countdownTimer = 0;
  lastCountBeep = 99;
  startEngine();
}

function useItem() {
  if (!state.item || state.screen !== 'race' || state.spinTimer > 0) return;
  const item = state.item;
  state.item = null;
  if (item === 'turbo') {
    state.boost = 2.4;
    sfx.boost();
    flash('TURBO!', 0.9);
  } else if (item === 'banana') {
    state.bananas.push({ dist: state.playerDist - 500, offset: state.playerX, segmentIndex: 0 });
    sfx.bananaDrop();
  } else if (item === 'shell') {
    state.shells.push({ dist: state.playerDist + 600, offset: state.playerX, speed: MAX_SPEED * 1.45, segmentIndex: 0, life: 6 });
    sfx.shellLaunch();
  } else if (item === 'shield') {
    state.shield = 7;
    sfx.shieldUp();
    flash('SHIELD UP!', 0.9);
  }
}

function spinPlayer() {
  if (state.shield > 0) {
    state.shield = 0;
    flash('SHIELD SAVED YOU!', 1.1);
    sfx.shieldUp();
    return;
  }
  state.spinTimer = 1.5;
  state.speed *= 0.25;
  sfx.spin();
  flash('SPUN OUT!', 1.1);
}

function updatePlayer(dt) {
  const playerSegment = findSegment(segments, state.position + 1150 * 0.84);
  const speedPercent = state.speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPercent;
  const startPosition = state.position;

  const steer = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  state.steerVisual += (steer - state.steerVisual) * Math.min(1, dt * 9);
  state.drifting = (keys.ShiftLeft || keys.ShiftRight) && Math.abs(steer) > 0 && state.speed > MAX_SPEED * 0.55;
  if (state.spinTimer > 0) {
    state.spinTimer -= dt;
  } else {
    state.playerX += dx * steer * (state.drifting ? 1.45 : 1);
    state.playerX -= dx * speedPercent * playerSegment.curve * CENTRIFUGAL;
  }
  state.skyOffset += playerSegment.curve * speedPercent * dt * 130;

  const accelerating = keys.ArrowUp || keys.KeyW;
  state.braking = !!(keys.ArrowDown || keys.KeyS);
  if (state.boost > 0) {
    state.boost -= dt;
    state.speed += ACCEL * 1.7 * dt;
  } else if (accelerating && state.spinTimer <= 0) {
    state.speed += ACCEL * dt;
  } else if (state.braking) {
    state.speed += BRAKING * dt;
  } else {
    state.speed += DECEL * dt;
  }
  if (state.drifting && steer !== 0) state.speed += ACCEL * 0.35 * dt;

  // Off-road ash slows you hard.
  if (Math.abs(state.playerX) > 1 && state.speed > OFFROAD_LIMIT) {
    state.speed += OFFROAD_DECEL * dt;
  }
  state.playerX = Math.max(-2.4, Math.min(2.4, state.playerX));
  const topSpeed = state.boost > 0 ? MAX_SPEED * 1.32 : MAX_SPEED;
  state.speed = Math.max(0, Math.min(topSpeed, state.speed));
  state.speedRatio = state.speed / MAX_SPEED;

  state.playerDist += state.speed * dt;
  state.position = ((state.playerDist % trackLength) + trackLength) % trackLength;
  if (state.position < startPosition && state.playerDist > 0) onLapCrossed();
  setEngineSpeed(state.speedRatio);

  // Item box pickup.
  const seg = findSegment(segments, state.position + 500);
  for (const box of seg.boxes) {
    if (box.taken <= 0 && Math.abs(state.playerX - box.offset) < 0.38 && state.speed > 800) {
      box.taken = 6;
      if (!state.item) {
        state.item = rollItem(rng);
        sfx.pickup();
        flash(`${ITEMS[state.item].name}!`, 1.0);
      }
    }
  }
  // Banana hazard.
  for (let i = state.bananas.length - 1; i >= 0; i--) {
    const banana = state.bananas[i];
    if (Math.abs(banana.dist - state.playerDist) < 260 && Math.abs(banana.offset - state.playerX) < 0.34 && state.speed > 1500) {
      state.bananas.splice(i, 1);
      spinPlayer();
    }
  }
  // Kart-to-kart bump.
  for (const kart of state.rivals) {
    if (Math.abs(kart.dist - state.playerDist) < 330 && Math.abs(kart.offset - state.playerX) < 0.42) {
      if (state.speed > kart.speed) {
        state.speed = kart.speed * 0.92;
        sfx.bump();
      }
      state.playerX += (state.playerX < kart.offset ? -1 : 1) * dt * 1.6;
    }
  }
  if (state.shield > 0) state.shield -= dt;
}

function onLapCrossed() {
  const lapTime = state.raceTime - state.lapStartTime;
  if (state.lap >= 1 && lapTime > 5 && (!state.bestLap || lapTime < state.bestLap)) state.bestLap = lapTime;
  state.lapStartTime = state.raceTime;
  state.lap++;
  if (state.lap > TOTAL_LAPS) {
    finishRace();
    return;
  }
  state.palette = state.lap === 2 ? 'sunset' : 'dusk';
  sfx.lap();
  flash(state.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${state.lap}`, 1.8);
}

function finishRace() {
  state.finished = true;
  state.screen = 'results';
  state.palette = 'night';
  stopEngine();
  sfx.fanfare();
  const entries = [
    { defIndex: 0, dist: state.playerDist, isPlayer: true },
    ...state.rivals.map((k) => ({ defIndex: k.defIndex, dist: k.dist, isPlayer: false })),
  ].sort((a, b) => b.dist - a.dist);
  const leaderDist = entries[0].dist;
  state.standings = entries.map((e, i) => ({
    ...e,
    gap: i === 0 ? formatTime(state.raceTime) : `+${Math.max(0.1, (leaderDist - e.dist) / 4200).toFixed(1)}s`,
  }));
  state.positionRank = entries.findIndex((e) => e.isPlayer) + 1;
}

function updateRivals(dt) {
  for (const kart of state.rivals) {
    if (kart.spinTimer > 0) {
      kart.spinTimer -= dt;
      kart.speed += DECEL * 2.2 * dt;
    } else {
      // Rubber-banding keeps the pack honest but beatable.
      const gap = kart.dist - state.playerDist;
      let target = kart.baseSpeed;
      if (gap > 9000) target *= 0.94;
      if (gap < -9000) target *= 1.05;
      if (kart.boost > 0) { kart.boost -= dt; target = MAX_SPEED * 1.18; }
      kart.speed += Math.sign(target - kart.speed) * ACCEL * 0.8 * dt;
      if (Math.abs(target - kart.speed) < ACCEL * dt) kart.speed = target;
      // Racing line: drift toward the inside of the coming curve, plus wobble.
      const ahead = findSegment(segments, ((kart.dist + 2600) % trackLength + trackLength) % trackLength);
      const lineTarget = Math.max(-0.72, Math.min(0.72, -ahead.curve * 0.11)) + Math.sin(state.time * 0.7 + kart.wobble) * 0.16;
      const prevOffset = kart.offset;
      kart.offset += (lineTarget - kart.offset) * Math.min(1, dt * 0.55 * kart.aggression);
      kart.lean = Math.max(-1, Math.min(1, (kart.offset - prevOffset) * 9));
      // Occasional AI item use.
      if (rng() < dt * 0.012 && kart.dist < state.playerDist) kart.boost = 1.6;
      if (rng() < dt * 0.008) kart.shield = 5;
    }
    if (kart.shield > 0) kart.shield -= dt;
    kart.speed = Math.max(0, kart.speed);
    kart.dist += kart.speed * dt;
    // Banana hazard for AI.
    for (let i = state.bananas.length - 1; i >= 0; i--) {
      const banana = state.bananas[i];
      if (Math.abs(banana.dist - kart.dist) < 260 && Math.abs(banana.offset - kart.offset) < 0.34 && kart.speed > 1500) {
        state.bananas.splice(i, 1);
        if (kart.shield > 0) kart.shield = 0;
        else { kart.spinTimer = 1.6; kart.speed *= 0.25; }
      }
    }
  }
  // Shells hunt the kart ahead.
  for (let i = state.shells.length - 1; i >= 0; i--) {
    const shell = state.shells[i];
    shell.life -= dt;
    let target = null;
    for (const kart of state.rivals) {
      if (kart.dist > shell.dist && (!target || kart.dist < target.dist)) target = kart;
    }
    if (target) shell.offset += (target.offset - shell.offset) * Math.min(1, dt * 2.4);
    shell.dist += shell.speed * dt;
    if (target && Math.abs(target.dist - shell.dist) < 320 && Math.abs(target.offset - shell.offset) < 0.5) {
      if (target.shield > 0) target.shield = 0;
      else { target.spinTimer = 1.7; target.speed *= 0.22; }
      sfx.spin();
      flash(`${KART_DEFS[target.defIndex].name} GOT SHELLED!`, 1.2);
      state.shells.splice(i, 1);
    } else if (shell.life <= 0) {
      state.shells.splice(i, 1);
    }
  }
  for (const seg of segments) for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
}

function update(dt) {
  state.time += dt;
  if (state.flashTimer > 0) state.flashTimer -= dt;
  if (state.screen === 'title') {
    // Attract mode: slow cruise behind the grid.
    state.playerDist += 2600 * dt;
    state.speedRatio = 0.22;
    state.skyOffset += dt * 6;
    syncPositions();
    return;
  }
  if (state.screen === 'countdown') {
    state.countdownTimer += dt;
    const value = 3 - Math.floor(state.countdownTimer);
    state.countdown = value;
    if (value !== lastCountBeep && value >= 0) {
      lastCountBeep = value;
      if (value > 0) sfx.countBeep(); else sfx.goBeep();
    }
    // Revving on the grid.
    state.speedRatio = keys.ArrowUp || keys.KeyW ? 0.45 + Math.sin(state.time * 30) * 0.08 : 0.06;
    setEngineSpeed(state.speedRatio);
    if (state.countdownTimer >= 3.55) {
      state.screen = 'race';
      state.raceTime = 0;
      state.lapStartTime = 0;
      flash('GO!', 1.0);
      // Launch boost for a well-timed throttle.
      if (keys.ArrowUp || keys.KeyW) state.boost = 0.9;
    }
    syncPositions();
    return;
  }
  if (state.screen === 'race') {
    state.raceTime += dt;
    updatePlayer(dt);
    updateRivals(dt);
    syncPositions();
    return;
  }
  if (state.screen === 'results') {
    // Victory cruise under the lights.
    state.playerDist += 4200 * dt;
    state.speedRatio = 0.34;
    for (const kart of state.rivals) kart.dist += kart.speed * 0.4 * dt;
    syncPositions();
  }
}

function draw() {
  drawScene(ctx, state, W, H);
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state, W, H);
  } else if (state.screen === 'countdown') {
    drawHUD(ctx, state, W, H);
    drawCountdown(ctx, W, H, state.countdown);
  } else if (state.screen === 'race') {
    drawHUD(ctx, state, W, H);
    if (state.shotMode === 1) drawTitleBanner(ctx, W, 138, 0.62);
  } else if (state.screen === 'results') {
    drawConfetti(ctx, W, H, state.time);
    drawResults(ctx, state, W, H);
  }
}

// ---------- deterministic screenshot scenes (?shot=1..4) ----------

function findCurveSpot(minCurve) {
  for (let i = 60; i < segments.length - 120; i++) {
    if (Math.abs(segments[i].curve) >= minCurve && Math.abs(segments[i + 30].curve) >= 2) return i;
  }
  return 120;
}

function setupShot(n) {
  state.shotMode = n;
  resetRace();
  if (n === 1) {
    // COVER: lap 2 sunset, boosting through a sweeper, three rivals ahead.
    const spot = findCurveSpot(3.4);
    state.screen = 'race';
    state.palette = 'sunset';
    state.playerDist = trackLength + spot * SEG_LEN;
    state.playerX = 0.18;
    state.speed = MAX_SPEED * 1.12;
    state.speedRatio = 1.12;
    state.boost = 2;
    state.steerVisual = 0.55;
    state.lap = 2;
    state.raceTime = 74.36;
    state.bestLap = 38.42;
    state.item = 'shell';
    state.time = 12.4;
    state.skyOffset = -287;
    const gaps = [1700, 2900, 4400, -1600, -3000, -4700, -6600];
    const offs = [-0.45, 0.38, 0.58, 0.5, -0.55, 0.2, -0.3];
    state.rivals.forEach((kart, i) => {
      kart.dist = state.playerDist + gaps[i];
      kart.offset = offs[i];
      kart.speed = MAX_SPEED * 0.9;
      if (i === 1) kart.boost = 1;
    });
    // Make sure an item-box row is in view ahead.
    const seg = findSegment(segments, state.position + 3400);
    if (seg.boxes.length === 0) for (const off of [-0.55, 0, 0.55]) seg.boxes.push({ offset: off, taken: 0 });
  } else if (n === 2) {
    // Starting grid, morning, countdown 3, gantry and grandstands.
    state.screen = 'countdown';
    state.palette = 'morning';
    state.countdown = 3;
    state.time = 3.2;
    state.raceTime = 0;
    state.lap = 1;
    state.item = null;
    state.speedRatio = 0.08;
    // Player a touch closer to the pack so all 8 karts read in frame.
    state.playerDist = -4000;
    state.playerX = 0;
    state.rivals.forEach((kart, i) => {
      const row = Math.floor(i / 2);
      kart.dist = -700 - row * 700;
      kart.offset = i % 2 === 0 ? 0.42 : -0.42;
    });
  } else if (n === 3) {
    // Item chaos at dusk: shell away, two rivals spinning, bananas down.
    const spot = findCurveSpot(2.4);
    state.screen = 'race';
    state.palette = 'dusk';
    state.playerDist = trackLength * 2 + spot * SEG_LEN;
    state.playerX = -0.12;
    state.speed = MAX_SPEED * 0.94;
    state.speedRatio = 0.94;
    state.steerVisual = -0.4;
    state.drifting = true;
    state.lap = 3;
    state.raceTime = 112.08;
    state.bestLap = 37.95;
    state.item = 'banana';
    state.time = 21.7;
    state.skyOffset = 520;
    state.flash = 'FINAL LAP!';
    state.flashTimer = 1.6;
    const gaps = [1650, 2750, 4300, -1400, -2800, -4500, -6400];
    const offs = [0.3, -0.42, 0.12, -0.5, 0.45, -0.2, 0.3];
    state.rivals.forEach((kart, i) => {
      kart.dist = state.playerDist + gaps[i];
      kart.offset = offs[i];
      kart.speed = MAX_SPEED * 0.88;
      if (i === 0 || i === 1) { kart.spinTimer = 1.4; kart.speed = MAX_SPEED * 0.3; }
    });
    for (let i = 0; i < 16; i++) { const sgm = segments[(spot + i) % segments.length]; for (const b of sgm.boxes) b.taken = 9; }
    state.shells.push({ dist: state.playerDist + 2150, offset: 0.05, speed: MAX_SPEED * 1.45, segmentIndex: 0, life: 5 });
    state.bananas.push({ dist: state.playerDist + 1950, offset: -0.62, segmentIndex: 0 });
    state.bananas.push({ dist: state.playerDist + 3450, offset: 0.5, segmentIndex: 0 });
    state.bananas.push({ dist: state.playerDist - 700, offset: 0.25, segmentIndex: 0 });
  } else if (n === 4) {
    // Night finish: crossing the line first, confetti, standings panel.
    state.screen = 'results';
    state.palette = 'night';
    state.playerDist = trackLength * 3 - 2300;
    state.playerX = 0.05;
    state.speed = MAX_SPEED;
    state.speedRatio = 1;
    state.boost = 1.5;
    state.lap = 3;
    state.raceTime = 116.42;
    state.bestLap = 37.18;
    state.time = 30.5;
    state.skyOffset = 160;
    state.item = null;
    const gaps = [-2600, -4800, -7200, -9800, -12800, -16200, -19800];
    const offs = [-0.48, 0.44, -0.15, 0.55, -0.5, 0.25, -0.35];
    state.rivals.forEach((kart, i) => {
      kart.dist = state.playerDist + gaps[i];
      kart.offset = offs[i];
      kart.speed = MAX_SPEED * 0.9;
    });
    const entries = [
      { defIndex: 0, dist: state.playerDist, isPlayer: true },
      ...state.rivals.map((k) => ({ defIndex: k.defIndex, dist: k.dist, isPlayer: false })),
    ].sort((a, b) => b.dist - a.dist);
    const leaderDist = entries[0].dist;
    state.standings = entries.map((e, i) => ({
      ...e,
      gap: i === 0 ? formatTime(state.raceTime) : `+${((leaderDist - e.dist) / 4200).toFixed(1)}s`,
    }));
    state.positionRank = 1;
  }
  syncPositions();
  if (n === 1) state.positionRank = 3;
  if (n === 2) state.positionRank = 8;
  if (n === 3) state.positionRank = 2;
  if (n === 4) state.positionRank = 1;
}

// ---------- input & boot ----------

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space') useItem();
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Enter') {
    if (state.screen === 'title' || state.screen === 'results') startCountdown();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.screen === 'title' || state.screen === 'results') startCountdown();
  else if (state.screen === 'race') useItem();
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shot = parseInt(params.get('shot') || '0', 10);
if (shot >= 1 && shot <= 4) {
  setupShot(shot);
  draw();
} else {
  resetRace();
  state.screen = 'title';
  state.palette = 'sunset';
  state.playerDist = -4000;
  state.playerX = 0;
  syncPositions();
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!state.shotMode) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
