import Phaser from 'phaser';
import type { FieldDef } from '../data/systems';

export class Asteroid extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  ore: number;
  maxOre: number;
  field: FieldDef;
  private shadow: Phaser.GameObjects.Image;
  onDepleted?: (a: Asteroid) => void;

  constructor(scene: Phaser.Scene, x: number, y: number, field: FieldDef) {
    const v = Math.floor(Math.random() * 3);
    const hd = scene.textures.exists(`asteroid_${v}_hd`);
    super(scene, x, y, hd ? `asteroid_${v}_hd` : `asteroid_${v}`);
    this.field = field;
    this.maxOre = 8 + Math.floor(Math.random() * 9);
    this.ore = this.maxOre;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(10);
    // hd bakes are 256px vs the 64px procedural rocks — same on-screen size
    const scale = (0.7 + Math.random() * 0.7) * (hd ? 0.25 : 1);
    this.setScale(scale);
    this.setRotation(Math.random() * Math.PI * 2);
    this.body.setImmovable(true);
    this.body.pushable = false;
    const rad = this.width * 0.42;
    this.body.setCircle(rad, this.width / 2 - rad, this.height / 2 - rad);
    this.shadow = scene.add.image(x + 6, y + 18, 'shadow')
      .setDepth(3).setAlpha(0.35).setScale(scale * 1.05, scale * 0.8);

    // slow tumble
    scene.tweens.add({
      targets: this,
      rotation: this.rotation + (Math.random() < 0.5 ? 1 : -1) * Math.PI * 2,
      duration: 40000 + Math.random() * 60000,
      repeat: -1,
    });
  }

  rollYield(rareChance: number): string {
    if (Math.random() < rareChance) return 'rare_crystal';
    const total = this.field.yields.reduce((s, [, w]) => s + w, 0);
    let roll = Math.random() * total;
    for (const [id, w] of this.field.yields) {
      roll -= w;
      if (roll <= 0) return id;
    }
    return this.field.yields[0][0];
  }

  deplete(n: number) {
    this.ore -= n;
    const frac = Math.max(0.45, this.ore / this.maxOre);
    this.setScale(this.scale * (0.99 + frac * 0.002));
    if (this.ore <= 0) {
      const cb = this.onDepleted;
      this.scene.tweens.add({
        targets: [this, this.shadow],
        alpha: 0, scale: this.scale * 0.6,
        duration: 350,
        onComplete: () => { cb?.(this); this.destroy(); },
      });
    }
  }

  destroy(fromScene?: boolean) {
    this.shadow?.destroy();
    super.destroy(fromScene);
  }
}
