// Lastlight Vale — inventory, building and cooking. Every number the
// HUD shows comes from here, so the HUD can never invent a resource.
import { CAMPFIRE_COST, FENCE_COST, MAX_FENCE, BERRY_HUNGER, COOKED_HUNGER } from './config.js';

export function makeInventory() {
  return { wood: 0, berries: 0, stone: 0, cooked: 0, selected: 0 };
}

export function addItem(inv, kind, n) {
  inv[kind] = (inv[kind] || 0) + n;
}

export function canBuildCampfire(inv) {
  return inv.wood >= CAMPFIRE_COST.wood && inv.stone >= CAMPFIRE_COST.stone;
}

export function buildCampfire(inv) {
  if (!canBuildCampfire(inv)) return false;
  inv.wood -= CAMPFIRE_COST.wood;
  inv.stone -= CAMPFIRE_COST.stone;
  return true;
}

export function canBuildFence(inv, fenceCount) {
  return inv.wood >= FENCE_COST.wood && fenceCount < MAX_FENCE;
}

export function buildFence(inv) {
  if (inv.wood < FENCE_COST.wood) return false;
  inv.wood -= FENCE_COST.wood;
  return true;
}

// Cook one raw berry into a cooked berry at a lit campfire.
export function cookBerry(inv) {
  if (inv.berries < 1) return false;
  inv.berries -= 1;
  inv.cooked += 1;
  return true;
}

export function eatBerry(inv) {
  if (inv.berries > 0) { inv.berries -= 1; return BERRY_HUNGER; }
  if (inv.cooked > 0) { inv.cooked -= 1; return COOKED_HUNGER; }
  return 0;
}

export const SLOT_NAMES = ['Wood', 'Berries', 'Stone'];
export const SLOT_KEYS = ['wood', 'berries', 'stone'];
