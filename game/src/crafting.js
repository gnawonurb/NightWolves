// crafting.js — turning gathered stock into answers for the night:
// a campfire (light wolves will not enter), a torch (light you carry),
// and wooden walls (something solid between you and the pack).
import { addItem, hasItems, spendItems, addFloater, burstParticles } from './inventory.js';

export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', key: '1',
    cost: { wood: 5, stone: 3 },
    desc: 'Light + safety. Wolves will not enter its glow. Burns about 90s — spend 1 wood to relight it, or it dies.',
  },
  {
    id: 'torch', name: 'Torch', key: '2',
    cost: { wood: 2 },
    desc: 'Portable light for 2 minutes. Wolves approach a torch-bearer slowly and keep their distance.',
  },
  {
    id: 'wall', name: 'Wooden Wall', key: '3',
    cost: { wood: 3 },
    desc: 'A solid plank wall. Blocks wolves until they chew through it (30 HP). Place it in your path.',
  },
];

export const CAMPFIRE_RADIUS = 230; // lit ground wolves refuse to enter
export const CAMPFIRE_BURN_SECONDS = 25; // one wood per this many seconds
export const TORCH_RADIUS = 190; // v4: wider torch glow so the night shot reads at thumbnail size
export const TORCH_SECONDS = 120;

export function nearestCampfire(state, x, y, maxDist = 90) {
  let best = null; let bestD = maxDist;
  for (const f of state.campfires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}

export function tryCraft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (!hasItems(state, recipe.cost)) {
    addFloater(state, state.player.x, state.player.y - 34, 'Not enough resources', '#ff6b6b');
    return false;
  }
  if (recipeId === 'torch') {
    spendItems(state, recipe.cost);
    state.inventory.torch += 1;
    state.torchTime = TORCH_SECONDS;
    state.stats.crafted += 1;
    addFloater(state, state.player.x, state.player.y - 34, 'Torch lit!', '#ffb347');
    burstParticles(state, state.player.x, state.player.y - 10, '#ffb347', 12);
    return true;
  }
  // Campfire and wall need a spot: open the placement ghost.
  const p = state.player;
  const gx = p.x + p.aimX * 70;
  const gy = p.y + p.aimY * 70;
  state.ghost = { kind: recipeId, x: gx, y: gy, ok: canPlace(state, recipeId, gx, gy) };
  state.craftMenu = false;
  return true;
}

export function canPlace(state, kind, x, y) {
  if (x < 60 || y < 60 || x > 2540 || y > 1740) return false;
  for (const n of state.nodes) {
    if (n.amount > 0 && Math.hypot(n.x - x, n.y - y) < 46) return false;
  }
  for (const f of state.campfires) {
    if (Math.hypot(f.x - x, f.y - y) < 70) return false;
  }
  for (const w of state.walls) {
    if (Math.abs(w.x - x) < 60 && Math.abs(w.y - y) < 60) return false;
  }
  return true;
}

export function placeGhost(state) {
  const g = state.ghost;
  if (!g) return false;
  const recipe = RECIPES.find((r) => r.id === g.kind);
  if (!g.ok || !hasItems(state, recipe.cost)) return false;
  spendItems(state, recipe.cost);
  if (g.kind === 'campfire') {
    state.campfires.push({ x: g.x, y: g.y, fuel: 90, lit: true });
    addFloater(state, g.x, g.y - 30, 'Campfire built!', '#ffb347');
    burstParticles(state, g.x, g.y, '#ff9d2e', 18);
  } else {
    state.walls.push({ x: g.x, y: g.y, w: 56, h: 20, hp: 30 });
    addFloater(state, g.x, g.y - 30, 'Wall raised!', '#c98f4e');
    burstParticles(state, g.x, g.y, '#c98f4e', 10);
  }
  state.stats.crafted += 1;
  state.ghost = null;
  return true;
}

// A lit campfire eats its own fuel; an empty one goes dark until fed.
export function updateCampfires(state, dt) {
  for (const f of state.campfires) {
    if (!f.lit) continue;
    f.fuel -= dt;
    if (f.fuel <= 0) {
      f.lit = false;
      addFloater(state, f.x, f.y - 30, 'The fire died…', '#9aa3ad');
    }
  }
  // Feeding the fire is a choice: wood spent here is wood not spent on walls.
  if (state.torchTime > 0) state.torchTime -= dt;
}

export function feedCampfire(state) {
  const f = nearestCampfire(state, state.player.x, state.player.y, 90);
  if (!f || f.lit) return false;
  if (state.inventory.wood <= 0) {
    addFloater(state, state.player.x, state.player.y - 34, 'Need wood to relight', '#ff6b6b');
    return false;
  }
  state.inventory.wood -= 1;
  f.lit = true;
  f.fuel = 90;
  addFloater(state, f.x, f.y - 30, 'Fire relit!', '#ffb347');
  burstParticles(state, f.x, f.y - 8, '#ff9d2e', 14);
  return true;
}
