import { $ } from './dom';
import { Missions } from '../systems/MissionManager';

export function renderTracker() {
  const box = $('#tracker');
  const active = Missions.active();
  if (active.length === 0) { box.innerHTML = ''; return; }
  let html = '<h4>MISSION LOG</h4>';
  for (const m of active) {
    html += `<div class="trk-mission"><div class="trk-title">${m.title}</div>`;
    for (const o of m.objectives) {
      const p = Missions.objectiveProgress(o);
      const done = p >= o.qty;
      const count = o.qty > 1 ? ` — ${p}/${o.qty}` : '';
      html += `<div class="trk-obj ${done ? 'done' : ''}">${o.label}${count}</div>`;
    }
    html += '</div>';
  }
  box.innerHTML = html;
}
