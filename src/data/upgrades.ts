export interface UpgradeDef {
  id: string;
  name: string;
  role: string;   // one-line summary of what it governs
  desc: string;
  max: number;
  baseCost: number;
  /** additive % per level, applied multiplicatively to base stats.
   *  Keys listed in ADD_KEYS (see UpgradeManager) are added as raw points instead. */
  mods: Record<string, number>;
  /** extra material costs when buying INTO the given level */
  matAt?: Record<number, Record<string, number>>;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'hyperdrive', name: 'Hyperdrive', role: 'Jump range & fuel draw',
    desc: 'Shorter spool, longer legs, thinner fuel bills on every jump.',
    max: 5, baseCost: 220,
    mods: { jumpFuel: -0.13, boostFuel: -0.08 },
    matAt: { 3: { titanium: 12 }, 5: { rare_crystal: 6 } },
  },
  {
    id: 'cruise_engine', name: 'Cruise Engine', role: 'Speed & handling',
    desc: 'Rebalanced thrust vanes. The ship stops arguing and starts flying.',
    max: 5, baseCost: 260,
    mods: { speed: 0.12, accel: 0.12, turn: 0.08 },
    matAt: { 3: { titanium: 10 }, 5: { rare_crystal: 5 } },
  },
  {
    id: 'shields', name: 'Deflector Shields', role: 'Capacity & recharge',
    desc: 'Layered graviton weave. Turns direct hits into bad memories.',
    max: 5, baseCost: 300,
    mods: { shieldMax: 0.2, shieldRegen: 0.14 },
    matAt: { 3: { titanium: 14 }, 5: { rare_crystal: 8 } },
  },
  {
    id: 'weapons', name: 'Pulse Cannons', role: 'Damage & fire rate',
    desc: 'Overbored emitter coils. Pirates notice the difference briefly.',
    max: 5, baseCost: 320,
    mods: { damage: 0.16, fireRate: 0.1 },
    matAt: { 3: { titanium: 12 }, 5: { cyber_core: 1 } },
  },
  {
    id: 'mining_laser', name: 'Mining Laser', role: 'Extraction & rare yield',
    desc: 'Resonance-tuned bore. Cracks rock faster, finds the good veins.',
    max: 5, baseCost: 240,
    mods: { mineSpeed: 0.22, mineRange: 0.1, rareChance: 0.02 },
    matAt: { 3: { iron: 25 }, 5: { rare_crystal: 5 } },
  },
  {
    id: 'scanner', name: 'Deep Scanner', role: 'Discovery range',
    desc: 'Wider aperture, cleaner signal. The dark gets smaller.',
    max: 5, baseCost: 200,
    mods: { scanRange: 0.18 },
    matAt: { 3: { rare_crystal: 3 }, 5: { alien_fragment: 2 } },
  },
  {
    id: 'cargo_hold', name: 'Cargo Hold', role: 'Capacity',
    desc: 'Every strut hollowed, every panel double-stacked.',
    max: 5, baseCost: 180,
    mods: { cargoCap: 0.35 },
    matAt: { 3: { iron: 30 }, 5: { titanium: 20 } },
  },
  {
    id: 'reactor', name: 'Fusion Reactor', role: 'Energy capacity & regen',
    desc: 'Hotter core, deeper capacitors. Lasers, barriers, EMPs and blinks all drink from this.',
    max: 5, baseCost: 280,
    mods: { energyMax: 0.18, energyRegen: 0.14 },
    matAt: { 3: { fuel_cells: 20 }, 5: { cyber_core: 1 } },
  },
  {
    id: 'hull_plating', name: 'Hull Plating', role: 'Structure',
    desc: 'Layered composite over the ribs. Lets you hit things less politely.',
    max: 5, baseCost: 300,
    mods: { hullMax: 0.16 },
    matAt: { 3: { iron: 30 }, 5: { titanium: 25 } },
  },
];

export function upgradeCost(def: UpgradeDef, currentLevel: number) {
  const credits = Math.round(def.baseCost * Math.pow(currentLevel + 1, 1.9));
  const items: Record<string, number> = {};
  const mats = def.matAt?.[currentLevel + 1];
  if (mats) Object.assign(items, mats);
  return { credits, items };
}
