// inventory.js — the survivor's pack: six slots, four resources, and the
// trade-offs between them (eat a berry now, or save it for later).
export const SLOT_ORDER = ['wood', 'stone', 'berries', 'torch'];
export const SLOT_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  torch: 'Torch',
};
export const SLOT_COLORS = {
  wood: '#b07a3f',
  stone: '#9aa3ad',
  berries: '#d84a6e',
  torch: '#ffb347',
};

export function addItem(state, kind, n = 1) {
  state.inventory[kind] = (state.inventory[kind] ?? 0) + n;
}

export function hasItems(state, cost) {
  return Object.entries(cost).every(([k, v]) => (state.inventory[k] ?? 0) >= v);
}

export function spendItems(state, cost) {
  for (const [k, v] of Object.entries(cost)) state.inventory[k] -= v;
}

export function eatBerry(state) {
  if (state.inventory.berries <= 0) return false;
  if (state.player.hunger >= state.player.maxHunger && state.player.hp >= state.player.maxHp) return false;
  state.inventory.berries -= 1;
  state.player.hunger = Math.min(state.player.maxHunger, state.player.hunger + 30);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
  addFloater(state, state.player.x, state.player.y - 34, '+30 hunger', '#ff8fb0');
  return true;
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
}

export function burstParticles(state, x, y, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = state.rng.next() * Math.PI * 2;
    const sp = 40 + state.rng.next() * 90;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + state.rng.next() * 0.3, maxLife: 0.8,
      color, size: 2 + state.rng.next() * 3,
    });
  }
}
