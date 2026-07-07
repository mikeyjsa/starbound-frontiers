import { $, show, hide, fmt, UIState } from './dom';
import { Galaxy } from '../systems/GalaxyManager';
import { Inv } from '../systems/InventoryManager';
import { Save } from '../systems/SaveManager';
import { ITEMS } from '../data/items';
import { bus, EV, notify } from '../events';
import type { PlanetDef } from '../data/systems';

const PROBE_COST = 200;
const RIG_BASE_COST = 500;
const RIG_MAX = 3;

/** hd texture key → baked sprite file, for the modal's planet portrait */
const HD_FILES: Record<string, string> = {
  planet_rocky_hd: 'planet-rocky.png',
  planet_opal_hd: 'planet-opal.png',
  planet_volcanic_hd: 'planet-volcanic.png',
  planet_ice_hd: 'planet-ice.png',
  planet_alien_hd: 'planet-alien.png',
};

let open = false;
let current: PlanetDef | null = null;

function rigCost(level: number) {
  return { credits: RIG_BASE_COST * (level + 1), iron: 20 * (level + 1) };
}

function render() {
  if (!current) return;
  const p = current;
  Galaxy.accrue(p.id);
  const col = Galaxy.colony(p.id);
  const frame = $('#planet-frame');
  const probesUnlocked = !!Save.state.flags['probes_unlocked'];

  const art = p.hd && HD_FILES[p.hd] ? `<img class="pl-art" src="/sprites/${HD_FILES[p.hd]}" alt="">` : '';
  const scan = p.eva.nodes.map(([id]) => ITEMS[id]?.name ?? id).slice(0, 3).join(' · ');
  let html = `${art}
    <div class="pl-kicker">ORBITAL OPERATIONS // ${p.id.toUpperCase()}</div>
    <h2>${p.name.toUpperCase()}</h2>
    <p class="pl-desc">${p.blurb}</p>
    <p class="pl-desc" style="color:var(--acc)">SURFACE SCAN: ${scan} detected planetside — launch the lander to harvest on foot.</p>`;

  if (!probesUnlocked) {
    html += `<p class="pl-desc" style="color:var(--amber)">Survey probes are locked. Dr Voss holds the schematics — finish what you started at the Silent Wreck.</p>
      <div class="pl-actions"><button class="btn" data-act="close">LEAVE ORBIT</button></div>`;
    frame.innerHTML = html;
    wire();
    return;
  }

  if (!col.probe) {
    html += `<p class="pl-desc">No survey data. Deploy a probe to map ore veins and unlock rig deployment.</p>
      <div class="pl-actions">
        <button class="btn primary" data-act="probe" ${Inv.credits() < PROBE_COST ? 'disabled' : ''}>DEPLOY PROBE — ${PROBE_COST} CR</button>
        <button class="btn" data-act="close">LEAVE ORBIT</button>
      </div>`;
  } else {
    const rates = Galaxy.rigRates(p.id, Math.max(col.rig, 1));
    html += `<div class="pl-stock">`;
    if (col.rig > 0) {
      for (const [item, qty] of Object.entries(col.stockpile)) {
        if (Math.floor(qty) <= 0) continue;
        html += `<div class="chip"><b>${fmt(qty)}</b><span>${ITEMS[item]?.short ?? item}</span></div>`;
      }
      if (Object.values(col.stockpile).every(q => Math.floor(q) <= 0)) {
        html += `<div class="chip"><b>—</b><span>STOCKPILE EMPTY</span></div>`;
      }
    } else {
      html += `<div class="chip"><b>SURVEYED</b><span>VEINS MAPPED</span></div>`;
    }
    html += `</div>`;

    html += `<div class="pl-actions">`;
    html += `<button class="btn primary" data-act="lander">LAUNCH LANDER — EVA</button>`;
    if (col.rig > 0) {
      html += `<button class="btn primary" data-act="collect">COLLECT STOCKPILE</button>`;
    }
    if (col.rig < RIG_MAX) {
      const cost = rigCost(col.rig);
      const can = Inv.credits() >= cost.credits && Inv.count('iron') >= cost.iron;
      const label = col.rig === 0 ? 'BUILD MINING RIG' : `UPGRADE RIG → MK ${col.rig + 1}`;
      html += `<button class="btn" data-act="rig" ${can ? '' : 'disabled'}>${label} — ${fmt(cost.credits)} CR + ${cost.iron} FE</button>`;
    }
    html += `<button class="btn" data-act="close">LEAVE ORBIT</button></div>`;

    const rateStr = Object.entries(rates).map(([i, r]) => `${ITEMS[i]?.short} ${r.toFixed(1)}/min`).join(' · ');
    html += `<div class="pl-note">RIG MK ${col.rig} ${col.rig > 0 ? '' : '(projected MK 1)'} — ${rateStr} — stockpile cap ${Galaxy.stockpileCap(Math.max(col.rig, 1))}. Rigs keep working while you fly.</div>`;
  }

  frame.innerHTML = html;
  wire();
}

function wire() {
  $('#planet-frame').querySelectorAll<HTMLButtonElement>('button[data-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act!;
      const p = current!;
      const col = Galaxy.colony(p.id);
      if (act === 'close') { PlanetUI.close(); return; }
      if (act === 'lander') {
        const planetId = p.id;
        PlanetUI.close();
        bus.emit(EV.LanderLaunch, { planetId });
        return;
      }
      if (act === 'probe') {
        if (!Inv.spend(PROBE_COST)) return;
        col.probe = true;
        Save.state.flags[`${p.id}_probe`] = true;
        bus.emit(EV.StoryFlag, { flag: `${p.id}_probe` });
        notify(`PROBE DEPLOYED — ${p.name.toUpperCase()} SURVEYED`, 'story');
        render();
        return;
      }
      if (act === 'rig') {
        const cost = rigCost(col.rig);
        if (Inv.credits() < cost.credits || Inv.count('iron') < cost.iron) return;
        Inv.spend(cost.credits);
        Inv.remove('iron', cost.iron);
        col.rig++;
        col.lastTick = Date.now();
        if (col.rig === 1) {
          Save.state.flags[`${p.id}_rig`] = true;
          bus.emit(EV.StoryFlag, { flag: `${p.id}_rig` });
        }
        notify(`MINING RIG MK ${col.rig} ONLINE`, 'story');
        render();
        return;
      }
      if (act === 'collect') {
        const got = Galaxy.collectColony(p.id);
        if (Object.keys(got).length === 0) notify('NOTHING TO COLLECT YET', 'warn');
        render();
      }
    });
  });
}

function keyHandler(e: KeyboardEvent) {
  if (e.code === 'Escape' || e.code === 'KeyE') {
    e.preventDefault();
    PlanetUI.close();
  }
}

export const PlanetUI = {
  isOpen() { return open; },

  open(planet: PlanetDef) {
    if (open) return;
    open = true;
    current = planet;
    UIState.blocking++;
    bus.emit(EV.UiOpen);
    show('#planet');
    render();
    // delay so the same E keypress doesn't instantly close it
    setTimeout(() => document.addEventListener('keydown', keyHandler), 150);
  },

  close() {
    if (!open) return;
    open = false;
    current = null;
    UIState.blocking--;
    hide('#planet');
    document.removeEventListener('keydown', keyHandler);
    bus.emit(EV.UiClose);
  },
};
