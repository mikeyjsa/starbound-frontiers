export interface EnemyDef {
  id: string;
  name: string;
  tex: string;
  hp: number;
  speed: number;
  accel: number;
  turn: number;       // rad/s
  dmg: number;
  fireRate: number;   // volleys/s
  range: number;      // firing range
  aggro: number;      // detection range
  bulletSpeed: number;
  credits: [number, number];
  loot: Record<string, [number, number]>;
  scale: number;
  radius: number;                          // physics body radius
  behavior: 'strafe' | 'swarm' | 'heavy';  // AI profile
  twin?: boolean;                          // parallel double shot
  burst?: { count: number; gap: number };  // shots per volley, seconds apart
  bulletTint?: number;
  boss?: boolean;
}

/**
 * Enemy roles:
 *  swarm  — charges close and dogfights (interceptors, drones)
 *  strafe — orbits at mid range, flips strafe direction (scouts, hunters, gunships)
 *  heavy  — keeps its distance, turns like a barge, hits like one (destroyers, warlord)
 */
export const ENEMIES: Record<string, EnemyDef> = {
  pirate_interceptor: {
    id: 'pirate_interceptor', name: 'Pirate Interceptor', tex: 'pirate_interceptor',
    hp: 26, speed: 245, accel: 340, turn: 4.2, dmg: 4, fireRate: 2.2,
    range: 380, aggro: 1000, bulletSpeed: 560,
    credits: [12, 28], loot: { salvage_components: [0, 1] },
    scale: 1, radius: 10, behavior: 'swarm',
  },
  pirate_scout: {
    id: 'pirate_scout', name: 'Pirate Scout', tex: 'pirate_scout',
    hp: 40, speed: 190, accel: 270, turn: 3.2, dmg: 6, fireRate: 1.4,
    range: 520, aggro: 950, bulletSpeed: 540,
    credits: [20, 45], loot: { salvage_components: [0, 1] },
    scale: 1, radius: 13, behavior: 'strafe',
  },
  pirate_hunter: {
    id: 'pirate_hunter', name: 'Pirate Hunter', tex: 'pirate_hunter',
    hp: 130, speed: 155, accel: 235, turn: 2.6, dmg: 11, fireRate: 1.8,
    range: 580, aggro: 1050, bulletSpeed: 560,
    credits: [60, 110], loot: { salvage_components: [1, 2], fuel_cells: [0, 2] },
    scale: 1, radius: 15, behavior: 'strafe',
  },
  pirate_gunship: {
    id: 'pirate_gunship', name: 'Pirate Gunship', tex: 'pirate_gunship',
    hp: 230, speed: 120, accel: 175, turn: 1.9, dmg: 9, fireRate: 1.5,
    range: 580, aggro: 1100, bulletSpeed: 520, twin: true,
    credits: [110, 180], loot: { salvage_components: [2, 3], fuel_cells: [1, 2] },
    scale: 1, radius: 20, behavior: 'strafe',
  },
  pirate_destroyer: {
    id: 'pirate_destroyer', name: 'Pirate Destroyer', tex: 'pirate_destroyer',
    hp: 540, speed: 80, accel: 105, turn: 1.0, dmg: 24, fireRate: 0.45,
    range: 720, aggro: 1350, bulletSpeed: 470, burst: { count: 3, gap: 0.18 },
    credits: [260, 420], loot: { salvage_components: [3, 6], rare_crystal: [1, 2], cyber_core: [0, 1] },
    scale: 1, radius: 30, behavior: 'heavy', bulletTint: 0xff8433,
  },
  pirate_leader: {
    id: 'pirate_leader', name: 'Redscar Warlord', tex: 'pirate_leader',
    hp: 750, speed: 120, accel: 190, turn: 1.8, dmg: 16, fireRate: 0.8,
    range: 660, aggro: 1250, bulletSpeed: 600, burst: { count: 4, gap: 0.14 },
    credits: [420, 640], loot: { salvage_components: [4, 8], rare_crystal: [2, 4], cyber_core: [1, 1] },
    scale: 1, radius: 26, behavior: 'heavy', boss: true, bulletTint: 0xff8433,
  },
  ghost_drone: {
    id: 'ghost_drone', name: 'Ghost Defense Drone', tex: 'ghost_drone',
    hp: 150, speed: 170, accel: 260, turn: 3.0, dmg: 12, fireRate: 1.7,
    range: 540, aggro: 1400, bulletSpeed: 580,
    credits: [0, 0], loot: { alien_fragment: [1, 2], research_data: [2, 4] },
    scale: 1, radius: 14, behavior: 'swarm', bulletTint: 0xb48cff,
  },
};
