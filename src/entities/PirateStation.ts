import Phaser from 'phaser';
import type { PlayerShip } from './PlayerShip';
import type { EnemyManager } from '../systems/EnemyManager';

const MAX_HP = 1600;
const SPAWN_INTERVAL = 9000;   // ms between reinforcements
const MAX_MINIONS = 5;
const TURRET_RANGE = 820;
const TURRET_INTERVAL = 1500;  // ms
const TURRET_DMG = 18;

/**
 * A pirate fortress. Spawns reinforcements while the player is in its
 * sector and defends itself with a heavy turret. Killing it silences
 * the reinforcements until it rebuilds.
 */
export class PirateStation extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  baseId: string;
  baseName: string;
  hp = MAX_HP;
  maxHp = MAX_HP;
  private spawnAt = 0;
  private fireAt = 0;
  private minionIds = new Set<PirateShip_Like>();
  private hpBar: Phaser.GameObjects.Graphics;
  private ringSprite: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, id: string, name: string, x: number, y: number) {
    const hd = scene.textures.exists('pirate_station_hd');
    super(scene, x, y, hd ? 'pirate_station_hd' : 'pirate_station');
    this.baseId = id;
    this.baseName = name;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(9);
    if (hd) this.setScale(230 / this.width);
    this.body.setImmovable(true);
    this.body.pushable = false;
    const rad = 84 / this.scaleX;
    this.body.setCircle(rad, this.width / 2 - rad, this.height / 2 - rad);

    scene.tweens.add({ targets: this, rotation: Math.PI * 2, duration: 120000, repeat: -1 });

    this.ringSprite = scene.add.image(x, y, 'ring').setTint(0xff5d5d).setAlpha(0.25)
      .setDisplaySize(260, 260).setDepth(8);
    scene.tweens.add({ targets: this.ringSprite, alpha: 0.08, duration: 1100, yoyo: true, repeat: -1 });

    this.label = scene.add.text(x, y + 140, name.toUpperCase(), {
      fontFamily: 'Chakra Petch', fontSize: '13px', color: '#ff5d5d', letterSpacing: 3,
    }).setOrigin(0.5).setAlpha(0.8).setDepth(9);

    this.hpBar = scene.add.graphics().setDepth(30);
  }

  stationUpdate(_dt: number, player: PlayerShip, enemies: EnemyManager) {
    if (!this.active) return;
    const now = this.scene.time.now;
    const d = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    // reinforcements while the player is in the sector
    if (d < 2600 && now > this.spawnAt) {
      this.spawnAt = now + SPAWN_INTERVAL;
      // count living minions
      for (const m of this.minionIds) if (!m.active) this.minionIds.delete(m);
      if (this.minionIds.size < MAX_MINIONS) {
        const kind = Math.random() < 0.6 ? 'pirate_interceptor' : 'pirate_scout';
        const a = Math.random() * Math.PI * 2;
        const ship = enemies.spawnAt(kind, this.x + Math.cos(a) * 180, this.y + Math.sin(a) * 180,
          { x: this.x, y: this.y, r: 900 });
        this.minionIds.add(ship as unknown as PirateShip_Like);
        (this.scene as any).impact(ship.x, ship.y, 0xff5d5d);
      }
    }

    // heavy turret
    if (d < TURRET_RANGE && now > this.fireAt) {
      this.fireAt = now + TURRET_INTERVAL;
      (this.scene as any).fireStationBolt(this, player, TURRET_DMG);
    }

    // hp bar (only when damaged)
    this.hpBar.clear();
    if (this.hp < this.maxHp) {
      const w = 120;
      this.hpBar.fillStyle(0x0a0e18, 0.8).fillRect(this.x - w / 2, this.y - 132, w, 7);
      this.hpBar.fillStyle(0xff5d5d, 1).fillRect(this.x - w / 2 + 1, this.y - 131, (w - 2) * Math.max(0, this.hp / this.maxHp), 5);
    }
  }

  takeDamage(dmg: number): boolean {
    this.hp -= dmg;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(50, () => { if (this.active) this.clearTint(); });
    return this.hp <= 0;
  }

  destroy(fromScene?: boolean) {
    this.hpBar?.destroy();
    this.ringSprite?.destroy();
    this.label?.destroy();
    super.destroy(fromScene);
  }
}

// minimal structural type to avoid a circular import with PirateShip
interface PirateShip_Like { active: boolean }
