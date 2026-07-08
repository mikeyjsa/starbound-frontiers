import Phaser from 'phaser';
import type { PirateShip } from './PirateShip';
import type { Freighter } from './Freighter';

/**
 * Fleet-security fighter. Two modes:
 *  - station patrol: loiters near its home berth, engages anything red
 *  - convoy escort: holds formation on a freighter and dies defending it
 * Pirates ignore them (armored escort-grade plating) — their job is
 * covering fire and making the lanes feel policed, not stealing kills.
 */
export class PatrolShip extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  home: { x: number; y: number };
  follow: Freighter | null = null;
  private formationSide: number;
  private fireCd = 0;
  private loiterAngle = Math.random() * Math.PI * 2;
  private shadow: Phaser.GameObjects.Image;
  private departing = false;

  constructor(scene: Phaser.Scene, x: number, y: number, follow?: Freighter, side = 1) {
    const hd = scene.textures.exists('escort_hd');
    super(scene, x, y, hd ? 'escort_hd' : (scene.textures.exists('ship_hd') ? 'ship_hd' : 'ship'));
    this.home = { x, y };
    this.follow = follow ?? null;
    this.formationSide = side;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
    if (hd) this.setScale(58 / this.width);
    else if (scene.textures.exists('ship_hd')) { this.setScale(0.24); this.setTint(0x9adfff); }
    else this.setTint(0x9adfff);
    this.body.setMaxSpeed(this.follow ? 240 : 200);
    this.body.setDamping(true);
    this.body.setDrag(0.4, 0.4);
    this.shadow = scene.add.image(x, y + 20, 'shadow').setDepth(4).setAlpha(0.4).setScale(0.8, 0.65);
  }

  patrolUpdate(dt: number, enemies: PirateShip[]) {
    if (!this.active) return;

    // escort whose charge is gone (arrived or died): burn away and vanish
    if (this.follow && (!this.follow.active || this.departing)) {
      if (!this.departing) {
        this.departing = true;
        this.scene.tweens.add({ targets: [this, this.shadow], alpha: 0, duration: 1800, onComplete: () => this.destroy() });
      }
      this.body.setAcceleration(Math.cos(this.rotation) * 300, Math.sin(this.rotation) * 300);
      this.shadow.setPosition(this.x, this.y + 20);
      return;
    }

    // nearest hostile within response range
    let target: PirateShip | null = null;
    let bestD = this.follow ? 1050 : 1300;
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
    } else if (this.follow) {
      // formation station: flank the hauler, matched heading
      const f = this.follow;
      const px = f.x + Math.cos(f.rotation + Math.PI / 2) * 150 * this.formationSide - Math.cos(f.rotation) * 40;
      const py = f.y + Math.sin(f.rotation + Math.PI / 2) * 150 * this.formationSide - Math.sin(f.rotation) * 40;
      const d = Phaser.Math.Distance.Between(this.x, this.y, px, py);
      const a = Phaser.Math.Angle.Between(this.x, this.y, px, py);
      if (d > 40) {
        this.body.setAcceleration(Math.cos(a) * Math.min(320, d * 1.4), Math.sin(a) * Math.min(320, d * 1.4));
        this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, d > 200 ? a : f.rotation, 2.4 * dt);
      } else {
        this.body.setAcceleration(0, 0);
        this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, f.rotation, 2.4 * dt);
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
