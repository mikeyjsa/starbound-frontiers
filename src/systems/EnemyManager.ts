import Phaser from 'phaser';
import { PirateShip } from '../entities/PirateShip';
import { ENEMIES } from '../data/enemies';
import { type ZoneDef } from '../data/systems';
import { Galaxy } from './GalaxyManager';
import { Save } from './SaveManager';
import { Inv } from './InventoryManager';
import { ITEMS } from '../data/items';
import { bus, EV, notify } from '../events';
import type { PlayerShip } from '../entities/PlayerShip';

export class EnemyManager {
  scene: Phaser.Scene;
  group: Phaser.Physics.Arcade.Group;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.group = scene.physics.add.group();
  }

  setupZones() {
    for (const zone of Galaxy.sys().zones) {
      for (const spawn of zone.spawns) {
        for (let i = 0; i < spawn.count; i++) {
          this.spawnInZone(spawn.kind, zone, spawn.respawnMs);
        }
      }
    }
  }

  spawnInZone(kind: string, zone: ZoneDef, respawnMs: number): PirateShip {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * zone.r * 0.85;
    const ship = this.spawnAt(kind, zone.x + Math.cos(a) * r, zone.y + Math.sin(a) * r, zone);
    ship.setData('respawnMs', respawnMs);
    ship.setData('zone', zone);
    return ship;
  }

  spawnAt(kind: string, x: number, y: number, home?: { x: number; y: number; r: number }): PirateShip {
    const ship = new PirateShip(this.scene, x, y, kind, home ?? { x, y, r: 500 });
    this.group.add(ship);
    return ship;
  }

  update(dt: number, player: PlayerShip) {
    for (const child of this.group.getChildren()) {
      (child as PirateShip).aiUpdate(dt, player);
    }
  }

  /** loot=false for environmental deaths (stars, black holes) — no reward,
   *  no kill credit; the galaxy did the work, not the pilot */
  kill(ship: PirateShip, loot = true) {
    const def = ship.def;
    const { x, y } = ship;

    if (loot) {
      const credits = Phaser.Math.Between(def.credits[0], def.credits[1]);
      if (credits > 0) {
        Inv.addCredits(credits);
        notify(`+${credits} CR SALVAGED`);
      }
      for (const [item, [min, max]] of Object.entries(def.loot)) {
        const qty = Phaser.Math.Between(min, max);
        if (qty > 0) {
          const added = Inv.add(item, qty, 'loot');
          if (added > 0) notify(`+${added} ${ITEMS[item].name.toUpperCase()}`);
        }
      }
      Save.state.totals.kills[def.id] = (Save.state.totals.kills[def.id] ?? 0) + 1;
      if (def.boss) notify(`${def.name.toUpperCase()} DESTROYED`, 'story');
    }

    // schedule zone respawn
    const zone = ship.getData('zone') as ZoneDef | undefined;
    const respawnMs = ship.getData('respawnMs') as number | undefined;
    if (zone && respawnMs) {
      this.scene.time.delayedCall(respawnMs + Math.random() * respawnMs * 0.5, () => {
        if (this.scene.scene.isActive()) this.spawnInZone(def.id, zone, respawnMs);
      });
    }

    this.group.remove(ship);
    ship.destroy();
    if (loot) bus.emit(EV.EnemyKilled, { kind: def.id, x, y });
  }

  static defOf(kind: string) { return ENEMIES[kind]; }
}
