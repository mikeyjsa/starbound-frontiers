/**
 * Ship loadout — swappable weapon, warhead, and shield-matrix types,
 * each with a distinct special behavior. Bought once at the Shipyard,
 * equipped freely after that. Multipliers stack ON TOP of the upgrade
 * marks and research, so every loadout keeps scaling all game.
 */

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  special: string;
  cost: number;            // credits to unlock (0 = starter kit)
  dmgMult: number;
  fireRateMult: number;
  speedMult: number;
  energyCost: number;      // per trigger pull
  spread?: { count: number; arc: number }; // radians total arc
  pierce?: boolean;        // bolt survives its first kill-hit
  lifespanMult?: number;
  tint: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'pulse', name: 'Pulse Cannons', cost: 0,
    desc: 'The workhorse. Balanced damage, honest energy bills.',
    special: 'No gimmicks — reliable in every fight.',
    dmgMult: 1, fireRateMult: 1, speedMult: 1, energyCost: 3, tint: 0x67f0d8,
  },
  {
    id: 'scatter', name: 'Scatter Array', cost: 900,
    desc: 'Five emitters in a fan. Devastating at knife range, confetti at distance.',
    special: 'SPECIAL — 5-bolt fan; shreds swarms and anything you can smell.',
    dmgMult: 0.5, fireRateMult: 0.8, speedMult: 0.9, energyCost: 6,
    spread: { count: 5, arc: 0.42 }, lifespanMult: 0.55, tint: 0xffb454,
  },
  {
    id: 'railgun', name: 'Helix Railgun', cost: 1600,
    desc: 'Magnetically-driven slug. Slow to cycle; the target rarely gets a say.',
    special: 'SPECIAL — pierces through the first ship it kills or wounds.',
    dmgMult: 3.4, fireRateMult: 0.32, speedMult: 1.6, energyCost: 10,
    pierce: true, lifespanMult: 1.3, tint: 0xb48cff,
  },
];

export interface MissileDef {
  id: string;
  name: string;
  desc: string;
  special: string;
  cost: number;
  dmgMult: number;
  aoeMult: number;
  cluster?: number;   // splits into N secondary blasts
  empMs?: number;     // stuns everything in the blast
  tint: number;
}

export const MISSILES: MissileDef[] = [
  {
    id: 'seeker', name: 'Seeker Missiles', cost: 0,
    desc: 'Fire-and-forget. The warhead does the negotiating.',
    special: 'No gimmicks — solid single-target punch.',
    dmgMult: 1, aoeMult: 1, tint: 0xff8433,
  },
  {
    id: 'cluster', name: 'Cluster Warheads', cost: 1100,
    desc: 'One missile, three regrets. Carpet-bombs whatever formation it lands in.',
    special: 'SPECIAL — splits into 3 secondary blasts around the impact.',
    dmgMult: 0.55, aoeMult: 0.9, cluster: 3, tint: 0xffd86b,
  },
  {
    id: 'empwarhead', name: 'EMP Warheads', cost: 1400,
    desc: 'Less bang, more silence. Fleets hate this one trick.',
    special: 'SPECIAL — stuns everything in the blast for 2.2s.',
    dmgMult: 0.5, aoeMult: 1.4, empMs: 2200, tint: 0x5aa7ff,
  },
];

export interface ShieldDef {
  id: string;
  name: string;
  desc: string;
  special: string;
  cost: number;
  drainMult: number;   // barrier hold cost multiplier
  absorbMult: number;  // energy cost per absorbed hit multiplier
  thorns?: number;     // damage dealt to nearby attackers when absorbing
  regenBonus?: number; // passive shield regen multiplier
  tint: number;
}

export const SHIELDS: ShieldDef[] = [
  {
    id: 'deflector', name: 'Deflector Matrix', cost: 0,
    desc: 'Standard graviton weave. Does what it says on the emitter.',
    special: 'No gimmicks — dependable coverage.',
    drainMult: 1, absorbMult: 1, tint: 0x67f0d8,
  },
  {
    id: 'reactive', name: 'Reactive Lattice', cost: 1200,
    desc: 'Stores every impact and spits it back as a static discharge.',
    special: 'SPECIAL — absorbing a hit zaps nearby attackers for 14 damage.',
    drainMult: 1.25, absorbMult: 1, thorns: 14, tint: 0xffb454,
  },
  {
    id: 'aegis', name: 'Aegis Weave', cost: 1500,
    desc: 'Long-cycle harmonics. Cheap to hold, quick to mend.',
    special: 'SPECIAL — barrier drains 40% less; passive shields regen 30% faster.',
    drainMult: 0.6, absorbMult: 0.8, regenBonus: 1.3, tint: 0xb48cff,
  },
];
