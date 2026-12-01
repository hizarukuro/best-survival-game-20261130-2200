// Lastlight Vale — the world itself: terrain, trees, bushes, stones,
// the stream, and the camp clearing. Generated once per seed.
import { WORLD_W, WORLD_H } from './config.js';
import { makeRng, pick } from './rng.js';

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    bushes: [],
    stones: [],
    grass: [],
    flowers: [],
    clouds: [],
    camp: { x: WORLD_W / 2, y: WORLD_H / 2 },
    stream: { x: 340, w: 120 },
  };
  // Trees ring the vale, denser toward the edges, none inside the camp.
  for (let i = 0; i < 64; i++) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    const dCamp = Math.hypot(x - world.camp.x, y - world.camp.y);
    if (dCamp < 260) continue;
    if (Math.abs(x - world.stream.x) < 90) continue;
    world.trees.push({
      x, y, hits: 3, alive: true, sway: rng() * Math.PI * 2,
      kind: pick(rng, ['pine', 'spruce', 'oak', 'pine']),
      size: 0.8 + rng() * 0.75,
    });
  }
  for (let i = 0; i < 16; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (Math.hypot(x - world.camp.x, y - world.camp.y) < 220) continue;
    world.bushes.push({ x, y, berries: 2, alive: true, sway: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 14; i++) {
    const x = 100 + rng() * (WORLD_W - 200);
    const y = 100 + rng() * (WORLD_H - 200);
    if (Math.hypot(x - world.camp.x, y - world.camp.y) < 200) continue;
    world.stones.push({ x, y, hits: 2, alive: true, size: 0.8 + rng() * 0.6 });
  }
  for (let i = 0; i < 620; i++) {
    world.grass.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      h: 7 + rng() * 13, lean: rng() * 0.6 - 0.3,
    });
  }
  for (let i = 0; i < 84; i++) {
    world.flowers.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      color: pick(rng, ['#e8a0b4', '#f2d06b', '#c9a7e8', '#f5f0e6']),
    });
  }
  for (let i = 0; i < 7; i++) {
    world.clouds.push({
      x: rng() * WORLD_W, y: 40 + rng() * 180,
      s: 0.7 + rng() * 0.9, speed: 4 + rng() * 7,
    });
  }
  // Scenery only — nothing in the systems reads these. Broad patches of
  // varied green so the meadow never reads as one flat fill, a scatter
  // of pebbles, and a still pond in the south-east corner.
  world.patches = [];
  for (let i = 0; i < 46; i++) {
    world.patches.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      rx: 90 + rng() * 190, ry: 55 + rng() * 110, rot: rng() * Math.PI,
      color: pick(rng, ['#527c38', '#487231', '#5d8a40', '#436e2f', '#57823c']),
    });
  }
  world.pebbles = [];
  for (let i = 0; i < 130; i++) {
    world.pebbles.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: 1.6 + rng() * 2.6, tone: pick(rng, ['#9a9a90', '#7e7e74', '#acaa9c']),
    });
  }
  world.pond = { x: 1620, y: 1090, rx: 210, ry: 100 };
  return world;
}

// Nearest living resource of any kind within reach of (x, y).
export function nearestResource(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (list, kind) => {
    for (const r of list) {
      if (!r.alive) continue;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = { kind, node: r, dist: d }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.bushes, 'bush');
  consider(world.stones, 'stone');
  return best;
}

function drawTree(ctx, t, swayT) {
  const s = t.size;
  const sway = Math.sin(swayT + t.sway) * 2.5;
  ctx.save();
  ctx.translate(t.x + sway, t.y);
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(-4 * s, -8 * s, 8 * s, 16 * s);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#1f4d2a';
    ctx.beginPath();
    ctx.moveTo(0, -62 * s); ctx.lineTo(-24 * s, -14 * s); ctx.lineTo(24 * s, -14 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a6136';
    ctx.beginPath();
    ctx.moveTo(0, -46 * s); ctx.lineTo(-19 * s, -6 * s); ctx.lineTo(19 * s, -6 * s);
    ctx.closePath(); ctx.fill();
  } else if (t.kind === 'spruce') {
    // Tall, slim, three tiers in blue-green — the vale's high trees.
    ctx.fillStyle = '#1d4530';
    ctx.beginPath();
    ctx.moveTo(0, -84 * s); ctx.lineTo(-17 * s, -34 * s); ctx.lineTo(17 * s, -34 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#265636';
    ctx.beginPath();
    ctx.moveTo(0, -66 * s); ctx.lineTo(-21 * s, -18 * s); ctx.lineTo(21 * s, -18 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f6b40';
    ctx.beginPath();
    ctx.moveTo(0, -48 * s); ctx.lineTo(-15 * s, -8 * s); ctx.lineTo(15 * s, -8 * s);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#3f6b2f';
    ctx.beginPath(); ctx.arc(-10 * s, -26 * s, 16 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11 * s, -24 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -36 * s, 17 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#557d3a';
    ctx.beginPath(); ctx.arc(-4 * s, -32 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx, b, swayT) {
  const sway = Math.sin(swayT + b.sway) * 1.5;
  ctx.save();
  ctx.translate(b.x + sway, b.y);
  ctx.fillStyle = '#2c5a26';
  ctx.beginPath(); ctx.arc(-8, -4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#d23b4e';
    ctx.beginPath(); ctx.arc(-7, -8, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -12, 3.4, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 1) { ctx.beginPath(); ctx.arc(9, -5, 3.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

function drawStone(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = '#8d8d84';
  ctx.beginPath();
  ctx.moveTo(-14 * s.size, 4); ctx.lineTo(-10 * s.size, -10 * s.size);
  ctx.lineTo(6 * s.size, -12 * s.size); ctx.lineTo(15 * s.size, 2);
  ctx.lineTo(8 * s.size, 7); ctx.lineTo(-8 * s.size, 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9a9a0';
  ctx.beginPath();
  ctx.moveTo(-10 * s.size, -10 * s.size); ctx.lineTo(6 * s.size, -12 * s.size);
  ctx.lineTo(2 * s.size, -4 * s.size); ctx.lineTo(-6 * s.size, -3 * s.size);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Draw the ground layer (grass, stream, camp clearing) — under entities.
export function drawGround(ctx, world, cam, time) {
  const { x: cx, y: cy } = cam;
  ctx.fillStyle = '#4d7a35';
  ctx.fillRect(cx, cy, WORLD_W, WORLD_H);
  // Broad patches of varied green — the meadow's large-scale texture.
  for (const p of world.patches) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, p.rot, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Mown meadow patches for depth.
  ctx.fillStyle = '#557f3c';
  for (let i = 0; i < 12; i++) {
    const px = ((i * 397) % WORLD_W) + 40;
    const py = ((i * 631) % WORLD_H) + 40;
    ctx.beginPath(); ctx.ellipse(px, py, 150, 90, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // The stream, west side, with a shimmer line.
  const shimmer = Math.sin(time * 1.4) * 4;
  ctx.fillStyle = '#3f7d9e';
  ctx.fillRect(world.stream.x, cy, world.stream.w, WORLD_H);
  ctx.fillStyle = '#7fc4dd';
  ctx.fillRect(world.stream.x + 34 + shimmer, cy, 10, WORLD_H);
  ctx.fillRect(world.stream.x + 72 - shimmer, cy, 6, WORLD_H);
  // The pond, south-east: a sandy shore ring and still water with a
  // soft sky sheen. Scenery only — nothing swims, nothing drinks.
  const pond = world.pond;
  ctx.fillStyle = 'rgba(138, 122, 82, 0.75)';
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx + 12, pond.ry + 9, 0, 0, Math.PI * 2); ctx.fill();
  const water = ctx.createRadialGradient(pond.x - 40, pond.y - 26, 20, pond.x, pond.y, pond.rx);
  water.addColorStop(0, '#5b9ec2');
  water.addColorStop(0.65, '#407a9e');
  water.addColorStop(1, '#2f5d7d');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(220, 240, 250, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(pond.x - 34, pond.y - 18, pond.rx * 0.52, pond.ry * 0.42, -0.15, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(pond.x + 30, pond.y + 16, pond.rx * 0.34, pond.ry * 0.3, -0.1, Math.PI * 0.15, Math.PI * 0.6); ctx.stroke();
  // Camp clearing: packed earth as a soft radial falloff, kept darker
  // than the meadow so the campfire's own glow — not the dirt — is
  // what reads as warm. No hard edge for the eye to catch on.
  const earth = ctx.createRadialGradient(world.camp.x, world.camp.y, 30, world.camp.x, world.camp.y, 178);
  earth.addColorStop(0, '#7d6745');
  earth.addColorStop(0.62, '#6f5a3c');
  earth.addColorStop(1, 'rgba(111, 90, 60, 0)');
  ctx.fillStyle = earth;
  ctx.beginPath(); ctx.arc(world.camp.x, world.camp.y, 178, 0, Math.PI * 2); ctx.fill();
  // Pebbles scattered through the grass.
  for (const p of world.pebbles) {
    ctx.fillStyle = p.tone;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Grass tufts and flowers — two tones of blade so the field shimmers.
  world.grass.forEach((g, i) => {
    ctx.strokeStyle = i % 2 ? '#5d8a40' : '#3c6b2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + g.lean, g.y - g.h);
    ctx.moveTo(g.x + 3, g.y); ctx.lineTo(g.x + 3 + g.lean, g.y - g.h * 0.8);
    ctx.moveTo(g.x - 3, g.y); ctx.lineTo(g.x - 3 + g.lean * 0.7, g.y - g.h * 0.66);
    ctx.stroke();
  });
  for (const f of world.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 230, 0.85)';
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.1, 0, Math.PI * 2); ctx.fill();
  }
}

// Draw trees/bushes/stones sorted with entities by y (painter's order).
export function drawResources(ctx, world, swayT) {
  for (const t of world.trees) if (t.alive) drawTree(ctx, t, swayT);
  for (const b of world.bushes) if (b.berries > 0) drawBush(ctx, b, swayT);
  for (const s of world.stones) if (s.alive) drawStone(ctx, s);
}

// Distant treeline, drawn in screen space along the top of the frame:
// a dark ridge that fades into the world below it, with pine
// silhouettes and slow parallax against the camera. This is the second
// depth layer the cover frame needs — the world ground fills the whole
// viewport, so the far edge of the vale is painted on.
export function drawHorizon(ctx, cam, timeOfDay) {
  const W = ctx.canvas.width;
  const par = ((cam.x * 0.2) % 480 + 480) % 480;
  const base = timeOfDay === 'NIGHT' ? '#101a24' : timeOfDay === 'DUSK' ? '#3a2f33' : '#2f4a2c';
  const fade = ctx.createLinearGradient(0, 0, 0, 150);
  fade.addColorStop(0, base);
  fade.addColorStop(0.75, base);
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, 150);
  // Far row first: smaller, fainter pines on a higher ridge line.
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = base;
  for (let i = 0; i < 26; i++) {
    const px = (((i * 157 + 20 - par * 0.6) % (W + 120)) + (W + 120)) % (W + 120) - 60;
    const ph = 18 + ((i * 37) % 16);
    ctx.beginPath();
    ctx.moveTo(px - 7, 96);
    ctx.lineTo(px, 96 - ph);
    ctx.lineTo(px + 7, 96);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pine silhouettes standing on the near ridge, bases near y=128.
  ctx.fillStyle = base;
  for (let i = 0; i < 30; i++) {
    const px = (((i * 211 + 60 - par) % (W + 160)) + (W + 160)) % (W + 160) - 80;
    const ph = 34 + ((i * 53) % 40);
    ctx.beginPath();
    ctx.moveTo(px - 12, 128);
    ctx.lineTo(px, 128 - ph);
    ctx.lineTo(px + 12, 128);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px - 9, 128 - ph * 0.45);
    ctx.lineTo(px, 128 - ph * 1.18);
    ctx.lineTo(px + 9, 128 - ph * 0.45);
    ctx.closePath(); ctx.fill();
  }
  void timeOfDay;
}

// Far hills + drifting clouds, drawn in screen space behind the world.
export function drawSkyBackdrop(ctx, timeOfDay, time) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  // Two depth layers of hills.
  ctx.fillStyle = '#2e4a2b';
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.quadraticCurveTo(220, 120, 480, 190);
  ctx.quadraticCurveTo(760, 250, 1040, 160);
  ctx.quadraticCurveTo(1180, 130, 1280, 180);
  ctx.lineTo(1280, 260); ctx.lineTo(0, 260); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a5a33';
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(300, 190, 620, 240);
  ctx.quadraticCurveTo(900, 280, 1280, 220);
  ctx.lineTo(1280, 320); ctx.lineTo(0, 320); ctx.closePath(); ctx.fill();
  void timeOfDay; void time; void w; void h;
}
