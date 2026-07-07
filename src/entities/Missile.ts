import Phaser from 'phaser';
import type { PirateShip } from './PirateShip';

const TURN = 3.8;        // rad/s homing agility
const ACCEL = 950;
const MAX_SPEED = 660;
const LIFESPAN = 3600;   // ms

export class Missile extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  dmg: number;
  aoe = 140;
  target: PirateShip | null = null;
  private bornAt: number;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene, x: number, y: number, rotation: number, dmg: number, inherit: Phaser.Math.Vector2) {
    super(scene, x, y, 'missile');
    this.dmg = dmg;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(16);
    this.setRotation(rotation);
    this.body.setMaxSpeed(MAX_SPEED);
    this.body.setVelocity(
      Math.cos(rotation) * 300 + inherit.x * 0.6,
      Math.sin(rotation) * 300 + inherit.y * 0.6,
    );
    this.bornAt = scene.time.now;
    this.trail = scene.add.particles(0, 0, 'glow', {
      speed: { min: 4, max: 26 },
      scale: { start: 0.28, end: 0 },
      alpha: { start: 0.8, end: 0 },
      lifespan: 380,
      frequency: 14,
      tint: 0xff8433,
    }).setDepth(15);
  }

  get expired(): boolean {
    return this.scene.time.now - this.bornAt > LIFESPAN;
  }

  /** steer toward the nearest live target; returns true while flying */
  steer(dt: number, enemies: PirateShip[]) {
    if (!this.target || !this.target.active) {
      this.target = null;
      let bestD = 1500;
      for (const e of enemies) {
        if (!e.active) continue;
        const d = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
        if (d < bestD) { bestD = d; this.target = e; }
      }
    }
    if (this.target) {
      const want = Phaser.Math.Angle.Between(this.x, this.y, this.target.x, this.target.y);
      this.setRotation(Phaser.Math.Angle.RotateTo(this.rotation, want, TURN * dt));
    }
    this.body.velocity.x += Math.cos(this.rotation) * ACCEL * dt;
    this.body.velocity.y += Math.sin(this.rotation) * ACCEL * dt;
    this.trail.setPosition(this.x - Math.cos(this.rotation) * 12, this.y - Math.sin(this.rotation) * 12);
  }

  destroy(fromScene?: boolean) {
    const trail = this.trail;
    trail.emitting = false;
    this.scene?.time.delayedCall(400, () => trail.destroy());
    super.destroy(fromScene);
  }
}
