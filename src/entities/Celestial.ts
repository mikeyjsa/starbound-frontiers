import Phaser from 'phaser';
import type { CelestialDef } from '../data/systems';

/**
 * Stars and black holes. Purely visual — gravity, hazards, and surface
 * collision live in SpaceScene's gravity-well loop so they apply to
 * everything (ships, bolts, missiles) uniformly.
 */
export class Celestial extends Phaser.GameObjects.Container {
  def: CelestialDef;

  constructor(scene: Phaser.Scene, def: CelestialDef) {
    super(scene, def.x, def.y);
    this.def = def;
    scene.add.existing(this);
    this.setDepth(5);

    const hd = def.hd && scene.textures.exists(def.hd) ? def.hd : def.tex;
    const img = scene.add.image(0, 0, hd);
    const targetDiameter = def.kind === 'star' ? def.surface * 2.6 : def.surface * 3.4;
    img.setScale(targetDiameter / img.width);

    if (def.kind === 'star') {
      const glow = scene.add.image(0, 0, 'glow').setTint(0xffb454).setAlpha(0.5)
        .setScale((def.surface * 6) / 64);
      const corona = scene.add.image(0, 0, 'glow').setTint(0xff8433).setAlpha(0.3)
        .setScale((def.surface * 3.4) / 64);
      this.add([glow, corona, img]);
      scene.tweens.add({ targets: corona, alpha: 0.12, scale: corona.scale * 1.12, yoyo: true, duration: 2600, repeat: -1, ease: 'Sine.inOut' });
      scene.tweens.add({ targets: img, rotation: Math.PI * 2, duration: 240000, repeat: -1 });
      // hazard perimeter
      const g = scene.add.graphics();
      g.lineStyle(2, 0xffb454, 0.15).strokeCircle(0, 0, def.hazardRadius);
      this.add(g);
    } else {
      // black hole: true-black horizon under the spinning accretion disk
      const core = scene.add.graphics();
      core.fillStyle(0x000000, 1).fillCircle(0, 0, def.surface * 1.15);
      this.add(core);
      this.add(img);
      scene.tweens.add({ targets: img, rotation: -Math.PI * 2, duration: 14000, repeat: -1 });
      const g = scene.add.graphics();
      g.lineStyle(2, 0xb48cff, 0.12).strokeCircle(0, 0, def.influence * 0.55);
      this.add(g);
      // spiral debris: glow motes falling inward on a timer
      scene.time.addEvent({
        delay: 420, loop: true,
        callback: () => {
          if (!this.active) return;
          const a = Math.random() * Math.PI * 2;
          const r = def.surface * (2.4 + Math.random() * 2.2);
          const mote = scene.add.image(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, 'glow')
            .setScale(0.16 + Math.random() * 0.16)
            .setTint(Math.random() < 0.5 ? 0xffb454 : 0xb48cff)
            .setAlpha(0.7).setDepth(6);
          scene.tweens.add({
            targets: mote,
            x: this.x, y: this.y, alpha: 0, scale: 0.02,
            duration: 1500 + Math.random() * 900,
            ease: 'Cubic.in',
            onComplete: () => mote.destroy(),
          });
        },
      });
    }

    const label = scene.add.text(0, def.surface + 46, def.name.toUpperCase(), {
      fontFamily: 'Chakra Petch', fontSize: '15px',
      color: def.kind === 'star' ? '#ffb454' : '#b48cff', letterSpacing: 4,
    }).setOrigin(0.5).setAlpha(0.8);
    this.add(label);
  }
}
