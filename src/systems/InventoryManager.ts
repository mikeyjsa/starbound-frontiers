import { ITEMS } from '../data/items';
import { Save } from './SaveManager';
import { Upgrades } from './UpgradeManager';
import { bus, EV, notify } from '../events';

export const Inv = {
  credits(): number { return Save.state.credits; },

  addCredits(n: number) {
    Save.state.credits += Math.round(n);
    bus.emit(EV.CreditsChanged);
  },

  spend(n: number): boolean {
    if (Save.state.credits < n) return false;
    Save.state.credits -= Math.round(n);
    bus.emit(EV.CreditsChanged);
    return true;
  },

  count(id: string): number { return Save.state.cargo[id] ?? 0; },

  /** cargo units used (weightless items don't count) */
  used(): number {
    let n = 0;
    for (const [id, qty] of Object.entries(Save.state.cargo)) {
      if (!ITEMS[id]?.weightless) n += qty;
    }
    return n;
  },

  cap(): number { return Math.round(Upgrades.stats().cargoCap); },

  /** returns quantity actually added (may be clamped by cargo space) */
  add(id: string, qty: number, source = 'misc'): number {
    const def = ITEMS[id];
    let addQty = qty;
    if (!def?.weightless) {
      const space = Inv.cap() - Inv.used();
      addQty = Math.max(0, Math.min(qty, space));
      if (addQty < qty) notify('CARGO HOLD FULL', 'warn');
    }
    if (addQty > 0) {
      Save.state.cargo[id] = (Save.state.cargo[id] ?? 0) + addQty;
      bus.emit(EV.ItemGained, { id, qty: addQty, source });
    }
    return addQty;
  },

  remove(id: string, qty: number): boolean {
    if (Inv.count(id) < qty) return false;
    Save.state.cargo[id] -= qty;
    if (Save.state.cargo[id] <= 0) delete Save.state.cargo[id];
    bus.emit(EV.ItemRemoved, { id, qty });
    return true;
  },

  sell(id: string, qty: number): number {
    const def = ITEMS[id];
    if (!def?.sellable) return 0;
    const n = Math.min(qty, Inv.count(id));
    if (n <= 0) return 0;
    Inv.remove(id, n);
    const total = n * def.price;
    Inv.addCredits(total);
    return total;
  },
};
