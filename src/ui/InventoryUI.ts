import { $, show, hide, fmt } from './dom';
import { Save } from '../systems/SaveManager';
import { Inv } from '../systems/InventoryManager';
import { ITEMS } from '../data/items';

let open = false;

export const InventoryUI = {
  isOpen() { return open; },

  toggle() { open ? InventoryUI.close() : InventoryUI.open(); },

  open() {
    open = true;
    show('#inv');
    InventoryUI.render();
  },

  close() {
    open = false;
    hide('#inv');
  },

  render() {
    if (!open) return;
    $('#inv-cap').textContent = `${Inv.used()} / ${Inv.cap()} UNITS`;
    const list = $('#inv-list');
    const entries = Object.entries(Save.state.cargo).filter(([, q]) => q > 0);
    if (entries.length === 0) {
      list.innerHTML = '<div class="empty-note">HOLD EMPTY — GO FIND SOMETHING</div>';
      return;
    }
    list.innerHTML = entries.map(([id, qty]) => {
      const def = ITEMS[id];
      const val = def?.sellable ? `${fmt(def.price * qty)} cr` : def?.weightless ? 'data' : '—';
      return `<div class="inv-item">
        <span class="inv-swatch" style="background:${def?.color ?? '#888'}"></span>
        <span class="inv-name">${def?.name ?? id}</span>
        <span class="inv-qty">×${qty}</span>
        <span class="inv-val">${val}</span>
      </div>`;
    }).join('');
  },
};
