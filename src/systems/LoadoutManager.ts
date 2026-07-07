import { WEAPONS, MISSILES, SHIELDS, type WeaponDef, type MissileDef, type ShieldDef } from '../data/loadout';
import { Save } from './SaveManager';
import { Inv } from './InventoryManager';
import { bus, EV, notify } from '../events';

export type LoadoutSlot = 'weapon' | 'missile' | 'shield';

const DEFS: Record<LoadoutSlot, { list: { id: string; cost: number; name: string }[] }> = {
  weapon: { list: WEAPONS },
  missile: { list: MISSILES },
  shield: { list: SHIELDS },
};

function ensure() {
  const st = Save.state as any;
  if (!st.loadout) st.loadout = { weapon: 'pulse', missile: 'seeker', shield: 'deflector' };
  if (!st.loadoutOwned) st.loadoutOwned = ['pulse', 'seeker', 'deflector'];
  return st;
}

export const Loadout = {
  weapon(): WeaponDef {
    const st = ensure();
    return WEAPONS.find(w => w.id === st.loadout.weapon) ?? WEAPONS[0];
  },
  missile(): MissileDef {
    const st = ensure();
    return MISSILES.find(m => m.id === st.loadout.missile) ?? MISSILES[0];
  },
  shield(): ShieldDef {
    const st = ensure();
    return SHIELDS.find(s => s.id === st.loadout.shield) ?? SHIELDS[0];
  },

  owned(id: string): boolean {
    return ensure().loadoutOwned.includes(id);
  },

  equipped(slot: LoadoutSlot, id: string): boolean {
    return ensure().loadout[slot] === id;
  },

  unlock(slot: LoadoutSlot, id: string): boolean {
    const st = ensure();
    const def = DEFS[slot].list.find(d => d.id === id);
    if (!def || Loadout.owned(id)) return false;
    if (!Inv.spend(def.cost)) { notify('INSUFFICIENT CREDITS', 'warn'); return false; }
    st.loadoutOwned.push(id);
    Loadout.equip(slot, id);
    notify(`${def.name.toUpperCase()} INSTALLED`, 'story');
    return true;
  },

  equip(slot: LoadoutSlot, id: string) {
    const st = ensure();
    if (!Loadout.owned(id)) return;
    st.loadout[slot] = id;
    bus.emit(EV.StatsChanged);
  },
};
