import { fmt } from './dom';
import { Upgrades } from '../systems/UpgradeManager';
import { Loadout, type LoadoutSlot } from '../systems/LoadoutManager';
import { WEAPONS, MISSILES, SHIELDS } from '../data/loadout';
import { Inv } from '../systems/InventoryManager';
import { ITEMS } from '../data/items';

function loadoutGroup(slot: LoadoutSlot, title: string, defs: { id: string; name: string; desc: string; special: string; cost: number }[]): string {
  let html = `<div class="res-cat">${title}</div>`;
  for (const def of defs) {
    const owned = Loadout.owned(def.id);
    const equipped = Loadout.equipped(slot, def.id);
    let right = '';
    if (equipped) right = '<span class="tag done">EQUIPPED</span>';
    else if (owned) right = `<button class="btn small" data-equip="${slot}:${def.id}">EQUIP</button>`;
    else {
      const can = Inv.credits() >= def.cost;
      right = `<div class="cost ${can ? '' : 'cant'}"><b>${fmt(def.cost)} CR</b></div>
        <button class="btn small ${can ? 'primary' : ''}" data-unlock="${slot}:${def.id}" ${can ? '' : 'disabled'}>INSTALL</button>`;
    }
    html += `<div class="row-card ${equipped ? '' : owned ? '' : 'locked-card'}" style="${equipped ? 'border-color:var(--acc-dim)' : ''}">
      <div class="rc-main">
        <div class="rc-title">${def.name}</div>
        <div class="rc-sub">${def.desc}<br><span style="color:var(--amber)">${def.special}</span></div>
      </div>
      <div class="rc-meta" style="display:flex;gap:12px;align-items:center">${right}</div>
    </div>`;
  }
  return html;
}

export function renderUpgrades(container: HTMLElement, rerender: () => void) {
  let html = '<div class="sv-head">SHIP SYSTEMS — <b>TALIA ROOK, CHIEF ENGINEER</b></div>';
  for (const def of Upgrades.defs()) {
    const lvl = Upgrades.level(def.id);
    const maxed = lvl >= def.max;
    const pips = Array.from({ length: def.max }, (_, i) => `<i class="${i < lvl ? 'lit' : ''}"></i>`).join('');
    let right = '';
    if (maxed) {
      right = '<span class="tag done">MAXED</span>';
    } else {
      const { credits, items } = Upgrades.cost(def.id);
      const canCredits = Inv.credits() >= credits;
      const canItems = Object.entries(items).every(([id, q]) => Inv.count(id) >= q);
      const matStr = Object.entries(items).map(([id, q]) => `+ ${q} ${ITEMS[id]?.short ?? id}`).join(' ');
      right = `<div class="cost ${canCredits && canItems ? '' : 'cant'}"><b>${fmt(credits)} CR</b> ${matStr}</div>
        <button class="btn small ${canCredits && canItems ? 'primary' : ''}" data-buy="${def.id}" ${canCredits && canItems ? '' : 'disabled'}>INSTALL MK ${lvl + 1}</button>`;
    }
    html += `<div class="row-card">
      <div class="rc-main">
        <div class="rc-title">${def.name} <span class="pips">${pips}</span></div>
        <div class="rc-sub">${def.role} — ${def.desc}</div>
      </div>
      <div class="rc-meta" style="display:flex;gap:12px;align-items:center">${right}</div>
    </div>`;
  }
  // swappable loadout — weapons, warheads, shield matrices
  html += loadoutGroup('weapon', 'CANNON LOADOUT', WEAPONS);
  html += loadoutGroup('missile', 'WARHEAD LOADOUT', MISSILES);
  html += loadoutGroup('shield', 'SHIELD MATRIX', SHIELDS);

  container.innerHTML = html;
  container.querySelectorAll<HTMLButtonElement>('button[data-buy]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (Upgrades.buy(btn.dataset.buy!)) rerender();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('button[data-unlock]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [slot, id] = btn.dataset.unlock!.split(':');
      if (Loadout.unlock(slot as LoadoutSlot, id)) rerender();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('button[data-equip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [slot, id] = btn.dataset.equip!.split(':');
      Loadout.equip(slot as LoadoutSlot, id);
      rerender();
    });
  });
}
