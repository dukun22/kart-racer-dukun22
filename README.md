# Volcano Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/dukun22/kart-racer-dukun22/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/dukun22/kart-racer-dukun22/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A pseudo-3D arcade kart racer for the desktop browser. Eight karts, three
laps around a volcanic island at golden hour: palm bends, jungle esses, a
lava-field sweeper, a crater climb and a grandstand straight, all rendered
as a segmented OutRun-style road with parallax volcano, drifting smoke and
a sky that shifts from morning grid to sunset, dusk and a teal night finish.

**3 laps · 8 karts on a starting grid with countdown · 7 AI rivals with
racing lines and rubber-banding · item boxes (turbo, banana peel, homing
shell, shield) · lap counter, position tracker, race timer, best lap,
minimap and speedometer · drift-boost · synthesised WebAudio engine and
effects. No network, no assets, static files only.**

![Boosting through the sunset sweeper](screenshots/1-cover.jpg)

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any
static server). Press **Enter** or click to race. You start 8th on the grid.

- **← → / A D** — steer. **↑ / W** — accelerate. **↓ / S** — brake.
- Hold **↑** through the countdown for a launch boost.
- **Shift** while steering at speed — drift-boost around corners.
- Drive through a floating **item box** to roll an item, then **Space**
  (or click) to use it: **turbo** flames, a dropped **banana** peel, a
  **homing shell** for the kart ahead, or a **shield** bubble.
- Ash off the road slows you down; lava pools and totems are scenery, the
  checkered gantry line is the finish. Cross it first after lap 3.
- **M** mutes. A clean race takes about two minutes; the sky shifts from
  morning to sunset to dusk each lap, and the finish runs under night lights.

## Source layout

- `game/src/road.js` — segmented track builder, projection, fog.
- `game/src/render.js` — pseudo-3D renderer: sky, volcano, road, sprites, HUD.
- `game/src/karts.js` — vector kart + driver sprites for all 8 racers.
- `game/src/items.js` — item boxes, banana, shell and HUD icons.
- `game/src/audio.js` — synthesised WebAudio sound effects and engine hum.
- `game/src/main.js` — game loop, physics, AI, items, laps, screens,
  deterministic `?shot=1..4` screenshot scenes.
