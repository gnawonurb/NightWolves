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

// Shot 1 — day: the survivor mid-swing at a tree, berries and stone close by,
// a rich clearing that reads as gathering at a glance — and the base behind:
// the campfire and a wall run already built.
function shotDay() {
  const state = baseShot();
  state.shot = 1;
  state.hour = 10.5;
  state.day = 1;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, -0.1);
  state.player.swing = 0.55;
  nearNode(state, 'tree', WORLD_W / 2 + 70, WORLD_H / 2 - 10, 3);
  nearNode(state, 'bush', WORLD_W / 2 - 110, WORLD_H / 2 + 60, 4);
  nearNode(state, 'rock', WORLD_W / 2 + 150, WORLD_H / 2 + 100, 2);
  // the base in the background: a lit campfire and a two-segment wall run
  state.campfires.push({ x: WORLD_W / 2 - 280, y: WORLD_H / 2 - 160, fuel: 90, lit: true });
  state.walls.push({ x: WORLD_W / 2 - 190, y: WORLD_H / 2 + 170, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 - 134, y: WORLD_H / 2 + 170, w: 56, h: 20, hp: 30 });
  state.inventory.wood = 6;
  state.inventory.berries = 4;
  state.inventory.stone = 1;
  state.player.hp = 100;
  state.player.hunger = 92;
  state.floaters.push({ x: WORLD_W / 2 + 70, y: WORLD_H / 2 - 52, text: '+1 Wood', color: '#ffd27a', life: 1.2, maxLife: 1.2 });
  state.floaters.push({ x: WORLD_W / 2 - 110, y: WORLD_H / 2 + 28, text: '+1 Berries', color: '#ff8fb0', life: 1.2, maxLife: 1.2 });
  state.banners.push({ text: 'Day 1 — gather while it lasts', sub: '', life: 99, maxLife: 99 });
  return state;
}

// Shot 2 — night: five wolves closing in from all sides, the nearest
// howling, torch lit, campfire glowing — and the base holding: a wall run
// by the fire, one wolf mid-bite with the survivor's health dropping.
function shotNight() {
  const state = baseShot();
  state.shot = 2;
  state.hour = 21.5;
  state.day = 1;
  state.nightAnnounced = true;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, -1, 0.3);
  state.campfires.push({ x: WORLD_W / 2 + 200, y: WORLD_H / 2 + 110, fuel: 74, lit: true });
  // a wall run the survivor built, holding the line by the fire
  state.walls.push({ x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 180, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 + 176, y: WORLD_H / 2 + 180, w: 56, h: 20, hp: 30 });
  // embers rising off the campfire
  for (let i = 0; i < 10; i++) {
    state.particles.push({ x: WORLD_W / 2 + 200 + ((i % 5) - 2) * 14, y: WORLD_H / 2 + 110 - 24 - i * 7, vx: 0, vy: -12, life: 1.5, maxLife: 1.5, color: '#ffb347', size: 3 });
  }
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
    // the fifth wolf is right on the survivor, mid-bite
    [WORLD_W / 2 - 64, WORLD_H / 2 + 44],
  ];
  spots.forEach(([x, y], i) => {
    state.wolves.push({ x, y, hp: 100, state: 'hunting', biteCd: 0, fleeTime: 0, howl: i === 0 ? 1 : 0, phase: 1.2, targetWall: null, dead: false });
  });
  state.wolves[4].biteCd = 1;
  // the bite just landed: damage floater, hurt flash, red vignette
  state.floaters.push({ x: WORLD_W / 2, y: WORLD_H / 2 - 40, text: '-12 HP', color: '#ff5a4e', life: 1.2, maxLife: 1.2 });
  state.player.hurtCd = 0.9;
  state.biteFlash = 0.28;
  state.banners.push({ text: 'Night falls', sub: 'Howls in the dark — the wolf packs are coming!', life: 99, maxLife: 99 });
  return state;
}

// Shot 3 — craft: the campfire going up, walls already built, and the
// survivor placing the next wall — the ghost, the cost floater, the menu
// row all agree on what is happening.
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
  state.craftChoice = 2; // the wall row, matching the ghost being placed
  // a lit campfire close by, two walls already raised, ghost showing the next wall
  state.campfires.push({ x: WORLD_W / 2 + 170, y: WORLD_H / 2 + 40, fuel: 90, lit: true });
  state.walls.push({ x: WORLD_W / 2 + 60, y: WORLD_H / 2 + 140, w: 56, h: 20, hp: 30 });
  state.walls.push({ x: WORLD_W / 2 + 4, y: WORLD_H / 2 + 140, w: 56, h: 20, hp: 30 });
  state.ghost = { kind: 'wall', x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 120, ok: true };
  // the wall's cost, paid as it goes up (a wall costs 3 wood) — below the
  // ghost, on plain grass, so it reads against the dark ground
  state.floaters.push({ x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 176, text: '-3 Wood', color: '#ffd27a', life: 1.2, maxLife: 1.2 });
  nearNode(state, 'tree', WORLD_W / 2 + 260, WORLD_H / 2 - 120, 2);
  return state;
}

// Shot 4 — dawn: survived, fire still burning, wolves retreating, the pack
// restocked — the win state, with the night count in the headline.
function shotDawn() {
  const state = baseShot();
  state.shot = 4;
  state.hour = 6.2;
  state.day = 2;
  state.mode = 'won';
  state.stats = { gathered: 14, crafted: 3, wolvesDrivenOff: 2, nightsSurvived: 1 };
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, 0);
  // the morning fire and the wall run, clear of the centred end-screen text
  state.campfires.push({ x: WORLD_W / 2 + 260, y: WORLD_H / 2 + 130, fuel: 41, lit: true });
  // embers still rising off the morning fire
  for (let i = 0; i < 6; i++) {
    state.particles.push({ x: WORLD_W / 2 + 260 + ((i % 3) - 1) * 16, y: WORLD_H / 2 + 130 - 24 - i * 7, vx: 0, vy: -12, life: 1.5, maxLife: 1.5, color: '#ffb347', size: 3 });
  }
  // a two-segment wall run the survivor built, holding the line
  state.walls.push({ x: WORLD_W / 2 + 200, y: WORLD_H / 2 + 220, w: 56, h: 20, hp: 22 });
  state.walls.push({ x: WORLD_W / 2 + 256, y: WORLD_H / 2 + 220, w: 56, h: 20, hp: 30 });
  state.inventory.wood = 8;
  state.inventory.stone = 4;
  state.inventory.berries = 5;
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
  if (n === 1) return shotDay();
  if (n === 2) return shotNight();
  if (n === 3) return shotCraft();
  if (n === 4) return shotDawn();
  return null;
}
