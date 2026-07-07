import { UPGRADES, upgradeCost, type UpgradeDef } from '../data/upgrades';
import { RESEARCH } from '../data/research';
import { Save } from './SaveManager';
import { bus, EV, notify } from '../events';

export interface Stats {
  hullMax: number; shieldMax: number; shieldRegen: number;
  energyMax: number; energyRegen: number; fuelMax: number;
  speed: number; accel: number; turn: number;
  damage: number; fireRate: number; bulletSpeed: number;
  mineSpeed: number; mineRange: number; rareChance: number;
  scanRange: number; cargoCap: number;
  boostMult: number; boostEnergy: number; boostFuel: number;
  jumpFuel: number; // fuel per 1000 units jumped
  rigOutput: number; rigCap: number;
}

export const BASE_STATS: Stats = {
  hullMax: 100, shieldMax: 60, shieldRegen: 6,
  energyMax: 100, energyRegen: 14, fuelMax: 100,
  speed: 280, accel: 440, turn: 3.4,
  damage: 10, fireRate: 4, bulletSpeed: 780,
  mineSpeed: 1.15, mineRange: 280, rareChance: 0.05,
  scanRange: 780, cargoCap: 60,
  boostMult: 1.85, boostEnergy: 16, boostFuel: 2.2,
  jumpFuel: 4.5,
  rigOutput: 1, rigCap: 1,
};

/** stat keys whose mods add raw points instead of multiplying */
const ADD_KEYS = new Set(['rareChance']);

let dirty = true;
let cache: Stats = { ...BASE_STATS };

function applyMods(s: Stats, mods: Record<string, number>, levels = 1) {
  for (const [k, per] of Object.entries(mods)) {
    const key = k as keyof Stats;
    if (!(key in s)) continue;
    if (ADD_KEYS.has(k)) s[key] += per * levels;
    else s[key] *= 1 + per * levels;
  }
}

export const Upgrades = {
  defs(): UpgradeDef[] { return UPGRADES; },

  level(id: string): number { return Save.state.upgrades[id] ?? 0; },

  cost(id: string) {
    const def = UPGRADES.find(u => u.id === id)!;
    return upgradeCost(def, Upgrades.level(id));
  },

  buy(id: string): boolean {
    const def = UPGRADES.find(u => u.id === id);
    if (!def) return false;
    const lvl = Upgrades.level(id);
    if (lvl >= def.max) return false;
    const { credits, items } = upgradeCost(def, lvl);
    const st = Save.state;
    if (st.credits < credits) { notify('INSUFFICIENT CREDITS', 'warn'); return false; }
    for (const [item, qty] of Object.entries(items)) {
      if ((st.cargo[item] ?? 0) < qty) { notify('MISSING MATERIALS', 'warn'); return false; }
    }
    st.credits -= credits;
    for (const [item, qty] of Object.entries(items)) {
      st.cargo[item] = (st.cargo[item] ?? 0) - qty;
      bus.emit(EV.ItemRemoved, { id: item, qty });
    }
    st.upgrades[id] = lvl + 1;
    Upgrades.markDirty();
    bus.emit(EV.CreditsChanged);
    bus.emit(EV.StatsChanged);
    notify(`${def.name.toUpperCase()} → MK ${lvl + 2}`);
    return true;
  },

  markDirty() { dirty = true; },

  stats(): Stats {
    if (!dirty) return cache;
    const s: Stats = { ...BASE_STATS };
    for (const def of UPGRADES) {
      const lvl = Upgrades.level(def.id);
      if (lvl > 0) applyMods(s, def.mods, lvl);
    }
    for (const nodeId of Save.state.research) {
      const node = RESEARCH.find(r => r.id === nodeId);
      if (node?.mods) applyMods(s, node.mods);
    }
    s.jumpFuel = Math.max(0.8, s.jumpFuel);
    s.boostFuel = Math.max(0.5, s.boostFuel);
    cache = s;
    dirty = false;
    return s;
  },
};

bus.on(EV.StatsChanged, () => Upgrades.markDirty());
