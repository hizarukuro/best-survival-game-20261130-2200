// Lastlight Vale — deterministic screenshot states. ?shot=cover|day|night|dawn
// freezes the game into the exact frame each screenshot needs, so the
// set is reproducible from one seed. These are staged states of the
// real game, not composites: every value shown is a value the systems
// can actually hold.
import { makeWolf } from './wolves.js';

export const SHOT_NAMES = ['cover', 'day', 'night', 'dawn'];

function placeCampfire(state, x, y) {
  state.campfire = { x, y, lit: true, built: true, flicker: 0 };
}

function addFence(state, x, y) {
  state.fences.push({ x, y });
}

// The camp clearing sits at the world centre; the camera frames it.
export function applyShot(state, name) {
  const { world, player, inventory } = state;
  const cx = world.camp.x;
  const cy = world.camp.y;
  state.shotMode = true;
  state.wolves = [];
  state.fences = [];
  state.campfire = { x: cx, y: cy, lit: false, built: false, flicker: 0 };
  state.embers = [];
  state.particles = [];

  if (name === 'cover') {
    // Dusk. Mid-chop at a pine, campfire lit, fence up, wolf at the treeline.
    state.day = 1;
    state.timeInDay = 76;
    state.timeLabel = 'DUSK';
    state.objective = 'Night is coming — stay near the fire';
    player.x = cx - 235; player.y = cy + 40;
    player.facing = 1; player.swing = 0.55; player.health = 92; player.hunger = 78;
    inventory.wood = 6; inventory.berries = 3; inventory.stone = 2; inventory.cooked = 0;
    inventory.selected = 0;
    placeCampfire(state, cx + 40, cy + 30);
    addFence(state, cx - 60, cy + 130);
    addFence(state, cx + 30, cy + 138);
    addFence(state, cx + 120, cy + 120);
    // A pine right in front of the player, already half-chopped.
    const tree = world.trees.find((t) => t.alive);
    if (tree) { tree.x = cx - 135; tree.y = cy + 30; tree.hits = 1; tree.kind = 'pine'; }
    // Motion ghosts trailing the hero's last steps into the chop.
    player.ghosts = [
      { x: player.x - 30, y: player.y, a: 0.30 },
      { x: player.x - 58, y: player.y, a: 0.18 },
    ];
    // Wood chips mid-air from the swing + a floating pickup label.
    state.particles.push(
      { x: cx - 140, y: cy + 6, vx: 60, vy: -90, life: 0.6, max: 0.6, color: '#c89a5a', size: 4 },
      { x: cx - 132, y: cy + 10, vx: 90, vy: -60, life: 0.5, max: 0.5, color: '#a87c42', size: 3 },
      { x: cx - 148, y: cy + 2, vx: 30, vy: -120, life: 0.7, max: 0.7, color: '#d8b070', size: 4 },
    );
    state.hud.floats = [{ x: cx - 120, y: cy - 10, text: '+1 Wood', color: '#ffe9a8', until: 1e9 }];
    // Two wolves at the light's edge: one lit at the rim of the
    // firelight, one darker shape just beyond it.
    const wolf = makeWolf(cx + 265, cy - 50, 31);
    wolf.state = 'stalk'; wolf.tilt = 0.12; wolf.face = -1;
    state.wolves.push(wolf);
    const wolf2 = makeWolf(cx + 330, cy + 130, 37);
    wolf2.state = 'circle'; wolf2.tilt = -0.08; wolf2.face = -1;
    state.wolves.push(wolf2);
    state.hud.banner = { text: 'Dusk falls — gather wood before dark', until: 1e9 };
    state.camera = { x: cx - 640, y: cy - 360 };
  } else if (name === 'day') {
    // Bright day. Picking berries, inventory filling.
    state.day = 1;
    state.timeInDay = 40;
    state.timeLabel = 'DAY';
    state.objective = 'Gather berries and wood — the fire needs 5 Wood, 3 Stone';
    const bush = world.bushes.find((b) => b.berries > 0);
    if (bush) { bush.x = cx + 60; bush.y = cy + 90; }
    player.x = cx + 20; player.y = cy + 80;
    player.facing = 1; player.swing = 0; player.health = 100; player.hunger = 88;
    inventory.wood = 2; inventory.berries = 5; inventory.stone = 0; inventory.cooked = 0;
    inventory.selected = 1;
    state.hud.floats = [{ x: cx + 60, y: cy + 60, text: '+2 Berries', color: '#ff9fb0', until: 1e9 }];
    state.hud.banner = null;
    state.camera = { x: cx - 640, y: cy - 360 };
  } else if (name === 'night') {
    // Night. Wolves closing on the fire-lit camp, hatchet mid-swing.
    state.day = 1;
    state.timeInDay = 102;
    state.timeLabel = 'NIGHT';
    state.objective = 'Survive the night — stay in the firelight';
    player.x = cx - 30; player.y = cy + 60;
    player.facing = 1; player.swing = 0.5; player.health = 64; player.hunger = 52;
    inventory.wood = 9; inventory.berries = 2; inventory.stone = 4; inventory.cooked = 2;
    inventory.selected = 0;
    placeCampfire(state, cx + 40, cy + 30);
    addFence(state, cx - 60, cy + 130);
    addFence(state, cx + 120, cy + 120);
    addFence(state, cx + 170, cy - 40);
    const w1 = makeWolf(cx - 172, cy + 16, 41);
    w1.state = 'lunge'; w1.tilt = 0.22; w1.face = 1;
    const w2 = makeWolf(cx + 260, cy + 150, 53);
    w2.state = 'circle'; w2.tilt = -0.1; w2.face = -1;
    state.wolves.push(w1, w2);
    state.hud.banner = { text: 'Night falls — wolves approach', until: 1e9 };
    state.camera = { x: cx - 640, y: cy - 360 };
  } else if (name === 'dawn') {
    // Dawn of Day 2. Camp intact, fence standing, one wolf fleeing.
    state.day = 2;
    state.timeInDay = 6;
    state.timeLabel = 'DAWN';
    state.objective = 'Day 2 — the vale is quiet. Gather and rebuild.';
    player.x = cx - 40; player.y = cy + 70;
    player.facing = -1; player.swing = 0; player.health = 70; player.hunger = 44;
    inventory.wood = 9; inventory.berries = 1; inventory.stone = 4; inventory.cooked = 3;
    inventory.selected = 2;
    placeCampfire(state, cx + 40, cy + 30);
    addFence(state, cx - 60, cy + 130);
    addFence(state, cx + 120, cy + 120);
    addFence(state, cx + 170, cy - 40);
    const wolf = makeWolf(cx + 420, cy - 90, 67);
    wolf.fleeing = true; wolf.tilt = -0.18; wolf.face = 1;
    state.wolves.push(wolf);
    state.hud.banner = { text: 'Day 2 — you survived the night', until: 1e9 };
    state.camera = { x: cx - 640, y: cy - 360 };
  }
}
