import { $, show, hide, UIState } from './dom';
import { bus, EV } from '../events';
import type { DialogLine } from '../data/missions';

let queue: DialogLine[] = [];
let open = false;
let onDone: (() => void) | null = null;

function renderCurrent() {
  const line = queue[0];
  if (!line) { close(); return; }
  const initials = line.who.split(' ').map(w => w[0]).slice(-2).join('');
  $('#dialog-portrait').textContent = initials;
  $('#dialog-who').textContent = line.who;
  $('#dialog-text').textContent = line.text;
}

function advance() {
  queue.shift();
  if (queue.length === 0) close();
  else renderCurrent();
}

function close() {
  if (!open) return;
  open = false;
  hide('#dialog');
  UIState.blocking--;
  document.removeEventListener('keydown', keyHandler);
  bus.emit(EV.UiClose);
  const cb = onDone;
  onDone = null;
  cb?.();
}

function keyHandler(e: KeyboardEvent) {
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
    e.preventDefault();
    advance();
  }
}

export const Dialog = {
  isOpen() { return open; },

  play(lines: DialogLine[] | null | undefined, done?: () => void) {
    if (!lines || lines.length === 0) { done?.(); return; }
    if (open) { queue.push(...lines); return; }
    queue = [...lines];
    onDone = done ?? null;
    open = true;
    UIState.blocking++;
    bus.emit(EV.UiOpen);
    show('#dialog');
    renderCurrent();
    document.addEventListener('keydown', keyHandler);
  },

  bind() {
    $('#dialog-box').addEventListener('click', () => advance());
  },
};
