// hud.js — the survivor's readouts, drawn in the same hand-painted art as
// the world: health and hunger bars, the day clock, the pack, the craft
// menu, and the title and end screens.
import { VIEW_W, VIEW_H, clockText, isNight, darkness } from './state.js';
import { RECIPES } from './crafting.js';
import { SLOT_ORDER, SLOT_LABELS, SLOT_COLORS, hasItems } from './inventory.js';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(18,24,20,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2, 5); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 5);
}

export function drawHUD(state, ctx) {
  const p = state.player;
  // top-left: health + hunger (large, so they read on a small contact sheet)
  panel(ctx, 14, 12, 300, 80);
  bar(ctx, 24, 26, 270, 22, p.hp / p.maxHp, p.hp < 30 ? '#e84a4a' : '#58b368', `❤  ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 24, 56, 270, 22, p.hunger / p.maxHunger, p.hunger < 30 ? '#e8a13c' : '#d8a24a', `🍖  ${Math.ceil(p.hunger)} / ${p.maxHunger}`);

  // top-centre: the day clock + the objective, so the goal reads at a glance
  const clockW = 250;
  panel(ctx, VIEW_W / 2 - clockW / 2, 12, clockW, 78);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  const icon = isNight(state) ? '🌙' : '☀️';
  ctx.fillText(`${icon}  ${clockText(state)}`, VIEW_W / 2, 33);
  ctx.fillStyle = darkness(state) > 0.4 ? '#9fb6d8' : '#cfe3a8';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(isNight(state) ? 'Night — stay by the fire' : 'Day — gather while it lasts', VIEW_W / 2, 50);
  const alive = state.wolves.filter((w) => !w.dead).length;
  let objective;
  if (state.mode === 'won') objective = `Night ${Math.max(1, state.day - 1)} survived — Day ${state.day} begins`;
  else if (isNight(state)) objective = alive > 0 ? `Survive the night — ${alive} ${alive === 1 ? 'wolf' : 'wolves'} left` : 'Survive the night — hold the fire';
  else objective = 'Gather & build — wolves come at 19:00';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(objective, VIEW_W / 2, 70);

  // top-right: the pack (inventory) — bigger slots, so counts read at a glance
  const invX = VIEW_W - 14 - SLOT_ORDER.length * 72;
  panel(ctx, invX, 12, SLOT_ORDER.length * 72, 88);
  SLOT_ORDER.forEach((kind, i) => {
    const x = invX + 8 + i * 72;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(x, 22, 56, 52, 8); ctx.fill();
    ctx.fillStyle = SLOT_COLORS[kind];
    ctx.beginPath(); ctx.arc(x + 28, 38, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(state.inventory[kind]), x + 28, 66);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#d8cfae';
    ctx.fillText(SLOT_LABELS[kind], x + 28, 90);
  });
  // torch time under the pack
  if (state.torchTime > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`🔥 Torch ${Math.ceil(state.torchTime)}s`, VIEW_W - 20, 112);
  }

  // bottom: controls
  ctx.fillStyle = 'rgba(18,24,20,0.6)';
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  const help = 'WASD move · E gather / interact · Space swing axe · Q craft · F eat berry · click: gather or swing';
  const hw = ctx.measureText(help).width + 20;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - hw / 2, VIEW_H - 34, hw, 26, 9); ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.fillText(help, VIEW_W / 2, VIEW_H - 16);

  // placement ghost hint
  if (state.ghost) {
    const g = state.ghost;
    ctx.fillStyle = g.ok ? '#ffe9b0' : '#ff8a8a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.ok ? 'Click or press Enter to place — Esc to cancel' : 'Cannot build here', VIEW_W / 2, VIEW_H - 50);
  }

  // craft menu
  if (state.craftMenu) drawCraftMenu(state, ctx);

  // banners
  let by = 116;
  for (const b of state.banners) {
    const a = Math.min(1, b.life / 0.8);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(18,24,20,0.8)';
    ctx.font = 'bold 30px Georgia, serif';
    const w = ctx.measureText(b.text).width + 40;
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, by, w, 50, 10); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(b.text, VIEW_W / 2, by + 34);
    if (b.sub) {
      ctx.font = '15px Georgia, serif';
      ctx.fillStyle = '#e8e0c8';
      ctx.fillText(b.sub, VIEW_W / 2, by + 70);
    }
    ctx.globalAlpha = 1;
    by += b.sub ? 92 : 62;
  }

  // low-health vignette, plus the staged bite flash (a wolf just landed a bite)
  const bite = state.biteFlash || 0;
  if ((p.hp < 30 || bite > 0) && state.mode === 'playing') {
    const pulse = bite > 0 ? bite : 0.12 + 0.08 * Math.sin(state.time * 5);
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    grad.addColorStop(0, 'rgba(180,0,0,0)');
    grad.addColorStop(1, `rgba(180,0,0,${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawCraftMenu(state, ctx) {
  const w = 500; const h = 34 + RECIPES.length * 72;
  const x = 30; const y = VIEW_H / 2 - h / 2; // left side: the world stays visible
  panel(ctx, x, y, w, h, 0.92);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft — Q to close', x + 18, y + 27);
  RECIPES.forEach((r, i) => {
    const ry = y + 38 + i * 72;
    const afford = hasItems(state, r.cost);
    ctx.fillStyle = i === state.craftChoice ? 'rgba(255,220,150,0.18)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 64, 8); ctx.fill();
    ctx.fillStyle = afford ? '#ffe9b0' : '#9a8f78';
    ctx.font = 'bold 16px Georgia, serif';
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(`[${r.key}] ${r.name} — ${cost}`, x + 22, ry + 21);
    ctx.fillStyle = afford ? '#e8e0c8' : '#8a8071';
    ctx.font = '13px Georgia, serif';
    // the description wraps to two lines inside the row
    const words = r.desc.split(' ');
    const lines = ['', ''];
    let li = 0;
    for (const word of words) {
      const trial = lines[li] === '' ? word : `${lines[li]} ${word}`;
      if (ctx.measureText(trial).width > w - 60 && li === 0) { li = 1; lines[1] = word; }
      else lines[li] = trial;
    }
    ctx.fillText(lines[0], x + 22, ry + 40);
    if (lines[1]) ctx.fillText(lines[1], x + 22, ry + 56);
    if (!afford) {
      ctx.fillStyle = '#ff8a8a';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText('need more', x + w - 22, ry + 20);
      ctx.textAlign = 'left';
    }
  });
}

export function drawTitle(state, ctx) {
  ctx.fillStyle = 'rgba(10,14,26,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('NIGHT WOLVES', VIEW_W / 2, 220);
  ctx.fillStyle = '#e8e0c8';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Gather by day. Craft fire and walls. Survive the wolf packs at night.', VIEW_W / 2, 262);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#cfe3a8';
  ctx.fillText('WASD move · E gather · Space swing axe · Q craft · F eat berry', VIEW_W / 2, 320);
  ctx.fillText('Wolves come at dusk. A lit campfire keeps them out — but fire eats wood,', VIEW_W / 2, 352);
  ctx.fillText('and wood spent on fire is wood not spent on walls. Choose well.', VIEW_W / 2, 376);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(state.shot > 0 ? '' : 'Press Enter or click to begin', VIEW_W / 2, 440);
  if (state.shot > 0) {
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#9fb6d8';
    ctx.fillText('— staged screenshot —', VIEW_W / 2, 440);
  }
}

export function drawEnd(state, ctx) {
  const won = state.mode === 'won';
  ctx.fillStyle = won ? 'rgba(46,32,10,0.45)' : 'rgba(20,6,6,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const s = state.stats;
  ctx.fillStyle = won ? '#ffe9b0' : '#ff8a8a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? `You survived Night ${Math.max(1, s.nightsSurvived)}!` : 'The night took you…', VIEW_W / 2, 260);
  ctx.fillStyle = '#e8e0c8';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(won ? 'Dawn breaks over the clearing. The wolves are gone — for now.' : state.endReason, VIEW_W / 2, 306);
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Gathered ${s.gathered} · Crafted ${s.crafted} · Wolves driven off ${s.wolvesDrivenOff} · Nights survived ${s.nightsSurvived}`, VIEW_W / 2, 360);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
}
