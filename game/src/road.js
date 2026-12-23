// Volcano Kart Cup — segmented pseudo-3D track builder.
// The circuit loops around a volcanic island: start gantry on the ash
// straight, palm bends, a lava-field sweeper, grandstand hairpin and a
// climb past the crater rim before dropping back to the line.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble-strip colour swap
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // camera depth (field of view)
export const DRAW_DIST = 110;        // segments drawn ahead
export const FOG_DENSITY = 4.0; // tuned so the volcano stays readable through the haze

const LENGTH = { none: 0, short: 25, medium: 50, long: 80 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 20, medium: 40, high: 60 };

// Deterministic RNG so every load (and every screenshot) sees the same island.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    boxes: [],
    looped: false,
    fog: 0,
    clip: 0,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
  });
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++)
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++)
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(segments, n = LENGTH.medium) { addRoad(segments, n, n, n, CURVE.none, HILL.none); }
function addCurve(segments, n, curve, hill) { addRoad(segments, n, n, n, curve, hill); }
function addHill(segments, n, hill) { addRoad(segments, n, n, n, CURVE.none, hill); }
function addSCurves(segments) {
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, -HILL.medium);
}

const SPRITE_TYPES = ['palm', 'palm', 'rock', 'bush', 'sign', 'lavaRock', 'palm', 'totem'];

export function buildTrack() {
  const segments = [];
  // Ash straight past the gantry, then the island tour.
  addStraight(segments, LENGTH.short);
  addCurve(segments, LENGTH.long, CURVE.easy, HILL.low);        // palm bend right
  addSCurves(segments);                                          // jungle esses
  addCurve(segments, LENGTH.long, -CURVE.medium, HILL.none);    // lava-field sweeper left
  addHill(segments, LENGTH.medium, HILL.high);                   // crater climb
  addCurve(segments, LENGTH.medium, CURVE.hard, -HILL.low);     // rim hairpin right
  addStraight(segments, LENGTH.medium);                          // grandstand straight
  addCurve(segments, LENGTH.long, -CURVE.easy, -HILL.medium);   // descent to the shore
  addCurve(segments, LENGTH.medium, CURVE.medium, HILL.none);   // beach kink
  addHill(segments, LENGTH.short, -HILL.low);
  // Flatten the tail back to y=0 so the loop joins seamlessly.
  const tail = segments.length;
  const startY = lastY(segments);
  for (let n = 0; n < 30; n++)
    addSegment(segments, 0, easeInOut(startY, 0, (n + 1) / 30));
  void tail;

  const rng = makeRng(20261223);
  const N = segments.length;
  for (let n = 0; n < N; n++) {
    const seg = segments[n];
    // Roadside dressing, denser near the start/finish.
    if (n % 2 === 0) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: SPRITE_TYPES[Math.floor(rng() * SPRITE_TYPES.length)], offset: side * (2.1 + rng() * 2.6) });
    }
    if (n % 5 === 0) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: rng() < 0.6 ? 'palm' : 'rock', offset: side * (3.4 + rng() * 3.5) });
    }
    if (n % 17 === 0 && n > 10) seg.sprites.push({ type: 'banner', offset: (n % 34 === 0 ? -1 : 1) * 2.4 });
    if (n % 23 === 0 && n > 10) seg.sprites.push({ type: 'lavaPool', offset: (rng() < 0.5 ? -1 : 1) * (3.2 + rng() * 2) });
    // Grandstands flanking the start straight and the back straight.
    if ((n > 2 && n < 26) || (n > N - 60 && n < N - 34)) {
      if (n % 6 === 0) {
        seg.sprites.push({ type: 'stand', offset: -3.6 });
        seg.sprites.push({ type: 'stand', offset: 3.6 });
      }
    }
    // Item box rows: three floating boxes across the road.
    if (n % 38 === 18) {
      for (const off of [-0.55, 0, 0.55]) seg.boxes.push({ offset: off, taken: 0 });
    }
  }
  // Start/finish dressing.
  segments[0].sprites.push({ type: 'gantry', offset: 0 });
  return { segments, trackLength: N * SEG_LEN, count: N };
}

export function findSegment(segments, z) {
  const n = segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return segments[(idx + n) % n];
}

export function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / p.camera.z;
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * width) / 2);
}

export function fogAmount(distanceRatio) {
  return 1 - Math.pow(Math.E, -(distanceRatio * distanceRatio * FOG_DENSITY));
}
