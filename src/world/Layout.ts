/** Shared world measurements (metres). Every system uses these instead of magic numbers. */
export const LAYOUT = {
  boardingHouse: { x1: -13.4, x2: 13.4, z1: -5.2, z2: 5.2, height: 3.2 },
  playerUnit: { x1: -12.8, x2: -8.4, z1: -5.2, z2: -1.8 },
  unitB: { x1: -8.4, x2: -4.0, z1: -5.2, z2: -1.8 },
  unitC: { x1: 1.6, x2: 5.2, z1: -5.2, z2: -1.8 },
  corridor: { x1: -13.4, x2: 13.4, z1: -1.8, z2: 1.2 },
  kitchen: { x1: 6.2, x2: 12.4, z1: -1.8, z2: 1.2 },
  bathroom: { x1: 0.8, x2: 4.0, z1: -1.8, z2: 1.2 },
  vestibule: { x1: -4.0, x2: 0.8, z1: -5.2, z2: -1.8 },
  street: {
    nearSidewalk: { z1: -8.6, z2: -5.2 },
    road: { z1: -12.4, z2: -8.6 },
    farSidewalk: { z1: -15.8, z2: -12.4 },
  },
  campus: { gateZ: -24, nearZ: -30, farZ: -58 },
  playerStart: { x: -9.6, z: -3.4 },
  playerRadius: 0.3,
};

export const PLAYER_HEIGHT = 1.68;

export const ZONES = {
  bedroom: { x1: LAYOUT.playerUnit.x1, x2: LAYOUT.playerUnit.x2, z1: LAYOUT.playerUnit.z1, z2: LAYOUT.playerUnit.z2 },
  corridor: { x1: LAYOUT.corridor.x1, x2: LAYOUT.corridor.x2, z1: LAYOUT.corridor.z1, z2: LAYOUT.corridor.z2 },
  kitchen: { x1: LAYOUT.kitchen.x1, x2: LAYOUT.kitchen.x2, z1: LAYOUT.kitchen.z1, z2: LAYOUT.kitchen.z2 },
  bathroom: { x1: LAYOUT.bathroom.x1, x2: LAYOUT.bathroom.x2, z1: LAYOUT.bathroom.z1, z2: LAYOUT.bathroom.z2 },
  campus: { x1: -22, x2: 22, z1: -58, z2: -23 },
  street: { x1: -16, x2: 16, z1: -16.5, z2: -5.0 },
};

export function insideZone(point: { x: number; z: number }, zone: { x1: number; x2: number; z1: number; z2: number }, margin = 0.15) {
  return point.x > zone.x1 + margin && point.x < zone.x2 - margin && point.z > zone.z1 + margin && point.z < zone.z2 - margin;
}
