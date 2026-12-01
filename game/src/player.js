// Lastlight Vale — the wanderer: movement, gathering swings, the
// hatchet, and the little afterimage ghosts that sell the motion.
import { PLAYER_SPEED, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER, HATCHET_RANGE, HATCHET_ARC, HATCHET_DAMAGE, WORLD_W, WORLD_H } from './config.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: 1, // 1 right, -1 left
    health: PLAYER_MAX_HEALTH, hunger: PLAYER_MAX_HUNGER,
    swing: 0, // 0 idle, 1..0 swing progress (1 = just started)
    swingCd: 0, gatherCd: 0, hurtFlash: 0,
    ghosts: [], // afterimage positions {x, y, a}
    walkPhase: 0, moving: false,
  };
}

export function updatePlayer(p, input, dt, world) {
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    p.x += mx * PLAYER_SPEED * dt;
    p.y += my * PLAYER_SPEED * dt;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
    p.walkPhase += dt * 11;
    // Leave an afterimage ghost every few steps while moving.
    if (Math.random() < dt * 7) {
      p.ghosts.push({ x: p.x, y: p.y, a: 0.35 });
      if (p.ghosts.length > 5) p.ghosts.shift();
    }
  }
  // Keep the wanderer inside the vale.
  p.x = Math.max(24, Math.min(WORLD_W - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD_H - 24, p.y));
  for (const g of p.ghosts) g.a -= dt * 0.9;
  p.ghosts = p.ghosts.filter((g) => g.a > 0);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 2.6);
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.gatherCd > 0) p.gatherCd -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
}

// Start a hatchet swing; returns true if the swing began.
export function startSwing(p) {
  if (p.swingCd > 0) return false;
  p.swing = 1;
  p.swingCd = 0.38;
  return true;
}

// Wolves caught by the current swing arc. Call once per swing start.
export function swingHits(p, wolves) {
  const hits = [];
  const hx = p.x + p.facing * 34;
  const hy = p.y - 6;
  for (const w of wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - hx, w.y - hy);
    if (d > HATCHET_RANGE) continue;
    const ang = Math.atan2(w.y - hy, w.x - hx);
    const facingAng = p.facing > 0 ? 0 : Math.PI;
    let diff = Math.abs(ang - facingAng);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < HATCHET_ARC) hits.push(w);
  }
  return hits;
}

export function damagePlayer(p, dmg) {
  p.health = Math.max(0, p.health - dmg);
  p.hurtFlash = 0.5;
}

export function drawPlayer(ctx, p, time) {
  // Afterimage ghosts first.
  for (const g of p.ghosts) {
    ctx.globalAlpha = g.a * 0.5;
    ctx.fillStyle = '#cfe8b8';
    ctx.beginPath(); ctx.ellipse(g.x, g.y - 8, 18, 28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 0.8;
  const swingAng = p.swing > 0 ? (1 - p.swing) * 2.2 - 0.9 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // Drawn at 1.4x: the wanderer is the sheet's hero and has to read at
  // a glance when the frame is shrunk — cloak, hood, scarf and axe.
  ctx.scale(1.4, 1.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 4, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Scarf: ember-red, streaming behind the neck opposite the facing,
  // fluttering on the walk cycle (or the breeze, standing still). It is
  // the warm accent that picks the hero out of the green at any size.
  const flutter = Math.sin(time * 6 + p.walkPhase * 1.7) * 3.2;
  const stream = p.moving ? 15 : 10;
  ctx.fillStyle = '#c8552e';
  ctx.beginPath();
  ctx.moveTo(-p.facing * 2, -27);
  ctx.quadraticCurveTo(-p.facing * (10 + stream * 0.5), -25 + flutter * 0.4, -p.facing * (12 + stream), -21 + flutter);
  ctx.quadraticCurveTo(-p.facing * (8 + stream * 0.5), -19 + flutter * 0.5, -p.facing * 1, -20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a03e20';
  ctx.beginPath();
  ctx.moveTo(-p.facing * 2, -23);
  ctx.quadraticCurveTo(-p.facing * (8 + stream * 0.4), -21 + flutter * 0.5, -p.facing * (9 + stream * 0.7), -18.5 + flutter * 0.8);
  ctx.quadraticCurveTo(-p.facing * 4, -17.5, -p.facing * 1, -19);
  ctx.closePath(); ctx.fill();
  // Swing swoosh: while the hatchet falls, a pale arc and two fading
  // axe afterimages trace its path — motion you can see in a still.
  if (p.swing > 0) {
    const prog = 1 - p.swing;
    ctx.save();
    ctx.scale(p.facing, 1);
    ctx.strokeStyle = `rgba(245, 240, 215, ${0.5 * (1 - prog * 0.5)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(8, -14, 42, -2.3 + prog * 0.7, -0.5 + prog * 0.9); ctx.stroke();
    ctx.strokeStyle = `rgba(245, 240, 215, ${0.22 * (1 - prog * 0.5)})`;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(8, -14, 36, -2.2 + prog * 0.7, -0.7 + prog * 0.9); ctx.stroke();
    ctx.restore();
  }
  // Cloak (green, hooded).
  ctx.fillStyle = p.hurtFlash > 0 && Math.floor(time * 12) % 2 === 0 ? '#e8e8e8' : '#2e6b34';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(14, -30, 13, -8);
  ctx.lineTo(15, 4); ctx.lineTo(-15, 4); ctx.lineTo(-13, -8);
  ctx.quadraticCurveTo(-14, -30, 0, -34);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#245c2b';
  ctx.beginPath(); ctx.arc(0, -32, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(p.facing * 3, -31, 6, 0, Math.PI * 2); ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(p.facing * 3 - 1, -33, 2, 2);
  ctx.fillRect(p.facing * 3 + 3, -33, 2, 2);
  // Hatchet arm: raised and sweeping while swinging. Mid-swing, two
  // afterimages trail the axe at its earlier angles.
  const armAng = -0.5 + swingAng;
  const drawAxe = (ang, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.facing * 10, -16);
    ctx.rotate(p.facing > 0 ? ang : Math.PI - ang);
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.facing * 18, -6); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(p.facing * 18, -14); ctx.lineTo(p.facing * 30, -8); ctx.lineTo(p.facing * 18, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  if (p.swing > 0) {
    drawAxe(armAng - 0.55, 0.18);
    drawAxe(armAng - 0.28, 0.32);
  }
  drawAxe(armAng, 1);
  ctx.restore();
}
