// shots.js — the four staged scenes for screenshots. Each one is a real
// frame of the game's own code with a fixed seed and fixed positions, so
// the same URL always renders the same picture.
import { createGameState, WORLD_W, WORLD_H } from './state.js';
import { generateWorld } from './world.js';
import { spawnPack } from './wolves.js';

function baseShot(seed = 7) {
  const state = createGameState(seed);
  generateWorld(state);
  state.mode = 'playing';
  state.shot = 1;
  state.frozen = true;
  return state;
}

function putPlayer(state, x, y, aimX = 1, aimY = 0) {
  state.player.x = x;
  state.player.y = y;
  state.player.aimX = aimX;
  state.player.aimY = aimY;
  state.camera.x = x;
  state.camera.y = y;
}

function nearNode(state, kind, x, y, amount) {
  const n = state.nodes.find((n) => n.kind === kind && Math.hypot(n.x - x, n.y - y) < 400);
  if (n) { n.x = x; n.y = y; n.amount = amount; n.maxAmount = amount; }
  return n;
}

// Shot 2 — day: the survivor mid-swing at a tree, berries and stone close by,
// a rich clearing that reads as gathering at a glance, the base in the background.
function shotDay() {
  const state = baseShot();
  state.shot = 2;
  state.hour = 10.5;
  state.day = 1;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, -0.1);
  state.player.swing = 0.55;
  nearNode(state, 'tree', WORLD_W / 2 + 70, WORLD_H / 2 - 10, 3);
  nearNode(state, 'bush', WORLD_W / 2 - 110, WORLD_H / 2 + 60, 4);
  nearNode(state, 'rock', WORLD_W / 2 + 150, WORLD_H / 2 + 100, 2);
  state.inventory.wood = 6;
  state.inventory.berries = 4;
  state.inventory.stone = 1;
  state.player.hp = 100;
  state.player.hunger = 92;
  state.floaters.push({ x: WORLD_W / 2 + 70, y: WORLD_H / 2 - 52, text: '+1 Wood', color: '#ffd27a', life: 1.2, maxLife: 1.2 });
  state.floaters.push({ x: WORLD_W / 2 - 110, y: WORLD_H / 2 + 28, text: '+1 Berries', color: '#ff8fb0', life: 1.2, maxLife: 1.2 });
  // the base, finished and in the background: lit campfire + a wall run
  state.campfires.push({ x: WORLD_W / 2 + 300, y: WORLD_H / 2 + 170, fuel: 80, lit: true });
  state.walls.push({ x: WORLD_W / 2 + 210, y: WORLD_H / 2 + 190, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 + 266, y: WORLD_H / 2 + 190, w: 56, h: 20, hp: 30 });
  state.banners.push({ text: 'Day 1 — gather while it lasts', sub: '', life: 99, maxLife: 99 });
  return state;
}

// Shot 1 — night (the cover): five wolves closing in from all sides, the
// nearest howling, torch lit, campfire glowing, moon and stars overhead.
// Wolves sit close enough to read, and the base holds the line by the fire.
function shotNight() {
  const state = baseShot();
  state.shot = 1;
  state.hour = 21.5;
  state.day = 1;
  state.nightAnnounced = true;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, -1, 0.3);
  state.campfires.push({ x: WORLD_W / 2 + 200, y: WORLD_H / 2 + 110, fuel: 74, lit: true });
  state.inventory.wood = 6;
  state.inventory.stone = 2;
  state.inventory.torch = 1;
  state.torchTime = 96;
  state.player.hp = 78;
  state.player.hunger = 54;
  state.wolves = [];
  const spots = [
    [WORLD_W / 2 - 230, WORLD_H / 2 - 110],
    [WORLD_W / 2 - 180, WORLD_H / 2 + 160],
    [WORLD_W / 2 + 260, WORLD_H / 2 - 80],
    [WORLD_W / 2 + 240, WORLD_H / 2 + 180],
    [WORLD_W / 2 - 40, WORLD_H / 2 - 230],
  ];
  spots.forEach(([x, y], i) => {
    state.wolves.push({ x, y, hp: 100, state: 'hunting', biteCd: 0, fleeTime: 0, howl: i === 0 ? 1 : 0, phase: 1.2, targetWall: null, dead: false });
  });
  // the base holding the line: a finished two-segment wall run by the fire
  state.walls.push({ x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 180, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 + 176, y: WORLD_H / 2 + 180, w: 56, h: 20, hp: 30 });
  // embers drifting up from the campfire
  const fx = WORLD_W / 2 + 200, fy = WORLD_H / 2 + 110;
  [[-14, -30, 3], [10, -44, 4], [22, -18, 3], [-4, -58, 3], [30, -38, 4], [-26, -48, 3], [6, -70, 3], [16, -62, 4]].forEach(([dx, dy, s]) => {
    state.particles.push({ x: fx + dx, y: fy + dy, vx: 0, vy: 0, life: 10, maxLife: 10, color: '#ffb347', size: s });
  });
  state.banners.push({ text: 'Night falls', sub: 'Howls in the dark — the wolf packs are coming!', life: 99, maxLife: 99 });
  return state;
}

// Shot 3 — craft: the campfire going up, a wall already built, costs on screen.
function shotCraft() {
  const state = baseShot();
  state.shot = 3;
  state.hour = 17.5;
  state.day = 1;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, 0.4);
  state.inventory.wood = 8;
  state.inventory.stone = 5;
  state.inventory.berries = 3;
  state.player.hp = 96;
  state.player.hunger = 81;
  state.craftMenu = true;
  state.craftChoice = 0;
  // a lit campfire close by, two finished wall segments in the world
  state.campfires.push({ x: WORLD_W / 2 + 170, y: WORLD_H / 2 + 40, fuel: 90, lit: true });
  state.walls.push({ x: WORLD_W / 2 + 60, y: WORLD_H / 2 + 140, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 + 116, y: WORLD_H / 2 + 140, w: 56, h: 20, hp: 30 });
  nearNode(state, 'tree', WORLD_W / 2 + 260, WORLD_H / 2 - 120, 2);
  return state;
}

// Shot 4 — dawn: live gameplay as night ends, the survivor standing at the
// base, fire still burning, wolves retreating. No end screen, no win text.
function shotDawn() {
  const state = baseShot();
  state.shot = 4;
  state.hour = 6.2;
  state.day = 2;
  state.mode = 'playing';
  state.stats = { gathered: 14, crafted: 3, wolvesDrivenOff: 2, nightsSurvived: 1 };
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, 0);
  state.campfires.push({ x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 50, fuel: 41, lit: true });
  // a two-segment wall run the survivor built, holding the line
  state.walls.push({ x: WORLD_W / 2 - 140, y: WORLD_H / 2 + 60, w: 56, h: 20, hp: 22 });
  state.walls.push({ x: WORLD_W / 2 - 84, y: WORLD_H / 2 + 60, w: 56, h: 20, hp: 30 });
  state.inventory.wood = 3;
  state.inventory.stone = 1;
  state.inventory.berries = 1;
  state.player.hp = 64;
  state.player.hunger = 38;
  state.wolves = [];
  const spots = [
    [WORLD_W / 2 - 380, WORLD_H / 2 - 160],
    [WORLD_W / 2 - 300, WORLD_H / 2 + 180],
    [WORLD_W / 2 + 320, WORLD_H / 2 - 140],
  ];
  for (const [x, y] of spots) {
    state.wolves.push({ x, y, hp: 60, state: 'retreating', biteCd: 0, fleeTime: 0, howl: 0, phase: 0.5, targetWall: null, dead: false });
  }
  return state;
}

export function applyShot(n) {
  if (n === 1) return shotNight();
  if (n === 2) return shotDay();
  if (n === 3) return shotCraft();
  if (n === 4) return shotDawn();
  return null;
}
