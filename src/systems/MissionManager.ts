import Phaser from 'phaser';
import { STORY, generateOffer, type MissionDef, type DialogLine } from '../data/missions';
import { Save } from './SaveManager';
import { Inv } from './InventoryManager';
import { Galaxy } from './GalaxyManager';
import { bus, EV, notify } from '../events';
import type { ActiveMission, ActiveObjective } from '../state';

const BOARD_SIZE = 3;
const MAX_ACTIVE = 4;

let initialized = false;

export const Missions = {
  init() {
    if (initialized) return;
    initialized = true;

    bus.on(EV.EnemyKilled, ({ kind }: { kind: string }) => {
      Missions.bump('kill', kind);
    });
    bus.on(EV.Scanned, ({ id }: { id: string }) => {
      Missions.bump('scan', id);
    });
    bus.on(EV.StoryFlag, ({ flag }: { flag: string }) => {
      Missions.bump('flag', flag);
    });
    // collect objectives track live cargo, so gains/removals just refresh UI
    bus.on(EV.ItemGained, () => bus.emit(EV.MissionUpdated));
    bus.on(EV.ItemRemoved, () => bus.emit(EV.MissionUpdated));
  },

  active(): ActiveMission[] { return Save.state.active; },

  /** next story mission whose prerequisites are met, if any */
  storyOffer(): MissionDef | null {
    for (const def of STORY) {
      if (Save.state.completed.includes(def.id)) continue;
      if (Save.state.active.some(m => m.id === def.id)) continue;
      const reqs = def.requiresFlags ?? [];
      if (reqs.every(f => Save.state.flags[f])) return def;
      return null; // story is a strict chain — stop at first unmet
    }
    return null;
  },

  ensureBoard() {
    const board = Save.state.board;
    const surveyables: [string, string][] = Galaxy.allPois()
      .filter(p => p.kind === 'planet' || p.kind === 'field' || p.kind === 'zone' || p.kind === 'star' || p.kind === 'blackhole')
      .map(p => [p.id, p.name]);
    while (board.length < BOARD_SIZE) {
      board.push(generateOffer(Math.random, surveyables));
    }
  },

  board(): MissionDef[] {
    Missions.ensureBoard();
    return Save.state.board;
  },

  accept(def: MissionDef): DialogLine[] | null {
    if (Save.state.active.length >= MAX_ACTIVE) {
      notify('MISSION LOG FULL', 'warn');
      return null;
    }
    const active: ActiveMission = {
      id: def.id, title: def.title, giver: def.giver, blurb: def.blurb,
      story: def.story, grantsFlags: def.grantsFlags, rewards: def.rewards, dialog: def.dialog,
      objectives: def.objectives.map(o => ({ ...o, progress: 0 })),
      spawns: def.spawns,
    };
    Save.state.active.push(active);
    Save.state.board = Save.state.board.filter(b => b.id !== def.id);
    for (const f of def.acceptFlags ?? []) {
      Save.state.flags[f] = true;
      bus.emit(EV.StoryFlag, { flag: f });
    }
    // mark mission targets on the chart
    for (const o of def.objectives) {
      if (o.kind === 'goto' || o.kind === 'scan') Galaxy.discover(o.target);
    }
    bus.emit(EV.MissionAccepted, { id: def.id });
    bus.emit(EV.MissionUpdated);
    notify(`MISSION ACCEPTED: ${def.title.toUpperCase()}`);
    return def.dialog?.accept ?? null;
  },

  /** advance matching objectives by 1 */
  bump(kind: string, target: string) {
    let changed = false;
    for (const m of Save.state.active) {
      for (const o of m.objectives) {
        if (o.kind === kind && o.target === target && o.progress < o.qty) {
          o.progress++;
          changed = true;
        }
      }
    }
    if (changed) bus.emit(EV.MissionUpdated);
  },

  /** goto objectives complete on proximity — called from SpaceScene */
  tickGoto(x: number, y: number) {
    let changed = false;
    for (const m of Save.state.active) {
      for (const o of m.objectives) {
        if (o.kind !== 'goto' || o.progress >= o.qty) continue;
        const poi = Galaxy.poi(o.target);
        if (!poi) continue;
        const d = Phaser.Math.Distance.Between(x, y, poi.x, poi.y);
        if (d < 650) {
          o.progress = o.qty;
          changed = true;
          notify(`WAYPOINT REACHED: ${poi.name.toUpperCase()}`);
        }
      }
    }
    if (changed) bus.emit(EV.MissionUpdated);
  },

  objectiveProgress(o: ActiveObjective): number {
    if (o.kind === 'collect') return Math.min(Inv.count(o.target), o.qty);
    return Math.min(o.progress, o.qty);
  },

  isComplete(m: ActiveMission): boolean {
    return m.objectives.every(o => Missions.objectiveProgress(o) >= o.qty);
  },

  turnIn(m: ActiveMission): DialogLine[] | null {
    if (!Missions.isComplete(m)) return null;
    // deliveries consume the goods
    for (const o of m.objectives) {
      if (o.kind === 'collect') {
        if (!Inv.remove(o.target, o.qty)) { notify('MISSING DELIVERY GOODS', 'warn'); return null; }
      }
    }
    if (m.rewards.credits) Inv.addCredits(m.rewards.credits);
    for (const [item, qty] of Object.entries(m.rewards.items ?? {})) {
      Inv.add(item, qty, 'reward');
    }
    for (const f of m.grantsFlags ?? []) {
      Save.state.flags[f] = true;
      bus.emit(EV.StoryFlag, { flag: f });
    }
    Save.state.active = Save.state.active.filter(a => a.id !== m.id);
    Save.state.completed.push(m.id);
    Missions.ensureBoard();
    bus.emit(EV.MissionCompleted, { id: m.id, title: m.title });
    bus.emit(EV.MissionUpdated);
    notify(`MISSION COMPLETE: ${m.title.toUpperCase()}`, 'story');
    return m.dialog?.turnIn ?? null;
  },

  abandon(m: ActiveMission) {
    if (m.story) { notify('STORY MISSIONS CANNOT BE ABANDONED', 'warn'); return; }
    Save.state.active = Save.state.active.filter(a => a.id !== m.id);
    bus.emit(EV.MissionUpdated);
    notify(`MISSION ABANDONED: ${m.title.toUpperCase()}`, 'warn');
  },

  /** hard failure — the convoy died, the window closed */
  fail(id: string) {
    const m = Save.state.active.find(a => a.id === id);
    if (!m) return;
    Save.state.active = Save.state.active.filter(a => a.id !== id);
    Missions.ensureBoard();
    bus.emit(EV.MissionUpdated);
    notify(`MISSION FAILED: ${m.title.toUpperCase()}`, 'bad');
  },
};
