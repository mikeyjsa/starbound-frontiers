import { RESEARCH, RESEARCH_CATS, type ResearchDef } from '../data/research';
import { Save } from './SaveManager';
import { Inv } from './InventoryManager';
import { bus, EV, notify } from '../events';

export const Research = {
  cats(): string[] { return RESEARCH_CATS; },
  defs(): ResearchDef[] { return RESEARCH; },

  unlocked(): boolean { return !!Save.state.flags['research_unlocked']; },

  done(id: string): boolean { return Save.state.research.includes(id); },

  available(def: ResearchDef): boolean {
    if (Research.done(def.id)) return false;
    if (def.requires && !Research.done(def.requires)) return false;
    return true;
  },

  buy(id: string): boolean {
    const def = RESEARCH.find(r => r.id === id);
    if (!def || !Research.available(def)) return false;
    if (Inv.credits() < def.cost.credits) { notify('INSUFFICIENT CREDITS', 'warn'); return false; }
    if (Inv.count('research_data') < def.cost.research_data) { notify('INSUFFICIENT RESEARCH DATA', 'warn'); return false; }
    Inv.spend(def.cost.credits);
    Inv.remove('research_data', def.cost.research_data);
    Save.state.research.push(id);
    for (const f of def.flags ?? []) {
      Save.state.flags[f] = true;
      bus.emit(EV.StoryFlag, { flag: f });
    }
    bus.emit(EV.StatsChanged);
    notify(`RESEARCH COMPLETE: ${def.name.toUpperCase()}`, 'story');
    return true;
  },
};
