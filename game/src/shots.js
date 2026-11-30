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

// Shot 1 — day: gathering wood and berries in a bright clearing.
function shotDay() {
  const state = baseShot();
  state.shot = 1;
  state.hour = 10.5;
  state.day = 1;
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, 0.2);
  nearNode(state, 'tree', WORLD_W / 2 + 90, WORLD_H / 2 - 10, 3);
  nearNode(state, 'bush', WORLD_W / 2 - 130, WORLD_H / 2 + 70, 4);
  nearNode(state, 'rock', WORLD_W / 2 + 190, WORLD_H / 2 + 110, 2);
  state.inventory.wood = 4;
  state.inventory.berries = 2;
  state.player.hp = 100;
  state.player.hunger = 92;
  state.floaters.push({ x: WORLD_W / 2 + 90, y: WORLD_H / 2 - 44, text: '+1 Wood', color: '#ffd27a', life: 1.2, maxLife: 1.2 });
  state.banners.push({ text: 'Day 1 — gather while it lasts', sub: '', life: 99, maxLife: 99 });
  return state;
}

// Shot 2 — night: wolves closing in, torch lit, campfire glowing.
function shotNight() {
  const state = baseShot();
  state.shot = 2;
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
    [WORLD_W / 2 - 260, WORLD_H / 2 - 120],
    [WORLD_W / 2 - 190, WORLD_H / 2 + 150],
    [WORLD_W / 2 + 300, WORLD_H / 2 - 60],
    [WORLD_W / 2 + 230, WORLD_H / 2 + 190],
  ];
  for (const [x, y] of spots) {
    state.wolves.push({ x, y, hp: 100, state: 'hunting', biteCd: 0, fleeTime: 0, howl: 0, phase: 1.2, targetWall: null, dead: false });
  }
  state.banners.push({ text: 'Night falls', sub: 'Howls in the dark — the wolf packs are coming!', life: 99, maxLife: 99 });
  return state;
}

// Shot 3 — craft: the campfire going up, costs on screen.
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
  // a campfire mid-build beside the survivor, ghost showing the next wall
  state.campfires.push({ x: WORLD_W / 2 + 280, y: WORLD_H / 2 + 40, fuel: 90, lit: true });
  state.ghost = { kind: 'wall', x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 120, ok: true };
  nearNode(state, 'tree', WORLD_W / 2 + 260, WORLD_H / 2 - 120, 2);
  return state;
}

// Shot 4 — dawn: survived, fire still burning, wolves retreating.
function shotDawn() {
  const state = baseShot();
  state.shot = 4;
  state.hour = 6.2;
  state.day = 2;
  state.mode = 'won';
  state.stats = { gathered: 14, crafted: 3, wolvesDrivenOff: 2, nightsSurvived: 1 };
  putPlayer(state, WORLD_W / 2, WORLD_H / 2, 1, 0);
  state.campfires.push({ x: WORLD_W / 2 + 120, y: WORLD_H / 2 + 50, fuel: 41, lit: true });
  state.walls.push({ x: WORLD_W / 2 - 140, y: WORLD_H / 2 + 60, w: 56, h: 20, hp: 22 });
  state.inventory.wood = 3;
  state.inventory.stone = 1;
  state.inventory.berries = 1;
  state.player.hp = 64;
  state.player.hunger = 38;
  state.wolves = [];
  const spots = [
    [WORLD_W / 2 - 380, WORLD_H / 2 - 160],
    [WORLD_W / 2 - 300, WORLD_H / 2 + 180],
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
