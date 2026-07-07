import Phaser from 'phaser';
import type { PirateShip } from './PirateShip';

/**
 * Hub-security corvette. Loiters near its station and pours fire into
 * anything red that wanders too close. Pirates ignore it (it's armored
 * escort-grade plating) — its job is flavor and covering fire, not
 * stealing the player's fights.
 */
export class PatrolShip extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  home: { x: number; y: number };
  private fireCd = 0;
  private loiterAngle = Math.random() * Math.PI * 2;
  private shadow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, scene.textures.exists('ship_hd') ? 'ship_hd' : 'ship');
    this.home = { x, y };
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
    if (scene.textures.exists('ship_hd')) this.setScale(0.24);
    this.setTint(0x9adfff);
    this.body.setMaxSpeed(200);
    this.body.setDamping(true);
    this.body.setDrag(0.4, 0.4);
    this.shadow = scene.add.image(x, y + 20, 'shadow').setDepth(4).setAlpha(0.4).setScale(0.8, 0.65);
  }

  patrolUpdate(dt: number, enemies: PirateShip[]) {
    if (!this.active) return;
    // nearest hostile within response range
    let target: PirateShip | null = null;
    let bestD = 1300;
    for (const e of enemies) {
      if (!e.active) continue;
      const d = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
      if (d < bestD) { bestD = d; target = e; }
    }
    if (target) {
      const a = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, a, 3 * dt);
      const hold = bestD > 420 ? 1 : -0.4; // keep gun range
      this.body.setAcceleration(Math.cos(a) * 260 * hold, Math.sin(a) * 260 * hold);
      this.fireCd -= dt;
      if (this.fireCd <= 0 && bestD < 640 && Math.abs(Phaser.Math.Angle.Wrap(this.rotation - a)) < 0.4) {
        this.fireCd = 0.5;
        (this.scene as any).firePatrolBolt(this);
      }
    } else {
      // lazy loiter ring around home
      this.loiterAngle += 0.25 * dt;
      const lx = this.home.x + Math.cos(this.loiterAngle) * 380;
      const ly = this.home.y + Math.sin(this.loiterAngle) * 380;
      const a = Phaser.Math.Angle.Between(this.x, this.y, lx, ly);
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, a, 1.6 * dt);
      this.body.setAcceleration(Math.cos(a) * 120, Math.sin(a) * 120);
    }
    this.shadow.setPosition(this.x, this.y + 20);
    this.shadow.rotation = this.rotation;
  }

  destroy(fromScene?: boolean) {
    this.shadow?.destroy();
    super.destroy(fromScene);
  }
}
