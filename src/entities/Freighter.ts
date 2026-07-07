import Phaser from 'phaser';

/**
 * Neutral cargo hauler flying point-to-point. Pirates prey on them;
 * saving one pays. Purely ambient — the world stops feeling like a
 * shooting gallery the moment somebody else has somewhere to be.
 */
export class Freighter extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  hp = 850;
  maxHp = 850;
  dest: { x: number; y: number };
  escortReward = false;   // set for skirmish-event freighters
  private shadow: Phaser.GameObjects.Image;
  private hpBar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, dest: { x: number; y: number }) {
    const hd = scene.textures.exists('freighter_hd');
    super(scene, x, y, hd ? 'freighter_hd' : 'freighter');
    this.dest = dest;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
    this.body.setMaxSpeed(95);
    if (hd) this.setScale(110 / this.width); // 256px bake → ~110px hauler
    const r = 20 / this.scaleX;
    this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    this.setRotation(Phaser.Math.Angle.Between(x, y, dest.x, dest.y));
    this.shadow = scene.add.image(x, y + 24, 'shadow').setDepth(4).setAlpha(0.45).setScale(1.4, 1);
    this.hpBar = scene.add.graphics().setDepth(30);
  }

  /** returns true when it has reached its destination (despawn me) */
  freighterUpdate(dt: number): boolean {
    if (!this.active) return false;
    const a = Phaser.Math.Angle.Between(this.x, this.y, this.dest.x, this.dest.y);
    this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, a, 0.9 * dt);
    this.body.setVelocity(Math.cos(this.rotation) * 95, Math.sin(this.rotation) * 95);
    this.shadow.setPosition(this.x, this.y + 24);
    this.shadow.rotation = this.rotation;
    this.hpBar.clear();
    if (this.hp < this.maxHp) {
      const w = 60;
      this.hpBar.fillStyle(0x0a0e18, 0.8).fillRect(this.x - w / 2, this.y - 40, w, 5);
      this.hpBar.fillStyle(0x67f0d8, 1).fillRect(this.x - w / 2 + 1, this.y - 39, (w - 2) * Math.max(0, this.hp / this.maxHp), 3);
    }
    return Phaser.Math.Distance.Between(this.x, this.y, this.dest.x, this.dest.y) < 220;
  }

  takeDamage(dmg: number): boolean {
    this.hp -= dmg;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(50, () => { if (this.active) this.clearTint(); });
    return this.hp <= 0;
  }

  destroy(fromScene?: boolean) {
    this.shadow?.destroy();
    this.hpBar?.destroy();
    super.destroy(fromScene);
  }
}
