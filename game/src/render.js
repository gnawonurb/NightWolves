// render.js — everything the eye sees: the clearing, its creatures, the
// firelight and the dark. The camera follows the survivor and always
// leaves room to see danger coming.
import { VIEW_W, VIEW_H, darkness, isNight } from './state.js';
import { CAMPFIRE_RADIUS, TORCH_RADIUS } from './crafting.js';

function clampCam(state) {
  const c = state.camera;
  c.x = Math.max(VIEW_W / 2 - 120, Math.min(2600 - VIEW_W / 2 + 120, state.player.x));
  c.y = Math.max(VIEW_H / 2 - 120, Math.min(1800 - VIEW_H / 2 + 120, state.player.y));
}

export function render(state, ctx) {
  const cam = state.camera;
  clampCam(state);
  const ox = cam.x - VIEW_W / 2;
  const oy = cam.y - VIEW_H / 2;
  const dark = darkness(state);
  const night = isNight(state);

  // --- ground: a meadow that cools blue as night falls ---
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (dark < 0.3) { g.addColorStop(0, '#7fae5a'); g.addColorStop(1, '#5d9148'); }
  else if (dark < 0.7) { g.addColorStop(0, '#5d7f56'); g.addColorStop(1, '#46603f'); }
  else { g.addColorStop(0, '#2c3d4e'); g.addColorStop(1, '#22303f'); }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // mown clearing circle where the survivor woke up
  ctx.fillStyle = dark < 0.5 ? '#8fb96a' : '#33465a';
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2 + (1300 - cam.x), VIEW_H / 2 + (900 - cam.y), 260, 190, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(-ox, -oy);

  // ground decoration, sorted with everything else by y for depth
  for (const d of state.decor) {
    if (d.x < ox - 40 || d.x > ox + VIEW_W + 40 || d.y < oy - 40 || d.y > oy + VIEW_H + 40) continue;
    drawDecor(ctx, d, dark);
  }

  const drawables = [];
  for (const n of state.nodes) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, dark) });
  for (const f of state.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(ctx, f, state) });
  for (const w of state.walls) drawables.push({ y: w.y, draw: () => drawWall(ctx, w) });
  if (state.ghost) drawables.push({ y: state.ghost.y, draw: () => drawGhost(ctx, state.ghost) });
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, state) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // floating "+1 Wood" texts and sparks
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / f.maxLife + 0.3);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // --- clouds drift over the day; rain streaks the night ---
  if (dark < 0.6) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const c of state.weather.clouds) {
      const sx = c.x - ox; const sy = c.y - oy;
      if (sx < -260 || sx > VIEW_W + 260 || sy < -80 || sy > VIEW_H + 80) continue;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 90 * c.s, 26 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 60 * c.s, sy + 8, 60 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.weather.rain > 0) {
    ctx.strokeStyle = `rgba(180,200,230,${0.35 * state.weather.rain})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const rx = (i * 197 + state.time * 900) % (VIEW_W + 40) - 20;
      const ry = (i * 131 + state.time * 1400) % (VIEW_H + 40) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
  }

  // --- night: darkness, then pools of firelight punched through it ---
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(8,12,34,${dark * 0.82})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [];
    for (const f of state.campfires) {
      if (f.lit) lights.push({ x: f.x - ox, y: f.y - oy, r: CAMPFIRE_RADIUS, a: 0.62 });
    }
    if (state.torchTime > 0) {
      lights.push({ x: state.player.x - ox, y: state.player.y - oy, r: TORCH_RADIUS, a: 0.5 });
    }
    // the moon lends a little light at the screen's centre
    lights.push({ x: VIEW_W / 2, y: VIEW_H / 2, r: 320, a: 0.04 });
    for (const L of lights) {
      const grad = ctx.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r);
      grad.addColorStop(0, `rgba(255,170,60,${L.a})`);
      grad.addColorStop(0.6, `rgba(255,140,40,${L.a * 0.45})`);
      grad.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // stars and fireflies
    if (night) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 70; i++) {
        const sx = (i * 173 + 41) % VIEW_W;
        const sy = (i * 97 + 13) % 300;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.5 + i));
        ctx.globalAlpha = tw * 0.7;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#cfe86a';
      for (let i = 0; i < 14; i++) {
        const fx = (Math.sin(state.time * 0.7 + i * 2.4) * 160 + state.player.x - ox + i * 89) % VIEW_W;
        const fy = (Math.cos(state.time * 0.5 + i * 1.7) * 110 + state.player.y - oy + i * 53) % VIEW_H;
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 2 + i));
        ctx.beginPath(); ctx.arc((fx + VIEW_W) % VIEW_W, (fy + VIEW_H) % VIEW_H, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // the moon: a pale disc with a halo and craters, the night's memory hook
      // (left of the clock panel, clear of every HUD panel)
      const mx = 430; const my = 112;
      const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 95);
      glow.addColorStop(0, 'rgba(235,240,255,0.30)');
      glow.addColorStop(1, 'rgba(235,240,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(mx, my, 95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9edf6';
      ctx.beginPath(); ctx.arc(mx, my, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,170,195,0.55)';
      ctx.beginPath(); ctx.arc(mx - 9, my - 6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 10, my + 8, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 4, my - 13, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --- red edge arrows point at wolves still off screen ---
  if (state.mode === 'playing') {
    for (const w of state.wolves) {
      const sx = w.x - ox; const sy = w.y - oy;
      if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
      const cx = Math.max(30, Math.min(VIEW_W - 30, sx));
      const cy = Math.max(30, Math.min(VIEW_H - 30, sy));
      const ang = Math.atan2(sy - cy, sx - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐺', cx, cy + 26);
    }
  }
}

function drawDecor(ctx, d, dark) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(d.s, d.s);
  if (d.kind === 'grass') {
    ctx.strokeStyle = dark < 0.5 ? '#4c7a3a' : '#2c4a3f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-4, -10);
    ctx.moveTo(3, 0); ctx.lineTo(2, -12);
    ctx.moveTo(6, 0); ctx.lineTo(9, -8);
    ctx.stroke();
  } else if (d.kind === 'flower') {
    ctx.fillStyle = dark < 0.5 ? '#e86a9a' : '#7a4a62';
    ctx.beginPath(); ctx.arc(0, -6, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(0, -6, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4c7a3a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.stroke();
  } else if (d.kind === 'pebble') {
    ctx.fillStyle = dark < 0.5 ? '#8b939c' : '#4a5560';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  } else { // mushroom
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath(); ctx.arc(0, -4, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(-2, -4, 4, 6);
  }
  ctx.restore();
}

function drawNode(ctx, n, dark) {
  ctx.save();
  ctx.translate(n.x, n.y);
  if (n.kind === 'pine') {
    ctx.fillStyle = dark < 0.5 ? '#2f5d2a' : '#1d3a24';
    ctx.beginPath();
    ctx.moveTo(0, -58); ctx.lineTo(-26, -14); ctx.lineTo(26, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -44); ctx.lineTo(-30, 4); ctx.lineTo(30, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-5, 2, 10, 14);
  } else if (n.kind === 'tree') {
    if (n.amount <= 0) { // stump
      ctx.fillStyle = '#8a6a45';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath(); ctx.ellipse(0, -2, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(-5, -6, 10, 18);
      ctx.fillStyle = dark < 0.5 ? '#4d8a3f' : '#2c5230';
      ctx.beginPath(); ctx.arc(-10, -22, 18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -26, 20, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -38, 18, 0, Math.PI * 2); ctx.fill();
      // apples mark a living tree
      ctx.fillStyle = '#e84a5f';
      ctx.beginPath(); ctx.arc(-14, -18, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -22, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (n.kind === 'rock') {
    ctx.fillStyle = dark < 0.5 ? '#8f979e' : '#565e66';
    ctx.beginPath();
    ctx.moveTo(-20, 6); ctx.lineTo(-14, -14); ctx.lineTo(4, -20); ctx.lineTo(20, -6); ctx.lineTo(16, 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark < 0.5 ? '#aab2b9' : '#6a727a';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(4, -20); ctx.lineTo(12, -10); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
    if (n.amount <= 0) { ctx.globalAlpha = 0.45; }
  } else if (n.kind === 'bush') {
    ctx.fillStyle = dark < 0.5 ? '#3f7a34' : '#26492a';
    ctx.beginPath(); ctx.arc(-10, -6, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -14, 13, 0, Math.PI * 2); ctx.fill();
    if (n.amount > 0) {
      ctx.fillStyle = '#d84a6e';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(-14 + i * 9, -10 - (i % 2) * 6, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // remaining yield pips above a harvestable node
  if (n.amount > 0 && n.kind !== 'pine') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < n.amount; i++) {
      ctx.beginPath(); ctx.arc(-12 + i * 12, -52, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCampfire(ctx, f, state) {
  ctx.save();
  ctx.translate(f.x, f.y);
  // stone ring
  ctx.fillStyle = '#7d838a';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 20, Math.sin(a) * 10, 5, 0, Math.PI * 2); ctx.fill();
  }
  // crossed logs
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(12, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(-12, -4); ctx.stroke();
  if (f.lit) {
    const flick = 1 + Math.sin(state.time * 9 + f.x) * 0.15 + Math.sin(state.time * 23) * 0.08;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -34 * flick);
    ctx.quadraticCurveTo(12, -12, 8, 0);
    ctx.quadraticCurveTo(0, 6, -8, 0);
    ctx.quadraticCurveTo(-12, -12, 0, -34 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(0, -20 * flick);
    ctx.quadraticCurveTo(7, -6, 4, 2);
    ctx.quadraticCurveTo(0, 5, -4, 2);
    ctx.quadraticCurveTo(-7, -6, 0, -20 * flick);
    ctx.fill();
    // fuel pips
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🔥 ${Math.ceil(f.fuel)}s`, 0, -44);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('dead fire — press E with wood to relight', 0, -44);
  }
  ctx.restore();
}

function drawGhost(ctx, g) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.globalAlpha = 0.75;
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = g.ok ? '#ffe9b0' : '#ff6b6b';
  ctx.lineWidth = 3;
  if (g.kind === 'campfire') {
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = g.ok ? 'rgba(255,157,46,0.35)' : 'rgba(255,107,107,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeRect(-28, -10, 56, 20);
    ctx.fillStyle = g.ok ? 'rgba(201,154,94,0.4)' : 'rgba(255,107,107,0.25)';
    ctx.fillRect(-28, -10, 56, 20);
  }
  ctx.restore();
}

function drawWall(ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = '#a87c46';
  ctx.fillRect(-w.w / 2, -w.h / 2, w.w, w.h);
  ctx.fillStyle = '#c99a5e';
  ctx.fillRect(-w.w / 2, -w.h / 2, w.w, 5);
  ctx.strokeStyle = '#7a5a30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w.w / 2 + 14, -w.h / 2); ctx.lineTo(-w.w / 2 + 14, w.h / 2);
  ctx.moveTo(w.w / 2 - 14, -w.h / 2); ctx.lineTo(w.w / 2 - 14, w.h / 2);
  ctx.stroke();
  ctx.restore();
}

function drawWolf(ctx, w, state) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const dx = state.player.x - w.x;
  const face = dx >= 0 ? 1 : -1;
  ctx.scale(face, 1);
  const run = Math.sin(w.phase) * 3;
  // at night the pack must read as a threat, not melt into the dark:
  // a lighter slate body with a moonlit rim and glowing red eyes
  const night = isNight(state);
  const body = w.state === 'retreating' ? '#5a5f6b' : (night ? '#707684' : '#4a4f5e');
  // tail
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-20, -6); ctx.quadraticCurveTo(-30, -12 + run, -28, -2); ctx.stroke();
  // body
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -8, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.strokeStyle = 'rgba(190,205,235,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, -8, 24, 11, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // legs
  ctx.strokeStyle = '#3a3f4c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, 0); ctx.lineTo(-14 + run, 8);
  ctx.moveTo(14, 0); ctx.lineTo(14 - run, 8);
  ctx.moveTo(-6, 0); ctx.lineTo(-6 - run, 8);
  ctx.moveTo(6, 0); ctx.lineTo(6 + run, 8);
  ctx.stroke();
  // head + ears
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(22, -16, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(17, -34); ctx.lineTo(21, -25); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -25); ctx.lineTo(28, -34); ctx.lineTo(31, -24); ctx.closePath(); ctx.fill();
  // snout + eye (glowing red at night, amber by day)
  ctx.fillStyle = '#33373f';
  ctx.beginPath(); ctx.ellipse(32, -13, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  if (isNight(state)) {
    ctx.fillStyle = 'rgba(255,74,61,0.35)';
    ctx.beginPath(); ctx.arc(24, -19, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4a3d';
    ctx.beginPath(); ctx.arc(24, -19, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(24, -19, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // howl cue while the pack announces itself
  if (w.howl > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Awooo!', 0, -44);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  const bobY = p.moving ? Math.abs(Math.sin(p.bob)) * -2 : 0;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 10, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bobY);
  // legs
  const step = p.moving ? Math.sin(p.bob) * 4 : 0;
  ctx.strokeStyle = '#3b4a6b';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-4 + step, 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(4 - step, 10); ctx.stroke();
  // tunic
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.roundRect(-11, -14, 22, 16, 5); ctx.fill();
  ctx.fillStyle = '#8f5a35';
  ctx.fillRect(-11, -14, 22, 4);
  // head + hood
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(0, -20, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath(); ctx.arc(0, -22, 10, Math.PI, 0); ctx.fill();
  // eyes look where the survivor aims
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.aimX * 2 - 3, -20, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.aimX * 2 + 3, -20, 1.4, 0, Math.PI * 2); ctx.fill();
  // torch in hand when lit
  if (state.torchTime > 0) {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, -8); ctx.lineTo(18, -20); ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(19, -23, 5 + Math.sin(state.time * 10) * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // axe swing arc
  if (p.swing > 0) {
    const ang = Math.atan2(p.aimY, p.aimX);
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = `rgba(255,224,138,${p.swing})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 42, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(42 * Math.cos((1 - p.swing) * 1.6 - 0.8), 42 * Math.sin((1 - p.swing) * 1.6 - 0.8), 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // hurt flash
  if (p.hurtCd > 0.5) {
    ctx.fillStyle = 'rgba(255,60,60,0.35)';
    ctx.beginPath(); ctx.arc(0, -10, 18, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // gather prompt above the nearest node
  if (state.mode === 'playing') {
    const node = nearestNodeForPrompt(state);
    if (node) {
      ctx.save();
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,26,20,0.75)';
      const label = `Press E — gather ${node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : 'berries'}`;
      const w = ctx.measureText(label).width + 16;
      ctx.beginPath(); ctx.roundRect(node.x - w / 2, node.y - 78, w, 22, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(label, node.x, node.y - 63);
      ctx.restore();
    }
  }
}

function nearestNodeForPrompt(state) {
  let best = null; let bestD = 78;
  for (const n of state.nodes) {
    if (n.amount <= 0 || n.kind === 'pine') continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}
