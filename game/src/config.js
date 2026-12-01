// Lastlight Vale — tuning constants. One place for every number the
// systems share, so a balance change never needs a hunt through files.
export const WORLD_W = 2200;
export const WORLD_H = 1500;
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const DAY_LENGTH = 120; // seconds per full day
export const DAWN_END = 18; // dawn 0..18
export const DAY_END = 68; // day 18..68
export const DUSK_END = 88; // dusk 68..88, night 88..120

export const CAMPFIRE_COST = { wood: 5, stone: 3 };
export const FENCE_COST = { wood: 3 };
export const MAX_FENCE = 6;

export const PLAYER_SPEED = 210;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SEC = 0.45; // ~3.7 minutes from full to empty
export const BERRY_HUNGER = 12;
export const COOKED_HUNGER = 30;
export const WOLF_BITE_DAMAGE = 9;
export const HATCHET_DAMAGE = 34;
export const HATCHET_RANGE = 78;
export const HATCHET_ARC = 1.9; // radians either side of facing
export const WOLF_HEALTH = 68;
export const FIRE_LIGHT_RADIUS = 260;
export const LANTERN_RADIUS = 150;
export const NIGHTS_TO_WIN = 3;
