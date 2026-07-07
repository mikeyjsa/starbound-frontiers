import { $, show, hide, fmt } from './dom';
import { Missions } from '../systems/MissionManager';
import { Inv } from '../systems/InventoryManager';
import { Save } from '../systems/SaveManager';
import { Research } from '../systems/ResearchManager';
import { Upgrades } from '../systems/UpgradeManager';
import { ITEMS } from '../data/items';
import { renderUpgrades } from './UpgradeUI';
import { renderResearch } from './ResearchUI';
import { Dialog } from './Dialog';
import { bus, EV, notify } from '../events';
import type { MissionDef } from '../data/missions';
import type { PlayerShip } from '../entities/PlayerShip';

const TABS = [
  { id: 'missions', label: 'MISSION BOARD' },
  { id: 'market', label: 'TRADE TERMINAL' },
  { id: 'upgrades', label: 'SHIPYARD' },
  { id: 'research', label: 'RESEARCH ANNEX' },
  { id: 'hangar', label: 'HANGAR' },
];

let currentTab = 'missions';
let player: PlayerShip | null = null;
let onUndock: (() => void) | null = null;
let bound = false;
let tickerTimer: ReturnType<typeof setInterval> | null = null;

const TICKER_LINES = [
  '<b>TRAFFIC</b> — outbound lane 3 clear; hauler convoy inbound from the belt',
  '<b>MARKET</b> — foundry paying spot rates on titanium until further notice',
  '<b>SECURITY</b> — pirate activity elevated beyond the registry line. Fly armed.',
  '<b>ANNEX</b> — Dr Voss requests any recovered signal fragments, no questions asked',
  '<b>HANGAR</b> — bay crews remind pilots that scorch marks are not a paint scheme',
  '<b>NOTICE</b> — unlicensed salvage of registered wrecks is theft. Nice haul, though.',
  '<b>CANTINA</b> — soup of the cycle: nutrient paste, now with colour',
  '<b>PSA</b> — the singularity is not a shortcut. Traffic control keeps a list.',
];

function objLine(label: string, p: number, qty: number): string {
  const done = qty > 0 && p >= qty;
  return `<div class="trk-obj ${done ? 'done' : ''}">${label}${qty > 1 ? ` — ${p}/${qty}` : ''}</div>`;
}

function rewardStr(m: MissionDef | { rewards: MissionDef['rewards'] }): string {
  const parts: string[] = [];
  if (m.rewards.credits) parts.push(`${fmt(m.rewards.credits)} CR`);
  for (const [id, q] of Object.entries(m.rewards.items ?? {})) {
    parts.push(`${q} ${ITEMS[id]?.short ?? id}`);
  }
  return parts.join(' + ');
}

/* ---------------- MISSIONS TAB ---------------- */
function renderMissions(view: HTMLElement) {
  let html = '<div class="sv-head">CONTRACTS & DIRECTIVES — <b>TRITON HUB OPERATIONS</b></div>';

  // active missions
  const active = Missions.active();
  if (active.length > 0) {
    html += '<div class="res-cat">ACTIVE</div>';
    for (const m of active) {
      const complete = Missions.isComplete(m);
      html += `<div class="row-card">
        <div class="rc-main">
          <div class="rc-title">${m.title}${m.story ? '<span class="tag story">STORY</span>' : ''}</div>
          <div class="rc-sub">${m.giver}</div>
          <div class="rc-objs">${m.objectives.map(o => objLine(o.label, Missions.objectiveProgress(o), o.qty)).join('')}</div>
        </div>
        <div class="rc-meta" style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">
          <div>${rewardStr(m)}</div>
          ${complete
            ? `<button class="btn small primary" data-turnin="${m.id}">TURN IN</button>`
            : m.story ? '' : `<button class="btn small danger" data-abandon="${m.id}">ABANDON</button>`}
        </div>
      </div>`;
    }
  }

  // story offer
  const story = Missions.storyOffer();
  if (story) {
    html += '<div class="res-cat">PRIORITY DIRECTIVE</div>';
    html += `<div class="row-card">
      <div class="rc-main">
        <div class="rc-title">${story.title}<span class="tag story">STORY</span></div>
        <div class="rc-sub">${story.giver} — ${story.blurb}</div>
      </div>
      <div class="rc-meta" style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">
        <div>${rewardStr(story)}</div>
        <button class="btn small primary" data-accept="${story.id}">ACCEPT</button>
      </div>
    </div>`;
  }

  // job board
  html += '<div class="res-cat">OPEN CONTRACTS</div>';
  const board = Missions.board();
  if (board.length === 0) html += '<div class="empty-note">BOARD CLEARED — CHECK BACK LATER</div>';
  for (const m of board) {
    html += `<div class="row-card">
      <div class="rc-main">
        <div class="rc-title">${m.title}</div>
        <div class="rc-sub">${m.giver} — ${m.blurb}</div>
        <div class="rc-objs">${m.objectives.map(o => objLine(o.label, 0, 0)).join('')}</div>
      </div>
      <div class="rc-meta" style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">
        <div>${rewardStr(m)}</div>
        <button class="btn small" data-accept="${m.id}">ACCEPT</button>
      </div>
    </div>`;
  }

  view.innerHTML = html;

  view.querySelectorAll<HTMLButtonElement>('button[data-accept]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.accept!;
      const def = id === story?.id ? story : Missions.board().find(b => b.id === id);
      if (!def) return;
      const lines = Missions.accept(def);
      renderTab();
      Dialog.play(lines);
    });
  });
  view.querySelectorAll<HTMLButtonElement>('button[data-turnin]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = Missions.active().find(a => a.id === btn.dataset.turnin);
      if (!m) return;
      const lines = Missions.turnIn(m);
      renderTab();
      Dialog.play(lines);
    });
  });
  view.querySelectorAll<HTMLButtonElement>('button[data-abandon]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = Missions.active().find(a => a.id === btn.dataset.abandon);
      if (m) { Missions.abandon(m); renderTab(); }
    });
  });
}

/* ---------------- MARKET TAB ---------------- */
function renderMarket(view: HTMLElement) {
  let html = `<div class="sv-head">COMMODITY EXCHANGE — <b>${fmt(Inv.credits())} CR ON ACCOUNT</b></div>`;
  const sellable = Object.entries(Save.state.cargo)
    .filter(([id, q]) => q > 0 && ITEMS[id]?.sellable);
  if (sellable.length === 0) {
    html += '<div class="empty-note">NOTHING TO SELL — THE IRONWAKE IS FULL OF ROCKS. HINT, HINT.</div>';
  } else {
    for (const [id, qty] of sellable) {
      const def = ITEMS[id];
      html += `<div class="row-card">
        <div class="rc-main">
          <div class="rc-title"><span class="inv-swatch" style="background:${def.color};display:inline-block;margin-right:8px"></span>${def.name} ×${qty}</div>
          <div class="rc-sub">${def.desc}</div>
        </div>
        <div class="rc-meta" style="display:flex;gap:10px;align-items:center">
          <div class="cost"><b>${fmt(def.price)} CR</b>/unit</div>
          <button class="btn small" data-sell1="${id}">SELL 1</button>
          <button class="btn small primary" data-sellall="${id}">SELL ALL (${fmt(def.price * qty)})</button>
        </div>
      </div>`;
    }
  }
  view.innerHTML = html;
  view.querySelectorAll<HTMLButtonElement>('button[data-sell1]').forEach(btn =>
    btn.addEventListener('click', () => { Inv.sell(btn.dataset.sell1!, 1); renderTab(); }));
  view.querySelectorAll<HTMLButtonElement>('button[data-sellall]').forEach(btn =>
    btn.addEventListener('click', () => {
      const id = btn.dataset.sellall!;
      const got = Inv.sell(id, Inv.count(id));
      if (got > 0) notify(`SOLD — +${fmt(got)} CR`);
      renderTab();
    }));
}

/* ---------------- HANGAR TAB ---------------- */
function renderHangar(view: HTMLElement) {
  if (!player) return;
  const s = Upgrades.stats();
  const hullMissing = Math.ceil(s.hullMax - player.hull);
  const fuelMissing = Math.ceil(s.fuelMax - player.fuel);
  const repairCost = hullMissing * 2;
  const fuelCost = fuelMissing * 1;
  view.innerHTML = `
    <div class="sv-head">HANGAR SERVICES — <b>BERTH 7</b></div>
    <div class="hangar-stat"><span>HULL INTEGRITY</span><b>${Math.ceil(player.hull)} / ${Math.round(s.hullMax)}</b></div>
    <div class="hangar-stat"><span>FUEL RESERVE</span><b>${Math.floor(player.fuel)} / ${Math.round(s.fuelMax)}</b></div>
    <div class="hangar-stat"><span>SHIELD EMITTERS</span><b>RECHARGED ON DOCK</b></div>
    <div class="hangar-stat"><span>MISSILE RACK</span><b>${Inv.count('missile')} SEEKERS LOADED</b></div>
    <div style="display:flex;gap:12px;margin-top:20px;flex-wrap:wrap">
      <button class="btn ${hullMissing > 0 ? 'primary' : ''}" id="btn-repair" ${hullMissing > 0 && Inv.credits() >= repairCost ? '' : 'disabled'}>
        REPAIR HULL — ${fmt(repairCost)} CR</button>
      <button class="btn ${fuelMissing > 0 ? 'primary' : ''}" id="btn-refuel" ${fuelMissing > 0 && Inv.credits() >= fuelCost ? '' : 'disabled'}>
        REFUEL — ${fmt(fuelCost)} CR</button>
      <button class="btn" id="btn-missiles" ${Inv.credits() >= 200 ? '' : 'disabled'}>
        RESTOCK 5 MISSILES — 200 CR</button>
      <button class="btn primary" id="btn-concourse">WALK THE CONCOURSE — EVA</button>
    </div>
    <div class="pl-note" style="margin-top:18px">Docking fees waived for registered frontier pilots. The Hub wants you alive; dead pilots buy nothing.</div>`;
  view.querySelector('#btn-repair')?.addEventListener('click', () => {
    if (Inv.spend(repairCost)) { player!.hull = s.hullMax; notify('HULL RESTORED'); renderTab(); }
  });
  view.querySelector('#btn-refuel')?.addEventListener('click', () => {
    if (Inv.spend(fuelCost)) { player!.fuel = s.fuelMax; notify('TANKS FULL'); renderTab(); }
  });
  view.querySelector('#btn-missiles')?.addEventListener('click', () => {
    if (Inv.spend(200)) { Inv.add('missile', 5, 'reward'); notify('MISSILE RACK RELOADED'); renderTab(); }
  });
  view.querySelector('#btn-concourse')?.addEventListener('click', () => {
    const name = $('#station-name').textContent ?? 'Station';
    StationUI.close();
    bus.emit(EV.WalkStation, { name });
  });
}

/* ---------------- FRAME ---------------- */
function renderTabs() {
  const nav = $('#station-tabs');
  nav.innerHTML = TABS.map(t => {
    const locked = t.id === 'research' && !Research.unlocked();
    return `<button class="stab ${t.id === currentTab ? 'on' : ''} ${locked ? 'locked' : ''}" data-tab="${t.id}">${t.label}${locked ? ' ▲' : ''}</button>`;
  }).join('');
  nav.querySelectorAll<HTMLButtonElement>('.stab').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab!;
      renderTabs();
      renderTab();
    });
  });
}

function renderTab() {
  const view = $('#station-view');
  switch (currentTab) {
    case 'missions': renderMissions(view); break;
    case 'market': renderMarket(view); break;
    case 'upgrades': renderUpgrades(view, renderTab); break;
    case 'research': renderResearch(view, renderTab); break;
    case 'hangar': renderHangar(view); break;
  }
}

export const StationUI = {
  open(name: string, p: PlayerShip, undock: () => void) {
    player = p;
    onUndock = undock;
    currentTab = 'missions';
    $('#station-name').textContent = name.toUpperCase();
    // shields recharge for free while docked
    p.shield = Upgrades.stats().shieldMax;
    p.energy = Upgrades.stats().energyMax;
    show('#station');
    if (!bound) {
      bound = true;
      $('#btn-undock').addEventListener('click', () => {
        StationUI.close();
        onUndock?.();
      });
    }
    renderTabs();
    renderTab();

    // rolling station feed
    if (tickerTimer) clearInterval(tickerTimer);
    let idx = Math.floor(Math.random() * TICKER_LINES.length);
    const ticker = $('#station-ticker');
    ticker.innerHTML = TICKER_LINES[idx];
    tickerTimer = setInterval(() => {
      idx = (idx + 1) % TICKER_LINES.length;
      ticker.innerHTML = TICKER_LINES[idx];
    }, 6000);
  },

  close() {
    hide('#station');
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    player = null;
  },
};
