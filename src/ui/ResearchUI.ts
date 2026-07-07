import { fmt } from './dom';
import { Research } from '../systems/ResearchManager';
import { Inv } from '../systems/InventoryManager';

export function renderResearch(container: HTMLElement, rerender: () => void) {
  if (!Research.unlocked()) {
    container.innerHTML = `<div class="sv-head">RESEARCH ANNEX — <b>SEALED</b></div>
      <div class="empty-note">THE ANNEX DOORS ARE LOCKED.<br><br>Dr Voss controls access. Bring her what she's asked for.</div>`;
    return;
  }
  let html = `<div class="sv-head">RESEARCH ANNEX — <b>DR ELARA VOSS</b> · ${fmt(Inv.count('research_data'))} RESEARCH DATA BANKED</div>`;
  for (const cat of Research.cats()) {
    const nodes = Research.defs().filter(r => r.cat === cat);
    if (nodes.length === 0) continue;
    html += `<div class="res-cat">${cat.toUpperCase()}</div>`;
    for (const def of nodes) {
      const done = Research.done(def.id);
      const locked = !done && !!def.requires && !Research.done(def.requires);
      const canC = Inv.credits() >= def.cost.credits;
      const canD = Inv.count('research_data') >= def.cost.research_data;
      let right = '';
      if (done) right = '<span class="tag done">COMPLETE</span>';
      else if (locked) right = `<div class="cost">requires ${Research.defs().find(r => r.id === def.requires)?.name ?? def.requires}</div>`;
      else right = `<div class="cost ${canC && canD ? '' : 'cant'}"><b>${fmt(def.cost.credits)} CR</b> + ${def.cost.research_data} RD</div>
        <button class="btn small ${canC && canD ? 'primary' : ''}" data-res="${def.id}" ${canC && canD ? '' : 'disabled'}>RESEARCH</button>`;
      html += `<div class="row-card ${done ? 'done-card' : ''} ${locked ? 'locked-card' : ''}">
        <div class="rc-main">
          <div class="rc-title">${def.name}</div>
          <div class="rc-sub">${def.desc}</div>
        </div>
        <div class="rc-meta" style="display:flex;gap:12px;align-items:center">${right}</div>
      </div>`;
    }
  }
  container.innerHTML = html;
  container.querySelectorAll<HTMLButtonElement>('button[data-res]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (Research.buy(btn.dataset.res!)) rerender();
    });
  });
}
