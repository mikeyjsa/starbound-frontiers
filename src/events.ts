import Phaser from 'phaser';

/**
 * Global event bus. Every gameplay mutation announces itself here.
 * This is the seam for future co-op multiplayer: a NetAdapter can
 * subscribe to these events, serialize them, and replay them on a
 * second client without touching game logic.
 */
export const bus = new Phaser.Events.EventEmitter();

export const EV = {
  ItemGained: 'item-gained',        // { id, qty, source }
  ItemRemoved: 'item-removed',      // { id, qty }
  CreditsChanged: 'credits-changed',
  EnemyKilled: 'enemy-killed',      // { kind, x, y }
  Scanned: 'scanned',               // { id }
  Discovered: 'discovered',         // { id, name }
  StoryFlag: 'story-flag',          // { flag }
  MissionAccepted: 'mission-accepted',
  MissionUpdated: 'mission-updated',
  MissionCompleted: 'mission-completed', // { id, title }
  StatsChanged: 'stats-changed',    // upgrades / research bought
  Notify: 'notify',                 // { text, tone: ''|'warn'|'bad'|'story' }
  Dialog: 'dialog',                 // { lines: [{who, text}] }
  UiOpen: 'ui-open',
  UiClose: 'ui-close',
  LanderLaunch: 'lander-launch',   // { planetId }
  WalkStation: 'walk-station',     // { stationId, name }
} as const;

export function notify(text: string, tone: '' | 'warn' | 'bad' | 'story' = '') {
  bus.emit(EV.Notify, { text, tone });
}
