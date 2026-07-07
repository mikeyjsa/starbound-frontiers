import { $, show, hide, fmt, UIState } from './dom';
import { Save } from '../systems/SaveManager';
import { Galaxy } from '../systems/GalaxyManager';
import { bus, EV, notify } from '../events';

let open = false;
let onQuit: (() => void) | null = null;
let beforeSave: (() => void) | null = null;

function slotLabel(savedAt?: number): string {
  if (!savedAt) return 'EMPTY BERTH';
  const d = new Date(savedAt);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function render() {
  const box = $('#pause-slots');
  box.innerHTML = Save.slots().map(s => `
    <div class="pause-slot">
      <div class="ps-main">
        <b>SLOT ${s.slot}</b>
        <span>${s.exists
          ? `${slotLabel(s.savedAt)} · ${fmt(s.credits ?? 0)} CR · ${(s.system ?? 'zerath').toUpperCase()}`
          : 'EMPTY BERTH'}</span>
      </div>
      <button class="btn small primary" data-save="${s.slot}">SAVE</button>
      <button class="btn small" data-load="${s.slot}" ${s.exists ? '' : 'disabled'}>LOAD</button>
    </div>`).join('');

  box.querySelectorAll<HTMLButtonElement>('button[data-save]').forEach(btn =>
    btn.addEventListener('click', () => {
      beforeSave?.();
      Save.saveToSlot(Number(btn.dataset.save));
      notify(`GAME SAVED — SLOT ${btn.dataset.save}`);
      render();
    }));
  box.querySelectorAll<HTMLButtonElement>('button[data-load]').forEach(btn =>
    btn.addEventListener('click', () => {
      if (!Save.loadSlot(Number(btn.dataset.load))) return;
      notify(`SLOT ${btn.dataset.load} LOADED`, 'story');
      PauseUI.close();
      // rebuild the world from the loaded state
      Galaxy.setSystem(Save.state.system);
      onQuit?.(); // returns to menu-less restart via the scene callback
    }));
}

function keyHandler(e: KeyboardEvent) {
  if (e.code === 'Escape') {
    e.preventDefault();
    PauseUI.close();
  }
}

export const PauseUI = {
  isOpen() { return open; },

  /**
   * onQuitOrLoad — scene callback that restarts Space (after a slot load)
   * or exits to menu (quit button). beforeSaveFn syncs ship vitals first.
   */
  init(opts: { onQuitOrLoad: () => void; onMenu: () => void; beforeSaveFn: () => void }) {
    onQuit = opts.onQuitOrLoad;
    beforeSave = opts.beforeSaveFn;
    $('#btn-pause-resume').onclick = () => PauseUI.close();
    $('#btn-pause-menu').onclick = () => {
      PauseUI.close();
      opts.onMenu();
    };
  },

  toggle() { open ? PauseUI.close() : PauseUI.open(); },

  open() {
    if (open) return;
    open = true;
    UIState.blocking++;
    bus.emit(EV.UiOpen);
    show('#pause');
    render();
    document.addEventListener('keydown', keyHandler);
  },

  close() {
    if (!open) return;
    open = false;
    UIState.blocking--;
    hide('#pause');
    document.removeEventListener('keydown', keyHandler);
    bus.emit(EV.UiClose);
  },
};
