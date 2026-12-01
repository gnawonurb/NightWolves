// main.js — Night Wolves: boots the game, runs the loop, wires input, and
// advances the day-night clock that the whole survival game turns on.
import { createGameState, VIEW_W, VIEW_H, SECONDS_PER_HOUR, DAY_START_HOUR, DAWN_HOUR, isNight } from './state.js';
import { generateWorld, updateWeather } from './world.js';
import { updatePlayer, handleKeyPress } from './player.js';
import { updateWolves, maybeSpawnWolves, retreatWolves } from './wolves.js';
import { updateCampfires, RECIPES, tryCraft, placeGhost, canPlace } from './crafting.js';
import { render } from './render.js';
import { drawHUD, drawTitle, drawEnd } from './hud.js';
import { applyShot } from './shots.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

let state;
const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || 0);
if (shotParam >= 1 && shotParam <= 4) {
  state = applyShot(shotParam);
  // Let the staged scene settle for a few frames (flicker, floaters) then hold.
  state.time = 1.2;
} else {
  state = createGameState(7);
  generateWorld(state);
}
window.__nightWolves = state; // the play-test harness reads state from here

function resetGame() {
  const seed = (Math.random() * 1e9) | 0;
  state = createGameState(seed);
  generateWorld(state);
  state.mode = 'playing';
  window.__nightWolves = state;
  announce('A new day begins. Gather wood, stone and berries before dusk.');
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startGame() {
  if (state.mode !== 'title') return;
  ensureAudio();
  state.mode = 'playing';
  announce('Night Wolves: gather by day, survive the wolves at night.');
}

function update(dt) {
  if (state.mode !== 'playing' || state.paused || state.frozen) return;
  state.time += dt;
  state.hour += dt / SECONDS_PER_HOUR;
  if (state.hour >= 24) { state.hour -= 24; state.day += 1; }

  updateWeather(state, dt);
  updatePlayer(state, dt);
  updateWolves(state, dt);
  updateCampfires(state, dt);
  maybeSpawnWolves(state);

  // Dawn of day 2: the night is survived.
  if (state.day === 2 && state.hour >= DAWN_HOUR && !state.dawnAnnounced) {
    state.dawnAnnounced = true;
    retreatWolves(state);
    state.mode = 'won';
    state.endReason = '';
    sfx.win();
    announce('Dawn breaks. You survived the night!');
  }
  // A howl when the first pack arrives.
  if (state.nightAnnounced && state.wolves.length > 0 && state.wolves[0].howl > 0) sfx.howl();

  // Floaters, particles and banners age out.
  for (const f of state.floaters) { f.life -= dt; f.y -= 22 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const pt of state.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const b of state.banners) b.life -= dt;
  state.banners = state.banners.filter((b) => b.life > 0);

  // The placement ghost follows the survivor's aim.
  if (state.ghost) {
    const p = state.player;
    state.ghost.x = p.x + p.aimX * 70;
    state.ghost.y = p.y + p.aimY * 70;
    state.ghost.ok = canPlace(state, state.ghost.kind, state.ghost.x, state.ghost.y);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  update(dt);
  render(state, ctx);
  if (state.mode === 'title') drawTitle(state, ctx);
  else {
    drawHUD(state, ctx);
    if (state.mode === 'won' || state.mode === 'dead') drawEnd(state, ctx);
  }
  requestAnimationFrame(frame);
}
frame.last = performance.now();
requestAnimationFrame(frame);

// --- input ---
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  ensureAudio();
  if (state.mode === 'title' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if ((state.mode === 'won' || state.mode === 'dead') && key === 'r') { resetGame(); return; }
  if (key === 'p' && state.mode === 'playing') { state.paused = !state.paused; return; }
  if (key === 'm') { toggleMute(); return; }
  if (state.craftMenu && ['1', '2', '3'].includes(key)) {
    const recipe = RECIPES[Number(key) - 1];
    state.craftChoice = Number(key) - 1;
    if (tryCraft(state, recipe.id)) sfx.craft();
    return;
  }
  if (state.craftMenu && (key === 'arrowup' || key === 'arrowdown')) {
    state.craftChoice = (state.craftChoice + (key === 'arrowdown' ? 1 : RECIPES.length - 1)) % RECIPES.length;
    return;
  }
  state.keys[key] = true;
  if (!e.repeat) handleKeyPress(state, key);
});
window.addEventListener('keyup', (e) => { state.keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  state.mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
  state.mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
});
canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  const r = canvas.getBoundingClientRect();
  state.mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
  state.mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
  if (state.mode === 'title') { startGame(); return; }
  if (state.mode === 'won' || state.mode === 'dead') return;
  // Clicking a craft-menu row crafts it.
  if (state.craftMenu) {
    const mx = state.mouse.x; const my = state.mouse.y;
    const w = 500; const h = 34 + RECIPES.length * 72;
    const x = 30; const y = VIEW_H / 2 - h / 2;
    for (let i = 0; i < RECIPES.length; i++) {
      const ry = y + 38 + i * 72;
      if (mx > x + 10 && mx < x + w - 10 && my > ry && my < ry + 64) {
        state.craftChoice = i;
        if (tryCraft(state, RECIPES[i].id)) sfx.craft();
        return;
      }
    }
    state.craftMenu = false;
    return;
  }
  state.mouse.clicked = true;
});
