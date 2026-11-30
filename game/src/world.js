// world.js — builds the clearing: resource nodes, ground decoration and
// weather. The world is one fixed clearing ringed by pine forest.
import { WORLD_W, WORLD_H } from './state.js';

const NODE_KINDS = ['tree', 'tree', 'tree', 'rock', 'rock', 'bush', 'bush'];

export function generateWorld(state) {
  const rng = state.rng;
  const nodes = [];
  // A ring of pines frames the clearing; the middle stays open to walk.
  for (let i = 0; i < 90; i++) {
    const edge = rng.pick(['top', 'bottom', 'left', 'right']);
    let x, y;
    if (edge === 'top') { x = rng.range(40, WORLD_W - 40); y = rng.range(30, 170); }
    if (edge === 'bottom') { x = rng.range(40, WORLD_W - 40); y = rng.range(WORLD_H - 170, WORLD_H - 30); }
    if (edge === 'left') { x = rng.range(30, 170); y = rng.range(40, WORLD_H - 40); }
    if (edge === 'right') { x = rng.range(WORLD_W - 170, WORLD_W - 30); y = rng.range(40, WORLD_H - 40); }
    nodes.push({ kind: 'pine', x, y, amount: 0, maxAmount: 0, solid: true });
  }
  // Harvestable nodes scattered through the clearing, never on the spawn.
  for (let i = 0; i < 46; i++) {
    const kind = NODE_KINDS[i % NODE_KINDS.length];
    let x, y, tries = 0;
    do {
      x = rng.range(220, WORLD_W - 220);
      y = rng.range(220, WORLD_H - 220);
      tries++;
    } while (tries < 20 && Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) < 160);
    const amount = kind === 'tree' ? 3 : kind === 'rock' ? 3 : 4;
    nodes.push({ kind, x, y, amount, maxAmount: amount, solid: true });
  }
  state.nodes = nodes;

  const decor = [];
  for (let i = 0; i < 260; i++) {
    decor.push({
      kind: rng.pick(['grass', 'grass', 'grass', 'flower', 'pebble', 'mushroom']),
      x: rng.range(30, WORLD_W - 30),
      y: rng.range(30, WORLD_H - 30),
      s: rng.range(0.7, 1.4),
    });
  }
  state.decor = decor;

  state.weather.clouds = [];
  for (let i = 0; i < 7; i++) {
    state.weather.clouds.push({
      x: rng.range(0, WORLD_W), y: rng.range(60, 500),
      s: rng.range(0.8, 1.8), speed: rng.range(6, 14),
    });
  }
}

// A gentle rain shower rolls in some nights; it is mood, not a mechanic.
export function updateWeather(state, dt) {
  for (const c of state.weather.clouds) {
    c.x += c.speed * dt;
    if (c.x > WORLD_W + 200) c.x = -200;
  }
  const night = state.hour >= 19 || state.hour < 5;
  if (night && state.weather.rain === 0 && state.rng.next() < dt * 0.004) {
    state.weather.rain = 0.7; // a shower starts
  } else if (state.weather.rain > 0 && state.rng.next() < dt * 0.01) {
    state.weather.rain = Math.max(0, state.weather.rain - dt * 0.05); // it passes
  }
  if (!night) state.weather.rain = Math.max(0, state.weather.rain - dt * 0.05);
}
