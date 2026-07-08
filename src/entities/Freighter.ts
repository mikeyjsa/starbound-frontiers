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
  missionId?: string;     // set for convoy-escort contract freighters
  private shadow: Phaser.GameObjects.Image;
  private hpBar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, dest: { x: number; y: number }) {
    const hd = scene.textures.exists('freighter_hd');
    super(scene, x, y, hd ? 'freighter_hd' : 'freighter');
    this.dest = dest;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
    this.body.setMaxSpeed(70); // capital ships don't hurry
    // a proper bulk hauler — bigger than anything else on the lanes
    this.setScale(hd ? 240 / this.width : 2.1);
    const r = 42 / this.scaleX;
    this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    this.setRotation(Phaser.Math.Angle.Between(x, y, dest.x, dest.y));
    this.shadow = scene.add.image(x, y + 34, 'shadow').setDepth(4).setAlpha(0.5).setScale(3.2, 1.6);
    this.hpBar = scene.add.graphics().setDepth(30);
  }

  /** returns true when it has reached its destination (despawn me) */
  freighterUpdate(dt: number): boolean {
    if (!this.active) return false;
    const a = Phaser.Math.Angle.Between(this.x, this.y, this.dest.x, this.dest.y);
    this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, a, 0.6 * dt);
    this.body.setVelocity(Math.cos(this.rotation) * 70, Math.sin(this.rotation) * 70);
    this.shadow.setPosition(this.x, this.y + 34);
    this.shadow.rotation = this.rotation;
    this.hpBar.clear();
    if (this.hp < this.maxHp) {
      const w = 130;
      this.hpBar.fillStyle(0x0a0e18, 0.8).fillRect(this.x - w / 2, this.y - 76, w, 6);
      this.hpBar.fillStyle(0x67f0d8, 1).fillRect(this.x - w / 2 + 1, this.y - 75, (w - 2) * Math.max(0, this.hp / this.maxHp), 4);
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
