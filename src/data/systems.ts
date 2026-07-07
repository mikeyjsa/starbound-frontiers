/**
 * THE GALAXY — multiple star systems reachable by hyperjump.
 *  core     — safe-ish, trade, story start (Zerath Quadrant)
 *  frontier — better ore, heavier pirates (Vantar Reach)
 *  dark     — ghost ships, singularities, alien salvage (Kharon Deep)
 * Every POI id is globally unique so discovery/missions work across systems.
 */

export interface StationDef { id: string; name: string; x: number; y: number }
export interface SurfaceProfile {
  ground: number;                 // ground tint for lander EVA
  nodes: [string, number][];      // surface resource nodes [itemId, weight]
}
export interface PlanetDef {
  id: string; name: string; x: number; y: number; tint: number;
  blurb: string;
  surface: number;                              // collision radius (world units)
  gravity: { influence: number; pull: number }; // pull = accel at surface, inverse-square falloff
  hd?: string;                                  // optional baked sprite texture key
  eva: SurfaceProfile;
  rig: { iron: number; titanium: number; fuel_cells: number; research_data: number }; // per-minute at rig lvl 1
}
export interface CelestialDef {
  id: string; name: string; kind: 'star' | 'blackhole';
  x: number; y: number;
  surface: number;      // star photosphere / event horizon radius
  influence: number;    // gravity influence radius
  pull: number;         // accel at surface, inverse-square falloff
  hazard: number;       // damage/s at surface edge (stars), fades to 0 at hazardRadius
  hazardRadius: number;
  tex: string;
  hd?: string;
}
export interface FieldDef {
  id: string; name: string; x: number; y: number; r: number; count: number;
  yields: [string, number][];
}
export interface WreckDef { id: string; name: string; x: number; y: number }
export interface BeaconDef { id: string; name: string; x: number; y: number; requiresFlag?: string }
export interface ZoneDef {
  id: string; name: string; x: number; y: number; r: number; danger: boolean;
  spawns: { kind: string; count: number; respawnMs: number }[];
}
export interface BaseDef { id: string; name: string; x: number; y: number }

export interface SystemDef {
  id: string;
  name: string;
  tier: 'core' | 'frontier' | 'dark';
  desc: string;
  w: number; h: number;
  entry: { x: number; y: number }; // arrival point for inter-system jumps
  stations: StationDef[];
  planets: PlanetDef[];
  celestials: CelestialDef[];
  fields: FieldDef[];
  wrecks: WreckDef[];
  beacons: BeaconDef[];
  zones: ZoneDef[];
  pirateBases: BaseDef[];
}

/* ============================================================
   ZERATH QUADRANT — core system, story start
   ============================================================ */
const ZERATH: SystemDef = {
  id: 'zerath',
  name: 'Zerath Quadrant',
  tier: 'core',
  desc: 'Registered space. Triton Hub keeps the lights on and the pirates ambitious.',
  w: 12000, h: 9000,
  entry: { x: 2700, y: 4700 },
  stations: [
    { id: 'triton_hub', name: 'Triton Hub', x: 1900, y: 4600 },
  ],
  planets: [
    {
      id: 'vorga9', name: 'Vorga-9', x: 3300, y: 7300, tint: 0xb0614a,
      blurb: 'Airless, rust-red, and honeycombed with ore. Nobody comes here for the view.',
      surface: 205, gravity: { influence: 950, pull: 55 }, hd: 'planet_rocky_hd',
      eva: { ground: 0x7a4535, nodes: [['iron', 50], ['titanium', 25], ['fuel_cells', 15], ['rare_crystal', 10]] },
      rig: { iron: 3, titanium: 1.2, fuel_cells: 0.8, research_data: 0.25 },
    },
    {
      id: 'opaline', name: 'Opaline', x: 2100, y: 1500, tint: 0x7fd4c4,
      blurb: 'A jewel of methane ice over titanium veins. Pretty from orbit; pretty is where it ends.',
      surface: 205, gravity: { influence: 950, pull: 55 }, hd: 'planet_opal_hd',
      eva: { ground: 0x3d6b62, nodes: [['titanium', 40], ['rare_crystal', 25], ['iron', 20], ['fuel_cells', 15]] },
      rig: { iron: 1.4, titanium: 2.4, fuel_cells: 1, research_data: 0.4 },
    },
  ],
  celestials: [
    {
      id: 'zerath_prime', name: 'Zerath Prime', kind: 'star', x: 7600, y: 4300,
      surface: 300, influence: 2400, pull: 230, hazard: 26, hazardRadius: 950,
      tex: 'sun', hd: 'star_hd',
    },
    {
      id: 'the_maw', name: 'The Maw', kind: 'blackhole', x: 11000, y: 8200,
      surface: 150, influence: 2800, pull: 950, hazard: 0, hazardRadius: 0,
      tex: 'blackhole', hd: 'blackhole_hd',
    },
  ],
  fields: [
    {
      id: 'ironwake', name: 'Ironwake Asteroid Field', x: 5400, y: 2900, r: 1500, count: 42,
      yields: [['iron', 60], ['titanium', 24], ['fuel_cells', 11], ['rare_crystal', 5]],
    },
    {
      id: 'redscar_fringe', name: 'Red Scar Fringe', x: 8500, y: 6500, r: 1100, count: 18,
      yields: [['titanium', 40], ['rare_crystal', 22], ['iron', 22], ['fuel_cells', 16]],
    },
  ],
  wrecks: [
    { id: 'silent_wreck', name: 'The Silent Wreck', x: 10300, y: 1600 },
  ],
  beacons: [
    { id: 'distress_beacon', name: 'Distress Beacon', x: 6900, y: 1400, requiresFlag: 'beacon_active' },
  ],
  zones: [
    {
      id: 'ironwake_drift', name: 'Ironwake Drift', x: 5400, y: 2900, r: 1650, danger: false,
      spawns: [
        { kind: 'pirate_scout', count: 2, respawnMs: 60000 },
        { kind: 'pirate_interceptor', count: 3, respawnMs: 50000 },
      ],
    },
    {
      id: 'red_scar', name: 'Red Scar Zone', x: 9100, y: 6900, r: 1750, danger: true,
      spawns: [
        { kind: 'pirate_hunter', count: 3, respawnMs: 75000 },
        { kind: 'pirate_gunship', count: 2, respawnMs: 90000 },
        { kind: 'pirate_interceptor', count: 2, respawnMs: 55000 },
        { kind: 'pirate_destroyer', count: 1, respawnMs: 150000 },
        { kind: 'pirate_leader', count: 1, respawnMs: 240000 },
      ],
    },
  ],
  pirateBases: [
    { id: 'redscar_bastion', name: 'Redscar Bastion', x: 9600, y: 7350 },
  ],
};

/* ============================================================
   VANTAR REACH — frontier system, rich and rough
   ============================================================ */
const VANTAR: SystemDef = {
  id: 'vantar',
  name: 'Vantar Reach',
  tier: 'frontier',
  desc: 'Past the registry line. Better ore, worse neighbours, one relay station holding the door.',
  w: 16000, h: 12000,
  entry: { x: 2800, y: 6200 },
  stations: [
    { id: 'vantar_relay', name: 'Vantar Relay', x: 2200, y: 6000 },
  ],
  planets: [
    {
      id: 'ashfall', name: 'Ashfall', x: 12800, y: 8800, tint: 0xa06a45,
      blurb: 'Volcanic dust from pole to pole. The titanium practically mines itself; staying alive is the fee.',
      surface: 230, gravity: { influence: 1050, pull: 62 }, hd: 'planet_volcanic_hd',
      eva: { ground: 0x5e3d2a, nodes: [['titanium', 45], ['iron', 30], ['rare_crystal', 20], ['fuel_cells', 5]] },
      rig: { iron: 2, titanium: 3.2, fuel_cells: 0.6, research_data: 0.3 },
    },
    {
      id: 'veil', name: 'Veil', x: 5200, y: 9600, tint: 0x6a9cc4,
      blurb: 'A frozen ocean world wrapped in permanent fog. Fuel ice all the way down.',
      surface: 215, gravity: { influence: 1000, pull: 58 }, hd: 'planet_ice_hd',
      eva: { ground: 0x33475e, nodes: [['fuel_cells', 40], ['iron', 25], ['titanium', 20], ['rare_crystal', 15]] },
      rig: { iron: 1, titanium: 0.8, fuel_cells: 3, research_data: 0.35 },
    },
  ],
  celestials: [
    {
      id: 'vantar_prime', name: 'Vantar Prime', kind: 'star', x: 9000, y: 3000,
      surface: 280, influence: 2300, pull: 215, hazard: 24, hazardRadius: 900,
      tex: 'sun', hd: 'star_hd',
    },
  ],
  fields: [
    {
      id: 'vantar_belt', name: 'Vantar Belt', x: 7800, y: 7200, r: 2000, count: 56,
      yields: [['titanium', 38], ['iron', 28], ['rare_crystal', 20], ['fuel_cells', 14]],
    },
    {
      id: 'edge_shoals', name: 'Edge Shoals', x: 13400, y: 3400, r: 1400, count: 30,
      yields: [['iron', 45], ['fuel_cells', 30], ['titanium', 20], ['rare_crystal', 5]],
    },
  ],
  wrecks: [],
  beacons: [],
  zones: [
    {
      id: 'belt_claim', name: 'Belt Claim', x: 7800, y: 7200, r: 2100, danger: false,
      spawns: [
        { kind: 'pirate_hunter', count: 3, respawnMs: 75000 },
        { kind: 'pirate_gunship', count: 2, respawnMs: 90000 },
        { kind: 'pirate_interceptor', count: 3, respawnMs: 55000 },
      ],
    },
    {
      id: 'reach_marches', name: 'Reach Marches', x: 13200, y: 9200, r: 1900, danger: true,
      spawns: [
        { kind: 'pirate_destroyer', count: 2, respawnMs: 150000 },
        { kind: 'pirate_gunship', count: 2, respawnMs: 90000 },
        { kind: 'pirate_hunter', count: 2, respawnMs: 75000 },
      ],
    },
  ],
  pirateBases: [
    { id: 'reachwatch_bastion', name: 'Reachwatch Bastion', x: 13600, y: 9700 },
  ],
};

/* ============================================================
   KHARON DEEP — dark sector. No stations. No help.
   ============================================================ */
const KHARON: SystemDef = {
  id: 'kharon',
  name: 'Kharon Deep',
  tier: 'dark',
  desc: 'Charts end here. Ghost signals, a hungry singularity, and salvage that predates the charts.',
  w: 16000, h: 12000,
  entry: { x: 2400, y: 2400 },
  stations: [],
  planets: [
    {
      id: 'sepulchre', name: 'Sepulchre', x: 3000, y: 8800, tint: 0x8a7fb0,
      blurb: 'A tidally-locked husk. Something built structures on the dark side, and then stopped.',
      surface: 220, gravity: { influence: 1000, pull: 60 }, hd: 'planet_alien_hd',
      eva: { ground: 0x3b3550, nodes: [['alien_fragment', 35], ['rare_crystal', 28], ['titanium', 25], ['ancient_tech', 12]] },
      rig: { iron: 0.8, titanium: 1, fuel_cells: 0.5, research_data: 1.2 },
    },
  ],
  celestials: [
    {
      id: 'kharon_singularity', name: 'Kharon Singularity', kind: 'blackhole', x: 8600, y: 6000,
      surface: 190, influence: 3600, pull: 1200, hazard: 0, hazardRadius: 0,
      tex: 'blackhole', hd: 'blackhole_hd',
    },
  ],
  fields: [
    {
      id: 'kharon_shards', name: 'Kharon Shards', x: 12400, y: 3200, r: 1600, count: 34,
      yields: [['rare_crystal', 34], ['titanium', 26], ['alien_fragment', 14], ['iron', 26]],
    },
    {
      id: 'whisper_drift', name: 'Whisper Drift', x: 3600, y: 5200, r: 1500, count: 28,
      yields: [['iron', 34], ['rare_crystal', 26], ['titanium', 24], ['alien_fragment', 16]],
    },
  ],
  wrecks: [
    { id: 'drowned_choir', name: 'The Drowned Choir', x: 13600, y: 9600 },
  ],
  beacons: [],
  zones: [
    {
      id: 'choir_watch', name: 'Choir Watch', x: 13600, y: 9600, r: 1500, danger: true,
      spawns: [
        { kind: 'ghost_drone', count: 3, respawnMs: 90000 },
      ],
    },
    {
      id: 'deep_hunters', name: 'Deep Hunters', x: 6200, y: 8600, r: 1800, danger: true,
      spawns: [
        { kind: 'ghost_drone', count: 2, respawnMs: 90000 },
        { kind: 'pirate_destroyer', count: 1, respawnMs: 180000 },
        { kind: 'pirate_hunter', count: 2, respawnMs: 80000 },
      ],
    },
  ],
  pirateBases: [],
};

export const SYSTEMS: Record<string, SystemDef> = {
  zerath: ZERATH,
  vantar: VANTAR,
  kharon: KHARON,
};

export const SYSTEM_ORDER = ['zerath', 'vantar', 'kharon'];

/** flat hyperjump fuel cost between systems (before hyperdrive discounts) */
export function systemJumpCost(fromId: string, toId: string): number {
  const a = SYSTEM_ORDER.indexOf(fromId);
  const b = SYSTEM_ORDER.indexOf(toId);
  return 18 + Math.abs(a - b) * 14;
}
