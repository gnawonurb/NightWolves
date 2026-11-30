// player.js — the survivor: walking, gathering, eating and swinging the axe.
// Every action costs something: time, hunger, or a resource spent.
import { addItem, addFloater, burstParticles, eatBerry } from './inventory.js';
import { feedCampfire, nearestCampfire, placeGhost } from './crafting.js';

const GATHER_RANGE = 78;
const AXE_RANGE = 95;
const AXE_ARC = 1.1; // radians either side of the aim direction

export function nearestNode(state, maxDist = GATHER_RANGE) {
  let best = null; let bestD = maxDist;
  for (const n of state.nodes) {
    if (n.amount <= 0 || n.kind === 'pine') continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export function gather(state) {
  const p = state.player;
  if (p.gatherCd > 0) return;
  // A dead fire takes priority: E near it relights it with wood.
  const fire = nearestCampfire(state, p.x, p.y, 90);
  if (fire && !fire.lit) { feedCampfire(state); p.gatherCd = 0.35; return; }
  const node = nearestNode(state);
  if (!node) return;
  p.gatherCd = 0.35;
  node.amount -= 1;
  state.stats.gathered += 1;
  const kind = node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : 'berries';
  addItem(state, kind, 1);
  addFloater(state, node.x, node.y - 30, `+1 ${kind}`, kind === 'berries' ? '#ff8fb0' : '#ffd27a');
  burstParticles(state, node.x, node.y - 6, kind === 'tree' ? '#7ec850' : kind === 'rock' ? '#c8ccd2' : '#ff8fb0', 8);
  if (node.amount <= 0) addFloater(state, node.x, node.y - 52, node.kind === 'tree' ? 'Stump left' : node.kind === 'rock' ? 'Picked clean' : 'Bush bare', '#cfd6dd');
}

export function swingAxe(state) {
  const p = state.player;
  if (p.swingCd > 0) return;
  p.swing = 1;
  p.swingCd = 0.45;
  let hitAny = false;
  for (const w of state.wolves) {
    const dx = w.x - p.x; const dy = w.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > AXE_RANGE || d < 1) continue;
    const ang = Math.atan2(dy, dx);
    const aim = Math.atan2(p.aimY, p.aimX);
    let diff = Math.abs(ang - aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > AXE_ARC) continue;
    hitAny = true;
    w.hp -= 34;
    w.state = 'fleeing';
    w.fleeTime = 1.6;
    w.x += (dx / d) * 46; w.y += (dy / d) * 46; // knockback
    addFloater(state, w.x, w.y - 26, 'Hit!', '#ffe08a');
    burstParticles(state, w.x, w.y, '#ffe08a', 10);
    if (w.hp <= 0) {
      w.dead = true;
      state.stats.wolvesDrivenOff += 1;
      addFloater(state, w.x, w.y - 44, 'Wolf driven off!', '#ffe08a');
    }
  }
  if (!hitAny) burstParticles(state, p.x + p.aimX * 40, p.y + p.aimY * 40, '#ffffff', 3);
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const k = state.keys;
  let mx = 0; let my = 0;
  if (k['arrowleft'] || k['a']) mx -= 1;
  if (k['arrowright'] || k['d']) mx += 1;
  if (k['arrowup'] || k['w']) my -= 1;
  if (k['arrowdown'] || k['s']) my += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.aimX = mx; p.aimY = my;
    p.facing = mx !== 0 ? Math.sign(mx) : p.facing;
    p.bob += dt * 10;
  }
  p.vx = mx * p.speed; p.vy = my * p.speed;
  let nx = p.x + p.vx * dt;
  let ny = p.y + p.vy * dt;
  // Walls and solid nodes block the walk.
  for (const w of state.walls) {
    if (Math.abs(nx - w.x) < w.w / 2 + 14 && Math.abs(ny - w.y) < w.h / 2 + 14) {
      if (Math.abs(p.x - w.x) >= w.w / 2 + 14) nx = p.x;
      if (Math.abs(p.y - w.y) >= w.h / 2 + 14) ny = p.y;
    }
  }
  for (const n of state.nodes) {
    if (!n.solid) continue;
    const r = n.kind === 'pine' ? 20 : n.amount > 0 ? 22 : 12;
    const dx = nx - n.x; const dy = ny - n.y;
    const d = Math.hypot(dx, dy);
    if (d < r + 14 && d > 0.01) {
      nx = n.x + (dx / d) * (r + 14);
      ny = n.y + (dy / d) * (r + 14);
    }
  }
  p.x = Math.max(24, Math.min(2576, nx));
  p.y = Math.max(24, Math.min(1776, ny));

  p.gatherCd = Math.max(0, p.gatherCd - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.swing = Math.max(0, p.swing - dt * 3.2);

  // Hunger always drains; an empty belly starts eating health.
  p.hunger = Math.max(0, p.hunger - dt * 0.55);
  if (p.hunger <= 0) p.hp = Math.max(0, p.hp - dt * 2);
  // A lit campfire nearby warms and slowly heals; daylight heals a little too.
  const nearFire = state.campfires.some((f) => f.lit && Math.hypot(f.x - p.x, f.y - p.y) < 200);
  if (nearFire) p.hp = Math.min(p.maxHp, p.hp + dt * 1.6);
  else if (state.hour >= 8 && state.hour < 17 && p.hunger > 40) p.hp = Math.min(p.maxHp, p.hp + dt * 0.5);

  // Mouse click: gather if a node is near, else swing toward the click.
  if (state.mouse.clicked) {
    state.mouse.clicked = false;
    const wx = state.camera.x + (state.mouse.x - 640);
    const wy = state.camera.y + (state.mouse.y - 360);
    const dx = wx - p.x; const dy = wy - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.aimX = dx / d; p.aimY = dy / d;
    if (state.ghost) { placeGhost(state); return; }
    if (nearestNode(state)) gather(state);
    else swingAxe(state);
  }
}

// One key press, routed here by main.js.
export function handleKeyPress(state, key) {
  const p = state.player;
  if (state.mode !== 'playing' || state.paused) return;
  if (key === 'e') gather(state);
  else if (key === ' ') swingAxe(state);
  else if (key === 'f') eatBerry(state);
  else if (key === 'q') { state.craftMenu = !state.craftMenu; state.ghost = null; }
  else if (key === 'escape') { state.craftMenu = false; state.ghost = null; }
  else if (key === 'enter' && state.ghost) placeGhost(state);
}
