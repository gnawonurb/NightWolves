// state.js — creates the one shared game-state object every system reads
// and writes. Nothing here draws or updates; it only holds the facts.
import { makeRng } from './rng.js';

export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// One game hour lasts this many real seconds; a full day is 24 of them.
export const SECONDS_PER_HOUR = 10;
export const DAY_START_HOUR = 8; // the game opens at 08:00 on day 1
export const NIGHT_START_HOUR = 19; // dusk: wolves begin to stir
export const DAWN_HOUR = 6; // survive until 06:00 on day 2 and you win

export function createGameState(seed = 7) {
  return {
    seed,
    rng: makeRng(seed),
    mode: 'title', // title | playing | won | dead
    paused: false,
    shot: 0, // 0 = live game; 1..4 = staged screenshot scene
    frozen: false, // staged scenes stop the clock after setup
    time: 0, // real seconds elapsed in this run
    hour: DAY_START_HOUR, // 0..24 clock
    day: 1,
    nightAnnounced: false,
    dawnAnnounced: false,
    wolvesSpawnedTonight: 0,
    weather: { rain: 0, clouds: [] }, // rain 0..1, clouds drift by day
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2,
      vx: 0, vy: 0, speed: 175,
      facing: 1, // -1 left, 1 right (for the sprite flip)
      aimX: 1, aimY: 0, // last movement / mouse aim direction
      hp: 100, maxHp: 100,
      hunger: 100, maxHunger: 100,
      swing: 0, // attack swing timer 0..1
      swingCd: 0,
      hurtCd: 0, // brief invulnerability after a bite
      gatherCd: 0,
      bob: 0, // walk-cycle phase for the sprite
      moving: false,
    },
    inventory: {
      wood: 0, stone: 0, berries: 0, torch: 0,
    },
    campfires: [], // {x, y, fuel, lit}
    walls: [], // {x, y, w, h, hp}
    wolves: [], // {x, y, hp, state, biteCd, howl}
    nodes: [], // resource nodes {kind, x, y, amount, maxAmount}
    decor: [], // grass tufts, flowers, pebbles {kind, x, y, s}
    floaters: [], // floating "+1 Wood" texts {x, y, text, color, life}
    particles: [], // pickup / hit sparks {x, y, vx, vy, life, color, size}
    banners: [], // centre-screen announcements {text, sub, life, maxLife}
    craftMenu: false,
    craftChoice: 0, // selected recipe index while the menu is open
    ghost: null, // placement preview {kind, x, y, ok} or null
    biteFlash: 0, // red damage vignette strength (0..1), set by staged bite scenes
    torchTime: 0, // seconds of torch light left
    stats: { gathered: 0, crafted: 0, wolvesDrivenOff: 0, nightsSurvived: 0 },
    endReason: '',
    camera: { x: WORLD_W / 2, y: WORLD_H / 2 },
    mouse: { x: VIEW_W / 2, y: VIEW_H / 2, down: false, clicked: false },
    keys: {},
  };
}

export function isNight(state) {
  return state.hour >= NIGHT_START_HOUR || state.hour < DAWN_HOUR;
}

// 0 = full daylight, 1 = deepest night. Dusk and dawn blend smoothly.
export function darkness(state) {
  const h = state.hour;
  if (h >= 8 && h < 17) return 0;
  if (h >= 17 && h < 19) return (h - 17) / 2 * 0.85;
  if (h >= 19 || h < 5) return 0.85;
  if (h >= 5 && h < 6) return 0.85 * (1 - (h - 5));
  if (h >= 6 && h < 8) return 0;
  return 0;
}

export function clockText(state) {
  const h = Math.floor(state.hour) % 24;
  const m = Math.floor((state.hour % 1) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `Day ${state.day} · ${hh}:${mm}`;
}
