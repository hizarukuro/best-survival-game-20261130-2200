// Lastlight Vale — boot, game loop, day/night light, the campfire and
// fences, and every input. The loop is the only place the systems meet.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, DAWN_END, DAY_END, DUSK_END, FIRE_LIGHT_RADIUS, LANTERN_RADIUS, PLAYER_MAX_HUNGER, HUNGER_DRAIN_PER_SEC, WOLF_BITE_DAMAGE, HATCHET_DAMAGE, NIGHTS_TO_WIN } from './config.js';
import { generateWorld, nearestResource, drawGround, drawResources, drawSkyBackdrop, drawHorizon } from './world.js';
import { makePlayer, updatePlayer, startSwing, swingHits, damagePlayer, drawPlayer } from './player.js';
import { spawnWolves, updateWolves, hurtWolf, drawWolf } from './wolves.js';
import { makeInventory, addItem, canBuildCampfire, buildCampfire, canBuildFence, buildFence, cookBerry, eatBerry } from './items.js';
import { makeHud, showBanner, addFloat, drawHud, drawEndScreen } from './hud.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10);
const shotName = params.get('shot');

const state = {
  world: generateWorld(seed),
  player: makePlayer(WORLD_W / 2, WORLD_H / 2 + 120),
  inventory: makeInventory(),
  hud: makeHud(),
  wolves: [],
  fences: [],
  campfire: { x: WORLD_W / 2, y: WORLD_H / 2, lit: false, built: false, flicker: 0 },
  embers: [],
  particles: [],
  camera: { x: WORLD_W / 2 - VIEW_W / 2, y: WORLD_H / 2 - VIEW_H / 2 },
  day: 1,
  timeInDay: 30, // seconds into the current day
  timeLabel: 'DAY',
  objective: 'Gather berries and wood — the fire needs 5 Wood, 3 Stone',
  won: false,
  over: false,
  shotMode: false,
  announcedNight: false,
  announcedDawn: false,
  nightCount: 0,
};

function timeLabelFor(t) {
  if (t < DAWN_END) return 'DAWN';
  if (t < DAY_END) return 'DAY';
  if (t < DUSK_END) return 'DUSK';
  return 'NIGHT';
}

function objectiveFor() {
  if (state.over) return state.objective;
  if (!state.campfire.built) return 'Gather berries and wood — the fire needs 5 Wood, 3 Stone';
  if (state.timeLabel === 'NIGHT') return 'Survive the night — stay in the firelight';
  if (state.timeLabel === 'DUSK') return 'Night is coming — stay near the fire';
  return 'Gather, build, cook — the next night is coming';
}

const input = { left: false, right: false, up: false, down: false };

function resetGame() {
  const fresh = generateWorld(seed);
  state.world = fresh;
  state.player = makePlayer(WORLD_W / 2, WORLD_H / 2 + 120);
  state.inventory = makeInventory();
  state.wolves = [];
  state.fences = [];
  state.campfire = { x: WORLD_W / 2, y: WORLD_H / 2, lit: false, built: false, flicker: 0 };
  state.day = 1; state.timeInDay = 30; state.timeLabel = 'DAY';
  state.won = false; state.over = false; state.nightCount = 0;
  state.objective = objectiveFor();
  state.hud = makeHud();
}

function tryGather(now) {
  const p = state.player;
  if (p.gatherCd > 0) return;
  const hit = nearestResource(state.world, p.x, p.y - 6, 78);
  if (!hit) return;
  p.gatherCd = 0.45;
  startSwing(p);
  if (hit.kind === 'tree') {
    hit.node.hits -= 1;
    addItem(state.inventory, 'wood', 1);
    addFloat(state.hud, hit.node.x, hit.node.y - 40, '+1 Wood', '#ffe9a8', now);
    spawnChips(hit.node.x, hit.node.y - 20);
    sfx.chop();
    if (hit.node.hits <= 0) {
      hit.node.alive = false;
      showBanner(state.hud, 'The pine falls — +3 Wood in all', 2.2, now);
    }
  } else if (hit.kind === 'bush') {
    hit.node.berries = 0;
    addItem(state.inventory, 'berries', 2);
    addFloat(state.hud, hit.node.x, hit.node.y - 24, '+2 Berries', '#ff9fb0', now);
    sfx.pickup();
  } else if (hit.kind === 'stone') {
    hit.node.hits -= 1;
    addItem(state.inventory, 'stone', 1);
    addFloat(state.hud, hit.node.x, hit.node.y - 16, '+1 Stone', '#d8d8d0', now);
    sfx.chop();
    if (hit.node.hits <= 0) hit.node.alive = false;
  }
}

function spawnChips(x, y) {
  for (let i = 0; i < 5; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 110,
      life: 0.6, max: 0.6, color: i % 2 ? '#c89a5a' : '#a87c42', size: 3 + Math.random() * 2,
    });
  }
}

function tryBuildCampfire(now) {
  const p = state.player;
  const d = Math.hypot(p.x - state.campfire.x, p.y - state.campfire.y);
  if (d > 170 || state.campfire.built) return;
  if (!buildCampfire(state.inventory)) {
    showBanner(state.hud, 'The fire needs 5 Wood and 3 Stone', 2, now);
    return;
  }
  state.campfire.built = true;
  state.campfire.lit = true;
  state.objective = objectiveFor();
  showBanner(state.hud, 'The campfire is lit — its light keeps wolves back', 3, now);
  sfx.build();
}

function tryBuildFence(now) {
  const p = state.player;
  if (!canBuildFence(state.inventory, state.fences.length)) {
    showBanner(state.hud, state.fences.length >= 6 ? 'The fence ring is complete' : 'A fence needs 3 Wood', 2, now);
    return;
  }
  buildFence(state.inventory);
  const ang = Math.atan2(p.y - state.campfire.y, p.x - state.campfire.x);
  const fx = state.campfire.x + Math.cos(ang) * 150;
  const fy = state.campfire.y + Math.sin(ang) * 150;
  state.fences.push({ x: fx, y: fy });
  showBanner(state.hud, 'Fence raised — one more plank of safety', 2, now);
  sfx.build();
}

function tryCook(now) {
  const p = state.player;
  const d = Math.hypot(p.x - state.campfire.x, p.y - state.campfire.y);
  if (!state.campfire.lit || d > 170) {
    showBanner(state.hud, 'Cooking needs a lit campfire — stand by the fire', 2, now);
    return;
  }
  if (!cookBerry(state.inventory)) {
    showBanner(state.hud, 'No raw berries to cook', 2, now);
    return;
  }
  addFloat(state.hud, p.x, p.y - 44, '+1 Cooked Berry', '#e8a05c', now);
  sfx.cook();
}

function tryEat(now) {
  const gained = eatBerry(state.inventory);
  if (gained > 0) {
    state.player.hunger = Math.min(PLAYER_MAX_HUNGER, state.player.hunger + gained);
    addFloat(state.hud, state.player.x, state.player.y - 44, `+${gained} Hunger`, '#ffb36b', now);
    sfx.eat();
  } else {
    showBanner(state.hud, 'Nothing to eat — pick berries from the bushes', 2, now);
  }
}

function onKey(e) {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') input.left = true;
  if (k === 'd' || k === 'arrowright') input.right = true;
  if (k === 'w' || k === 'arrowup') input.up = true;
  if (k === 's' || k === 'arrowdown') input.down = true;
  if (k === 'e') tryGather(performance.now() / 1000);
  if (k === 'b') tryBuildCampfire(performance.now() / 1000);
  if (k === 'f') tryBuildFence(performance.now() / 1000);
  if (k === 'c') tryCook(performance.now() / 1000);
  if (k === 'q') tryEat(performance.now() / 1000);
  if (k === '1') state.inventory.selected = 0;
  if (k === '2') state.inventory.selected = 1;
  if (k === '3') state.inventory.selected = 2;
  if (k === ' ') {
    if (startSwing(state.player)) {
      sfx.swing();
      for (const w of swingHits(state.player, state.wolves)) {
        hurtWolf(w, HATCHET_DAMAGE);
        addFloat(state.hud, w.x, w.y - 24, `-${HATCHET_DAMAGE}`, '#ffd23e', performance.now() / 1000);
        if (w.fleeing) { showBanner(state.hud, 'The wolf flees into the dark', 2, performance.now() / 1000); sfx.wolfDie(); }
      }
    }
    e.preventDefault();
  }
  if (k === 'r' && state.over) resetGame();
}

function onKeyUp(e) {
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') input.left = false;
  if (k === 'd' || k === 'arrowright') input.right = false;
  if (k === 'w' || k === 'arrowup') input.up = false;
  if (k === 's' || k === 'arrowdown') input.down = false;
}

function onClick(e) {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  const wx = sx + state.camera.x;
  const wy = sy + state.camera.y;
  // Clicking near the player gathers; clicking a wolf's direction swings.
  const d = Math.hypot(wx - state.player.x, wy - state.player.y);
  if (d < 110) tryGather(performance.now() / 1000);
  else {
    state.player.facing = wx > state.player.x ? 1 : -1;
    if (startSwing(state.player)) sfx.swing();
  }
}

window.addEventListener('keydown', (e) => { ensureAudio(); onKey(e); });
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('mousedown', onClick);

function update(dt, now) {
  if (state.over) return;
  if (!state.shotMode) {
    // Clock.
    state.timeInDay += dt;
    if (state.timeInDay >= DAY_LENGTH) {
      state.timeInDay -= DAY_LENGTH;
      state.day += 1;
      state.announcedNight = false;
      state.announcedDawn = false;
      // Bushes regrow their berries each dawn.
      for (const b of state.world.bushes) b.berries = 2;
      showBanner(state.hud, `Day ${state.day} — the vale wakes`, 3, now);
      sfx.dawn();
    }
    const label = timeLabelFor(state.timeInDay);
    if (label !== state.timeLabel) {
      state.timeLabel = label;
      state.objective = objectiveFor();
      if (label === 'DUSK') {
        state.wolves = spawnWolves(state.world, 2 + Math.min(2, state.day - 1), seed + state.day * 31);
        showBanner(state.hud, 'Dusk falls — wolves stir in the treeline', 3, now);
      }
      if (label === 'NIGHT' && !state.announcedNight) {
        state.announcedNight = true;
        state.nightCount += 1;
        showBanner(state.hud, 'Night falls — wolves approach', 3, now);
        sfx.night();
      }
    }
    // Hunger drains; starvation eats health.
    state.player.hunger = Math.max(0, state.player.hunger - HUNGER_DRAIN_PER_SEC * dt);
    if (state.player.hunger <= 0) {
      state.player.health = Math.max(0, state.player.health - 1.2 * dt);
    }
    // A lit fire slowly warms a fed wanderer back up.
    if (state.campfire.lit && state.player.hunger > 40) {
      const d = Math.hypot(state.player.x - state.campfire.x, state.player.y - state.campfire.y);
      if (d < FIRE_LIGHT_RADIUS) state.player.health = Math.min(100, state.player.health + 0.8 * dt);
    }
    updatePlayer(state.player, input, dt, state.world);
    const bite = updateWolves(state.wolves, state.player, state.campfire, dt, now);
    if (bite) {
      damagePlayer(state.player, bite.bitten);
      showBanner(state.hud, 'Bitten! Get back to the firelight', 2, now);
      sfx.hurt();
    }
    // Win: three nights survived (dawn of day 4).
    if (state.nightCount >= NIGHTS_TO_WIN && state.timeLabel === 'DAWN' && state.day >= 4) {
      state.won = true; state.over = true;
    }
    if (state.player.health <= 0) { state.over = true; state.won = false; }
    // Camera follows the wanderer.
    const tx = state.player.x - VIEW_W / 2;
    const ty = state.player.y - VIEW_H / 2;
    state.camera.x += (Math.max(0, Math.min(WORLD_W - VIEW_W, tx)) - state.camera.x) * Math.min(1, dt * 5);
    state.camera.y += (Math.max(0, Math.min(WORLD_H - VIEW_H, ty)) - state.camera.y) * Math.min(1, dt * 5);
  }
  // Particles tick in live play; in shot mode they stay frozen mid-air
  // so the staged frame keeps its wood chips exactly where they were put.
  if (!state.shotMode) {
    for (const pt of state.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 220 * dt; pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
  }
  if (state.campfire.lit && Math.random() < dt * 14) {
    state.embers.push({
      x: state.campfire.x + (Math.random() - 0.5) * 18,
      y: state.campfire.y - 8,
      vy: -34 - Math.random() * 30, life: 1.1, max: 1.1,
    });
  }
  for (const em of state.embers) { em.y += em.vy * dt; em.life -= dt; }
  state.embers = state.embers.filter((em) => em.life > 0);
  state.campfire.flicker = Math.sin(now * 9) * 0.5 + Math.sin(now * 23) * 0.5;
}

function drawCampfire(ctx, now) {
  const f = state.campfire;
  if (!f.built) {
    // Unbuilt fire pit: a stone ring waiting for wood.
    ctx.strokeStyle = '#8d8d84';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.arc(f.x, f.y, 12, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const flick = 1 + f.flicker * 0.08;
  // Glow on the ground: a wide, soft falloff that breathes with the
  // flicker — never a hard disc. A faint halo reaches past it.
  const halo = ctx.createRadialGradient(f.x, f.y, 20, f.x, f.y, 250 * flick);
  halo.addColorStop(0, 'rgba(255, 170, 70, 0.10)');
  halo.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(f.x, f.y, 250 * flick, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, 155 * flick);
  glow.addColorStop(0, 'rgba(255, 196, 92, 0.50)');
  glow.addColorStop(0.35, 'rgba(255, 160, 60, 0.26)');
  glow.addColorStop(0.7, 'rgba(255, 130, 40, 0.10)');
  glow.addColorStop(1, 'rgba(255, 130, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(f.x, f.y, 155 * flick, 0, Math.PI * 2); ctx.fill();
  // Stone ring: nine chunky stones, two tones.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#8d8d84' : '#76766e';
    ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 25, f.y + Math.sin(a) * 25, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Logs: thick crossed timbers with pale cut ends.
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(f.x - 15, f.y + 9); ctx.lineTo(f.x + 15, f.y - 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(f.x + 15, f.y + 9); ctx.lineTo(f.x - 15, f.y - 7); ctx.stroke();
  ctx.fillStyle = '#a87c4e';
  ctx.beginPath(); ctx.arc(f.x - 15, f.y + 9, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(f.x + 15, f.y + 9, 3.4, 0, Math.PI * 2); ctx.fill();
  // Flame: three pulsing teardrops leaning in the breeze.
  const fh = (30 + Math.sin(now * 7) * 4) * flick;
  const lean = Math.sin(now * 5) * 2.5;
  ctx.fillStyle = '#e86a1e';
  ctx.beginPath();
  ctx.moveTo(f.x + lean, f.y - fh);
  ctx.quadraticCurveTo(f.x + 14, f.y - 4, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 14, f.y - 4, f.x + lean, f.y - fh);
  ctx.fill();
  ctx.fillStyle = '#f79c2e';
  ctx.beginPath();
  ctx.moveTo(f.x + lean * 0.7, f.y - fh * 0.72);
  ctx.quadraticCurveTo(f.x + 9, f.y - 2, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 9, f.y - 2, f.x + lean * 0.7, f.y - fh * 0.72);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(f.x + lean * 0.4, f.y - fh * 0.48);
  ctx.quadraticCurveTo(f.x + 6, f.y - 1, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 6, f.y - 1, f.x + lean * 0.4, f.y - fh * 0.48);
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(f.x, f.y - 2, 3.6, 0, Math.PI * 2); ctx.fill();
  // Sparks: a dozen embers on fixed rising loops above the flame, so
  // the fire is alive in any single frame, live or staged.
  for (let i = 0; i < 12; i++) {
    const phase = (now * 0.55 + i * 0.41) % 1;
    const sx = f.x + Math.sin(i * 12.9898) * 13 + Math.sin(now * 2 + i) * 3;
    const sy = f.y - 8 - phase * 58;
    ctx.globalAlpha = (1 - phase) * 0.9;
    ctx.fillStyle = i % 3 ? '#ffcf6e' : '#ffb347';
    ctx.beginPath(); ctx.arc(sx, sy, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Embers rising (the live particle system).
  for (const em of state.embers) {
    ctx.globalAlpha = Math.max(0, em.life / em.max);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(em.x, em.y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFences(ctx) {
  for (const f of state.fences) {
    // Chunky posts and rails with a lit top edge — a fence segment has
    // to read as built timber at a glance, not as a red smudge.
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(f.x - 18, f.y - 17); ctx.lineTo(f.x - 18, f.y + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x + 18, f.y - 17); ctx.lineTo(f.x + 18, f.y + 12); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(f.x - 25, f.y - 11); ctx.lineTo(f.x + 25, f.y - 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 25, f.y + 3); ctx.lineTo(f.x + 25, f.y + 3); ctx.stroke();
    // Sun/fire side highlight along the rails and post tops.
    ctx.strokeStyle = '#a37c46';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(f.x - 25, f.y - 13.5); ctx.lineTo(f.x + 25, f.y - 13.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 25, f.y + 0.5); ctx.lineTo(f.x + 25, f.y + 0.5); ctx.stroke();
    ctx.fillStyle = '#a37c46';
    ctx.beginPath(); ctx.arc(f.x - 18, f.y - 17, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(f.x + 18, f.y - 17, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

// Day/night light: a sky tint plus, at night, darkness with holes of
// warm light around the wanderer and the campfire. The darkness is
// composed on an offscreen canvas first: punching holes with
// destination-out on the main canvas would erase the world itself
// down to the page background, so the holes are cut in the dark layer
// alone and the layer is then drawn over the world.
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

function drawLighting(ctx, now) {
  const t = state.timeInDay;
  let tint = null;
  let darkness = 0;
  if (t < DAWN_END) { tint = 'rgba(255, 190, 120, 0.10)'; darkness = 0.12; }
  else if (t < DAY_END) { tint = null; darkness = 0; }
  else if (t < DUSK_END) { tint = 'rgba(255, 140, 60, 0.16)'; darkness = 0.18; }
  else { tint = 'rgba(20, 30, 80, 0.20)'; darkness = 0.62; }
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (darkness > 0) {
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(6, 10, 26, ${darkness})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const p = state.player;
    const holes = [{ x: p.x - state.camera.x, y: p.y - state.camera.y, r: LANTERN_RADIUS }];
    if (state.campfire.lit) {
      holes.push({ x: state.campfire.x - state.camera.x, y: state.campfire.y - state.camera.y, r: FIRE_LIGHT_RADIUS * (1 + state.campfire.flicker * 0.05) });
    }
    for (const h of holes) {
      const g = lightCtx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath(); lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm wash inside the firelight.
    if (state.campfire.lit) {
      const fx = state.campfire.x - state.camera.x;
      const fy = state.campfire.y - state.camera.y;
      const warm = ctx.createRadialGradient(fx, fy, 10, fx, fy, FIRE_LIGHT_RADIUS);
      warm.addColorStop(0, 'rgba(255, 180, 90, 0.16)');
      warm.addColorStop(0.55, 'rgba(255, 170, 80, 0.07)');
      warm.addColorStop(1, 'rgba(255, 170, 80, 0)');
      ctx.fillStyle = warm;
      ctx.beginPath(); ctx.arc(fx, fy, FIRE_LIGHT_RADIUS, 0, Math.PI * 2); ctx.fill();
    }
  }
  void now;
}

// Night sky, drawn in screen space over the darkened world and under
// the HUD: stars that fade toward the horizon line, a cratered moon in
// the gap between the health panel and the day banner, and fireflies
// drifting over the meadow. All positions are fixed hashes of an index
// plus the clock, so the sky is the same in live play and staged shots.
function drawNightSky(ctx, now) {
  const label = state.timeLabel;
  const starBase = label === 'NIGHT' ? 1 : label === 'DUSK' ? 0.35 : label === 'DAWN' ? 0.15 : 0;
  if (starBase <= 0) return;
  for (let i = 0; i < 110; i++) {
    const sx = (i * 173.3 + 29) % VIEW_W;
    const sy = (i * 97.7 + 11) % 210;
    const twinkle = 0.55 + 0.45 * Math.sin(now * 1.7 + i * 2.3);
    const a = starBase * (1 - sy / 240) * twinkle;
    if (a <= 0.03) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath(); ctx.arc(sx, sy, i % 9 === 0 ? 2 : 1.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (label === 'NIGHT' || label === 'DAWN') {
    const mx = 352;
    const my = 74;
    const glowM = ctx.createRadialGradient(mx, my, 8, mx, my, 52);
    glowM.addColorStop(0, `rgba(220, 232, 255, ${label === 'NIGHT' ? 0.22 : 0.10})`);
    glowM.addColorStop(1, 'rgba(220, 232, 255, 0)');
    ctx.fillStyle = glowM;
    ctx.beginPath(); ctx.arc(mx, my, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9eef7';
    ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(160, 175, 200, 0.5)';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120, 135, 165, 0.35)';
    ctx.beginPath(); ctx.arc(mx + 5, my + 6, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx - 4, my + 11, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 9, my - 8, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (label === 'NIGHT' || label === 'DUSK') {
    // Fireflies: slow green sparks wandering the dark half of the vale.
    for (let i = 0; i < 14; i++) {
      const fx = ((i * 173 + now * (4 + (i % 4) * 2)) % (VIEW_W + 60)) - 30;
      const fy = 250 + (i * 67) % 380 + Math.sin(now * 0.9 + i * 1.7) * 16;
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(now * 1.3 + i * 2.1));
      ctx.globalAlpha = blink * 0.20;
      ctx.fillStyle = '#beff8c';
      ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = blink * 0.85;
      ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function render(now) {
  ctx.save();
  // Sky gradient behind everything.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (state.timeLabel === 'NIGHT') { sky.addColorStop(0, '#0b1026'); sky.addColorStop(1, '#1a2340'); }
  else if (state.timeLabel === 'DUSK') { sky.addColorStop(0, '#e88a3c'); sky.addColorStop(1, '#7a4a5a'); }
  else if (state.timeLabel === 'DAWN') { sky.addColorStop(0, '#f2b879'); sky.addColorStop(1, '#8fb8c9'); }
  else { sky.addColorStop(0, '#7ec3e8'); sky.addColorStop(1, '#bfe3f2'); }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawSkyBackdrop(ctx, state.timeLabel, now);
  // World space.
  ctx.translate(-state.camera.x, -state.camera.y);
  drawGround(ctx, state.world, state.camera, now);
  drawResources(ctx, state.world, now);
  drawFences(ctx);
  drawCampfire(ctx, now);
  // Entities sorted by y so nearer things overlap farther ones.
  const drawables = [];
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, now) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx);
  ctx.restore();
  drawHorizon(ctx, state.camera, state.timeLabel);
  drawLighting(ctx, now);
  drawNightSky(ctx, now);
  drawHud(ctx, state, now);
  if (state.over) drawEndScreen(ctx, state);
  // Title card on the very first seconds of a fresh run.
  if (!state.shotMode && state.day === 1 && state.timeInDay < 34 && !state.over) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillStyle = 'rgba(245, 234, 208, 0.95)';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 5;
    ctx.strokeText('LASTLIGHT VALE', VIEW_W / 2, 250);
    ctx.fillText('LASTLIGHT VALE', VIEW_W / 2, 250);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Gather by day. Build by dusk. Survive the night.', VIEW_W / 2, 288);
    ctx.textAlign = 'left';
  }
}

let last = performance.now();
function loop(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  update(dt, now);
  render(now);
  requestAnimationFrame(loop);
}

// Shot mode: freeze the staged state, then render on the loop as usual.
if (shotName) applyShot(state, shotName);
// Debug hook for local play-testing only: lets a test driver read the
// live state (player position, wolves, inventory) without touching the game.
window.__lastlight = state;
requestAnimationFrame(loop);
