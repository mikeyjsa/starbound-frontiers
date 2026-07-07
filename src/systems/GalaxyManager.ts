import { SYSTEMS, SYSTEM_ORDER, systemJumpCost, type SystemDef, type PlanetDef } from '../data/systems';
import { Save } from './SaveManager';
import { Upgrades } from './UpgradeManager';
import { bus, EV, notify } from '../events';
import { Inv } from './InventoryManager';
import type { ColonyState } from '../state';

export interface PoiInfo {
  id: string;
  name: string;
  x: number;
  y: number;
  kind: 'station' | 'planet' | 'field' | 'wreck' | 'beacon' | 'zone' | 'star' | 'blackhole' | 'base';
  requiresFlag?: string;
}

let poiCacheSystem: string | null = null;
let poiCache: PoiInfo[] = [];

function poisOf(sys: SystemDef): PoiInfo[] {
  const p: PoiInfo[] = [];
  for (const s of sys.stations) p.push({ id: s.id, name: s.name, x: s.x, y: s.y, kind: 'station' });
  for (const pl of sys.planets) p.push({ id: pl.id, name: pl.name, x: pl.x, y: pl.y, kind: 'planet' });
  for (const f of sys.fields) p.push({ id: f.id, name: f.name, x: f.x, y: f.y, kind: 'field' });
  for (const w of sys.wrecks) p.push({ id: w.id, name: w.name, x: w.x, y: w.y, kind: 'wreck' });
  for (const b of sys.beacons) p.push({ id: b.id, name: b.name, x: b.x, y: b.y, kind: 'beacon', requiresFlag: b.requiresFlag });
  for (const z of sys.zones) p.push({ id: z.id, name: z.name, x: z.x, y: z.y, kind: 'zone' });
  for (const c of sys.celestials) p.push({ id: c.id, name: c.name, x: c.x, y: c.y, kind: c.kind });
  for (const pb of sys.pirateBases) p.push({ id: pb.id, name: pb.name, x: pb.x, y: pb.y, kind: 'base' });
  return p;
}

export const Galaxy = {
  /* ---------------- systems ---------------- */

  systems(): SystemDef[] { return SYSTEM_ORDER.map(id => SYSTEMS[id]); },

  currentId(): string { return SYSTEMS[Save.state.system] ? Save.state.system : 'zerath'; },

  sys(): SystemDef { return SYSTEMS[Galaxy.currentId()]; },

  setSystem(id: string) {
    if (!SYSTEMS[id]) return;
    Save.state.system = id;
    poiCacheSystem = null;
  },

  world() {
    const s = Galaxy.sys();
    return { w: s.w, h: s.h };
  },

  /** flat fuel cost to hyperjump between systems, after hyperdrive discounts */
  systemJumpFuel(toId: string): number {
    const base = systemJumpCost(Galaxy.currentId(), toId);
    return base * (Upgrades.stats().jumpFuel / 4.5);
  },

  /* ---------------- POIs ---------------- */

  allPois(): PoiInfo[] {
    const id = Galaxy.currentId();
    if (poiCacheSystem !== id) {
      poiCache = poisOf(SYSTEMS[id]);
      poiCacheSystem = id;
    }
    return poiCache;
  },

  /** current system only — for proximity checks and the chart */
  poi(id: string): PoiInfo | undefined {
    return Galaxy.allPois().find(p => p.id === id);
  },

  /** searches every system — for discovery and mission bookkeeping */
  poiAnywhere(id: string): (PoiInfo & { system: string }) | undefined {
    for (const sysId of SYSTEM_ORDER) {
      const hit = poisOf(SYSTEMS[sysId]).find(p => p.id === id);
      if (hit) return { ...hit, system: sysId };
    }
    return undefined;
  },

  planetById(id: string): PlanetDef | undefined {
    for (const sysId of SYSTEM_ORDER) {
      const hit = SYSTEMS[sysId].planets.find(p => p.id === id);
      if (hit) return hit;
    }
    return undefined;
  },

  isDiscovered(id: string): boolean { return Save.state.discovered.includes(id); },

  discover(id: string): boolean {
    if (Galaxy.isDiscovered(id)) return false;
    const poi = Galaxy.poiAnywhere(id);
    if (!poi) return false;
    Save.state.discovered.push(id);
    Inv.add('research_data', 1, 'discovery');
    bus.emit(EV.Discovered, { id, name: poi.name });
    notify(`DISCOVERED: ${poi.name.toUpperCase()}`, 'story');
    return true;
  },

  /* ---------------- colonies ---------------- */

  colony(planetId: string): ColonyState {
    const st = Save.state;
    if (!st.colonies[planetId]) {
      st.colonies[planetId] = { probe: false, rig: 0, lastTick: Date.now(), stockpile: {} };
    }
    return st.colonies[planetId];
  },

  rigRates(planetId: string, level: number): Record<string, number> {
    const planet = Galaxy.planetById(planetId);
    if (!planet || level <= 0) return {};
    const mult = level * Upgrades.stats().rigOutput;
    return {
      iron: planet.rig.iron * mult,
      titanium: planet.rig.titanium * mult,
      fuel_cells: planet.rig.fuel_cells * mult,
      research_data: planet.rig.research_data * mult,
    };
  },

  stockpileCap(level: number): number {
    return Math.round(120 * level * Upgrades.stats().rigCap);
  },

  /** accrue rig production since last tick (also covers offline time) */
  accrue(planetId: string) {
    const col = Galaxy.colony(planetId);
    const now = Date.now();
    if (col.rig <= 0) { col.lastTick = now; return; }
    const mins = (now - col.lastTick) / 60000;
    if (mins < 0.05) return;
    col.lastTick = now;
    const rates = Galaxy.rigRates(planetId, col.rig);
    const cap = Galaxy.stockpileCap(col.rig);
    let total = 0;
    for (const q of Object.values(col.stockpile)) total += q;
    for (const [item, perMin] of Object.entries(rates)) {
      if (total >= cap) break;
      const gain = Math.min(perMin * mins, cap - total);
      col.stockpile[item] = (col.stockpile[item] ?? 0) + gain;
      total += gain;
    }
  },

  collectColony(planetId: string): Record<string, number> {
    Galaxy.accrue(planetId);
    const col = Galaxy.colony(planetId);
    const got: Record<string, number> = {};
    for (const [item, qty] of Object.entries(col.stockpile)) {
      const whole = Math.floor(qty);
      if (whole <= 0) continue;
      const added = Inv.add(item, whole, 'colony');
      if (added > 0) {
        got[item] = added;
        col.stockpile[item] = qty - added;
      }
    }
    return got;
  },
};
