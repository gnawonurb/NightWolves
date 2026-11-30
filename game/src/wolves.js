// wolves.js — the night threat: packs that spawn at dusk, circle the
// campfire's glow, chew through walls, and hunt the survivor until dawn.
import { CAMPFIRE_RADIUS } from './crafting.js';
import { WORLD_W, WORLD_H } from './state.js';
import { addFloater, burstParticles } from './inventory.js';

const WOLF_SPEED = 148;
const BITE_DAMAGE = 12;
const PACK_SIZE = 4;

export function spawnPack(state, count = PACK_SIZE) {
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const a = state.rng.next() * Math.PI * 2;
    const d = 520 + state.rng.next() * 220;
    const x = Math.max(50, Math.min(WORLD_W - 50, p.x + Math.cos(a) * d));
    const y = Math.max(50, Math.min(WORLD_H - 50, p.y + Math.sin(a) * d));
    state.wolves.push({
      x, y, hp: 100, state: 'hunting', biteCd: 0,
      fleeTime: 0, howl: 0.6 + state.rng.next() * 0.8,
      phase: state.rng.next() * Math.PI * 2,
      targetWall: null, dead: false,
    });
  }
  state.wolvesSpawnedTonight += count;
}

export function updateWolves(state, dt) {
  const p = state.player;
  const litFires = state.campfires.filter((f) => f.lit);
  for (const w of state.wolves) {
    if (w.dead) continue;
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.phase += dt * 6;
    if (w.howl > 0) w.howl -= dt;

    if (w.state === 'fleeing') {
      w.fleeTime -= dt;
      const dx = w.x - p.x; const dy = w.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * WOLF_SPEED * 1.15 * dt;
      w.y += (dy / d) * WOLF_SPEED * 1.15 * dt;
      if (w.fleeTime <= 0) w.state = 'hunting';
      continue;
    }
    if (w.state === 'retreating') {
      // Dawn: the pack gives up and melts into the treeline.
      const dx = w.x - WORLD_W / 2; const dy = w.y - WORLD_H / 2;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * WOLF_SPEED * 1.3 * dt;
      w.y += (dy / d) * WOLF_SPEED * 1.3 * dt;
      if (Math.hypot(w.x - WORLD_W / 2, w.y - WORLD_H / 2) > 1300) w.dead = true;
      continue;
    }

    // Hunting: run at the survivor, but never into a campfire's glow.
    let tx = p.x; let ty = p.y;
    let speed = WOLF_SPEED;
    for (const f of litFires) {
      if (Math.hypot(w.x - f.x, w.y - f.y) < CAMPFIRE_RADIUS) {
        // Circle the glow's edge, waiting for the fire to die.
        const a = Math.atan2(w.y - f.y, w.x - f.x) + dt * 0.5;
        tx = f.x + Math.cos(a) * (CAMPFIRE_RADIUS + 12);
        ty = f.y + Math.sin(a) * (CAMPFIRE_RADIUS + 12);
        speed = WOLF_SPEED * 0.55;
        break;
      }
    }
    // A lit torch slows the approach: wolves keep their distance.
    const distToPlayer = Math.hypot(p.x - w.x, p.y - w.y);
    if (state.torchTime > 0 && distToPlayer < 160) speed *= 0.55;

    const dx = tx - w.x; const dy = ty - w.y;
    const d = Math.hypot(dx, dy) || 1;
    let stepX = (dx / d) * speed * dt;
    let stepY = (dy / d) * speed * dt;

    // Walls block the path; a blocked wolf chews the wall instead.
    for (const wall of state.walls) {
      const nx = w.x + stepX; const ny = w.y + stepY;
      if (Math.abs(nx - wall.x) < wall.w / 2 + 12 && Math.abs(ny - wall.y) < wall.h / 2 + 12) {
        w.targetWall = wall;
        if (w.biteCd <= 0) {
          w.biteCd = 0.9;
          wall.hp -= 8;
          burstParticles(state, wall.x, wall.y - 8, '#c98f4e', 5);
          addFloater(state, wall.x, wall.y - 24, 'Wall ' + Math.max(0, wall.hp) + ' HP', '#e8b06a');
          if (wall.hp <= 0) {
            state.walls = state.walls.filter((x) => x !== wall);
            addFloater(state, wall.x, wall.y - 24, 'Wall broken!', '#ff6b6b');
          }
        }
        stepX = 0; stepY = 0;
        break;
      }
    }
    w.x = Math.max(30, Math.min(WORLD_W - 30, w.x + stepX));
    w.y = Math.max(30, Math.min(WORLD_H - 30, w.y + stepY));

    // A bite lands only up close, and only once a second per wolf.
    if (distToPlayer < 34 && w.biteCd <= 0 && p.hurtCd <= 0) {
      w.biteCd = 1.0;
      p.hurtCd = 0.8;
      p.hp = Math.max(0, p.hp - BITE_DAMAGE);
      addFloater(state, p.x, p.y - 40, `-${BITE_DAMAGE} HP`, '#ff6b6b');
      burstParticles(state, p.x, p.y - 6, '#ff6b6b', 10);
      if (p.hp <= 0) {
        state.mode = 'dead';
        state.endReason = 'The wolves got you just before dawn.';
      }
    }
  }
  state.wolves = state.wolves.filter((w) => !w.dead);
}

// Nightfall announcement + the first pack; later packs join each hour.
export function maybeSpawnWolves(state) {
  const h = state.hour;
  if (h >= 19 && !state.nightAnnounced) {
    state.nightAnnounced = true;
    state.banners.push({ text: 'Night falls', sub: 'Howls in the dark — the wolf packs are coming!', life: 3.5, maxLife: 3.5 });
    spawnPack(state, PACK_SIZE);
  }
  if (state.nightAnnounced && h >= 22 && state.wolvesSpawnedTonight < 8) {
    spawnPack(state, PACK_SIZE);
    state.banners.push({ text: 'More howls…', sub: 'A second pack joins the hunt.', life: 3, maxLife: 3 });
  }
}

export function retreatWolves(state) {
  for (const w of state.wolves) w.state = 'retreating';
  state.stats.nightsSurvived += 1;
}
