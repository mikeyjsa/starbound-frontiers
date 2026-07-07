import { Upgrades } from './UpgradeManager';
import { Inv } from './InventoryManager';
import { Save } from './SaveManager';
import type { Asteroid } from '../entities/Asteroid';

/**
 * Extraction pacing lives here so mining balance is tunable in one
 * place. The scene owns the beam visuals; this owns the yields.
 */
let accum = 0;

export const Mining = {
  reset() { accum = 0; },

  /** returns list of items yielded this tick (usually empty or one) */
  tick(ast: Asteroid, dt: number): { id: string; qty: number }[] {
    const stats = Upgrades.stats();
    accum += dt * stats.mineSpeed;
    const out: { id: string; qty: number }[] = [];
    while (accum >= 1 && ast.ore > 0) {
      accum -= 1;
      const id = ast.rollYield(stats.rareChance);
      const qty = 1;
      const added = Inv.add(id, qty, 'mined');
      if (added > 0) {
        Save.state.totals.mined += added;
        out.push({ id, qty: added });
      }
      ast.deplete(1);
    }
    return out;
  },
};
