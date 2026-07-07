export interface ResearchDef {
  id: string;
  cat: string;
  name: string;
  desc: string;
  cost: { credits: number; research_data: number };
  requires?: string;
  mods?: Record<string, number>; // same semantics as upgrade mods
  flags?: string[];
}

export const RESEARCH_CATS = ['Propulsion', 'Weapons', 'Shields', 'Mining', 'Science', 'Empire'];

export const RESEARCH: ResearchDef[] = [
  // ---- Propulsion ----
  {
    id: 'ion_wake', cat: 'Propulsion', name: 'Ion Wake Shaping',
    desc: 'Trim the exhaust cone. +10% cruise speed.',
    cost: { credits: 350, research_data: 6 }, mods: { speed: 0.1 },
  },
  {
    id: 'spool_theory', cat: 'Propulsion', name: 'Spool Theory',
    desc: 'Pre-charge the hyperdrive coils. -18% jump fuel cost.',
    cost: { credits: 600, research_data: 12 }, requires: 'ion_wake', mods: { jumpFuel: -0.18 },
  },
  // ---- Weapons ----
  {
    id: 'focus_lenses', cat: 'Weapons', name: 'Focus Lenses',
    desc: 'Tighter beam collimation. +12% weapon damage.',
    cost: { credits: 400, research_data: 7 }, mods: { damage: 0.12 },
  },
  {
    id: 'cyclotron_feed', cat: 'Weapons', name: 'Cyclotron Feed',
    desc: 'Faster charge cycling. +15% fire rate.',
    cost: { credits: 700, research_data: 14 }, requires: 'focus_lenses', mods: { fireRate: 0.15 },
  },
  // ---- Shields ----
  {
    id: 'capacitor_banks', cat: 'Shields', name: 'Capacitor Banks',
    desc: 'Deeper reserves. +20% shield capacity.',
    cost: { credits: 450, research_data: 8 }, mods: { shieldMax: 0.2 },
  },
  {
    id: 'harmonic_recharge', cat: 'Shields', name: 'Harmonic Recharge',
    desc: 'Phase-locked regeneration. +20% shield recharge.',
    cost: { credits: 700, research_data: 13 }, requires: 'capacitor_banks', mods: { shieldRegen: 0.2 },
  },
  // ---- Mining ----
  {
    id: 'resonant_bores', cat: 'Mining', name: 'Resonant Bores',
    desc: 'Shatter rock along its own fault lines. +25% extraction speed.',
    cost: { credits: 400, research_data: 7 }, mods: { mineSpeed: 0.25 },
  },
  {
    id: 'deep_spectra', cat: 'Mining', name: 'Deep Spectra',
    desc: 'Read the veins before you cut. +4% rare crystal chance.',
    cost: { credits: 650, research_data: 12 }, requires: 'resonant_bores', mods: { rareChance: 0.04 },
  },
  // ---- Science ----
  {
    id: 'long_eyes', cat: 'Science', name: 'Long Eyes Array',
    desc: 'Extended sensor sweep. +25% discovery range.',
    cost: { credits: 380, research_data: 6 }, mods: { scanRange: 0.25 },
  },
  {
    id: 'signal_decoding', cat: 'Science', name: 'Signal Decoding',
    desc: 'Voss’s cipher work. Required to read the black box — and whatever answers it.',
    cost: { credits: 900, research_data: 20 }, requires: 'long_eyes', flags: ['decoder'],
  },
  // ---- Empire ----
  {
    id: 'colony_logistics', cat: 'Empire', name: 'Colony Logistics',
    desc: 'Scheduled haulers and honest manifests. +30% mining rig output.',
    cost: { credits: 500, research_data: 9 }, mods: { rigOutput: 0.3 },
  },
  {
    id: 'orbital_depots', cat: 'Empire', name: 'Orbital Depots',
    desc: 'Rigs bank more before choking. +50% colony stockpile cap.',
    cost: { credits: 800, research_data: 15 }, requires: 'colony_logistics', mods: { rigCap: 0.5 },
  },
];
