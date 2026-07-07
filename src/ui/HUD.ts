import { $, fmt, show, hide } from './dom';
import { bus, EV } from '../events';
import { Inv } from '../systems/InventoryManager';
import { ITEMS } from '../data/items';
import { renderTracker } from './MissionTracker';

export interface HudSnapshot {
  hull: number; hullMax: number;
  shield: number; shieldMax: number;
  energy: number; energyMax: number;
  fuel: number; fuelMax: number;
  powers?: {
    barrier: boolean;
    missiles: number;
    emp: number;   // cooldown remaining, 0 = ready … 1 = just used
    blink: number;
  };
}

let bound = false;

export const HUD = {
  init() {
    show('#hud');
    if (bound) { renderTracker(); return; }
    bound = true;

    bus.on(EV.Notify, ({ text, tone }: { text: string; tone: string }) => HUD.toast(text, tone));
    bus.on(EV.ItemGained, ({ id, qty, source }: { id: string; qty: number; source: string }) => {
      if (source === 'mined' || source === 'loot' || source === 'reward' || source === 'colony') {
        HUD.toast(`+${qty} ${ITEMS[id]?.name.toUpperCase() ?? id}`);
      }
    });
    bus.on(EV.MissionUpdated, renderTracker);
    bus.on(EV.MissionCompleted, renderTracker);
    renderTracker();
  },

  hideAll() { hide('#hud'); },

  update(s: HudSnapshot) {
    setBar('hull', s.hull, s.hullMax);
    setBar('shield', s.shield, s.shieldMax);
    setBar('energy', s.energy, s.energyMax);
    setBar('fuel', s.fuel, s.fuelMax);
    $('#hud-credits').textContent = fmt(Inv.credits());
    $('#hud-rd').textContent = fmt(Inv.count('research_data'));
    $('#hud-cargo').textContent = `${Inv.used()}/${Inv.cap()}`;
    if (s.powers) {
      setPower('barrier', s.powers.barrier ? -1 : 0, s.powers.barrier ? 'ON' : 'BARRIER');
      setPower('missile', s.powers.missiles > 0 ? 0 : -2, `MSL ×${s.powers.missiles}`);
      setPower('emp', s.powers.emp, 'EMP');
      setPower('blink', s.powers.blink, 'BLINK');
    }
  },

  toast(text: string, tone = '') {
    const box = $('#toasts');
    const t = document.createElement('div');
    t.className = `toast ${tone}`;
    t.textContent = text;
    box.appendChild(t);
    setTimeout(() => t.remove(), 4200);
    while (box.children.length > 6) box.firstChild?.remove();
  },

  /** show/update the EVA oxygen bar; pass null to hide it */
  setO2(val: number | null) {
    const bar = $('.bar[data-k="o2"]');
    if (val === null) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    setBar('o2', val, 100);
  },

  prompt(text: string | null, progress?: number) {
    if (!text) { hide('#prompt'); return; }
    show('#prompt');
    $('#prompt-text').textContent = text;
    if (progress !== undefined) {
      show('#prompt-bar');
      ($('#prompt-bar i') as HTMLElement).style.width = `${Math.round(progress * 100)}%`;
    } else {
      hide('#prompt-bar');
    }
  },
};

/** cd: 0 = ready, 0..1 = cooldown fraction, -1 = active, -2 = empty */
function setPower(key: string, cd: number, label: string) {
  const pw = $(`.pw[data-k="${key}"]`);
  if (!pw) return;
  (pw.querySelector('span') as HTMLElement).textContent = label;
  pw.classList.toggle('active', cd === -1);
  pw.classList.toggle('empty', cd === -2);
  pw.classList.toggle('cooling', cd > 0);
  (pw.querySelector('i') as HTMLElement).style.width = cd > 0 ? `${Math.round(cd * 100)}%` : '0%';
}

function setBar(key: string, val: number, max: number) {
  const bar = $(`.bar[data-k="${key}"]`);
  const frac = max > 0 ? Math.max(0, Math.min(1, val / max)) : 0;
  (bar.querySelector('.bar-track i') as HTMLElement).style.width = `${frac * 100}%`;
  (bar.querySelector('.bar-num') as HTMLElement).textContent = String(Math.ceil(val));
  bar.classList.toggle('crit', frac < 0.25);
}
