// Lastlight Vale — the HUD. Fixed anatomy, identical in every shot:
// health top-left, hunger under it, day + time banner top-center with
// the objective line beneath, inventory top-right. Every element maps
// to a system that truly exists; nothing decorative.
import { PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER } from './config.js';
import { SLOT_NAMES, SLOT_KEYS } from './items.js';

export function makeHud() {
  return {
    banner: null, // { text, until }
    floats: [], // { x, y, text, color, until }
  };
}

export function showBanner(hud, text, seconds, now) {
  hud.banner = { text, until: now + seconds };
}

export function addFloat(hud, x, y, text, color, now) {
  hud.floats.push({ x, y, text, color, until: now + 1.4 });
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 18, 10, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 214, 170, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, empty) {
  ctx.fillStyle = empty;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * frac), h, 4); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
}

export function drawHud(ctx, state, now) {
  const W = ctx.canvas.width;
  const p = state.player;
  const inv = state.inventory;

  // --- Top-left: HEALTH + HUNGER (real systems) ---
  panel(ctx, 16, 14, 250, 96);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5ead0';
  ctx.fillText('♥ HEALTH', 28, 32);
  ctx.fillText(`${Math.ceil(p.health)}`, 222, 32);
  bar(ctx, 28, 42, 196, 13, p.health / PLAYER_MAX_HEALTH, '#c0392b', '#3a1a16');
  ctx.fillStyle = '#f5ead0';
  ctx.fillText('🍗 HUNGER', 28, 70);
  ctx.fillText(`${Math.ceil(p.hunger)}`, 222, 70);
  bar(ctx, 28, 78, 196, 13, p.hunger / PLAYER_MAX_HUNGER, '#e08a2e', '#3a2412');

  // --- Top-center: DAY + TIME banner + objective line ---
  const dayText = `DAY ${state.day} · ${state.timeLabel}`;
  ctx.font = 'bold 22px Georgia, serif';
  const dayW = ctx.measureText(dayText).width;
  panel(ctx, W / 2 - dayW / 2 - 18, 14, dayW + 36, 38);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(dayText, W / 2, 34);
  ctx.textAlign = 'left';
  ctx.font = 'italic 15px Georgia, serif';
  const objW = ctx.measureText(state.objective).width;
  panel(ctx, W / 2 - objW / 2 - 14, 58, objW + 28, 28);
  ctx.fillStyle = '#e8dcc0';
  ctx.textAlign = 'center';
  ctx.fillText(state.objective, W / 2, 73);
  ctx.textAlign = 'left';

  // --- Top-right: INVENTORY slots (real counts) ---
  const slotW = 86;
  const invX = W - 16 - slotW * 3 - 16;
  panel(ctx, invX, 14, slotW * 3 + 16, 96);
  SLOT_KEYS.forEach((key, i) => {
    const sx = invX + 8 + i * slotW;
    if (inv.selected === i) {
      ctx.fillStyle = 'rgba(255, 233, 168, 0.25)';
      ctx.beginPath(); ctx.roundRect(sx - 4, 20, slotW - 4, 62, 6); ctx.fill();
    }
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = '#cbb98a';
    ctx.fillText(`${i + 1} ${SLOT_NAMES[i].toUpperCase()}`, sx, 32);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillStyle = '#f5ead0';
    ctx.fillText(`×${inv[key]}`, sx, 58);
  });
  // Cooked berries sit under the slots — a real fourth count.
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = '#e8a05c';
  ctx.fillText(`🍖 Cooked ×${inv.cooked}`, invX + 8, 78);

  // --- Transient banner (events only) ---
  if (state.hud.banner && now < state.hud.banner.until) {
    ctx.font = 'bold 20px Georgia, serif';
    const bw = ctx.measureText(state.hud.banner.text).width;
    panel(ctx, W / 2 - bw / 2 - 16, 100, bw + 32, 36);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.hud.banner.text, W / 2, 119);
    ctx.textAlign = 'left';
  }

  // --- Floating pickup labels, in world space ---
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.hud.floats) {
    if (now > f.until) continue;
    // Frozen floats (until far in the future, used by staged shots) sit
    // still at full strength; live ones rise and fade over 1.4 s.
    const frozen = f.until > 1e8;
    const age = frozen ? 0.45 : 1 - (f.until - now) / 1.4;
    ctx.globalAlpha = frozen ? 1 : 1 - age * 0.7;
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    const sx = f.x - state.camera.x;
    const sy = f.y - state.camera.y - age * 34;
    ctx.strokeText(f.text, sx, sy);
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  state.hud.floats = state.hud.floats.filter((f) => now < f.until);
}

// End screens: win after 3 nights, lose at 0 health. Drawn over the world.
export function drawEndScreen(ctx, state) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (state.won) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('DAWN OF DAY 4', W / 2, H / 2 - 40);
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillStyle = '#f5ead0';
    ctx.fillText('You survived three nights in Lastlight Vale.', W / 2, H / 2 + 8);
  } else {
    ctx.fillStyle = '#e06a5a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('THE VALE CLAIMS YOU', W / 2, H / 2 - 40);
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillStyle = '#f5ead0';
    ctx.fillText(`You fell on Day ${state.day}. Press R to try again.`, W / 2, H / 2 + 8);
  }
  ctx.textAlign = 'left';
}
