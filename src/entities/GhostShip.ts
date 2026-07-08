import Phaser from 'phaser';
import type { WreckDef } from '../data/systems';

export class GhostShip extends Phaser.GameObjects.Container {
  def: WreckDef;
  interactRadius = 320;

  constructor(scene: Phaser.Scene, def: WreckDef) {
    super(scene, def.x, def.y);
    this.def = def;
    scene.add.existing(this);
    this.setDepth(7);

    const shadow = scene.add.image(10, 40, 'shadow').setAlpha(0.45).setScale(3, 1.6);
    const hd = scene.textures.exists('wreck_hd');
    const hull = scene.add.image(0, 0, hd ? 'wreck_hd' : 'wreck').setRotation(-0.28);
    if (hd) hull.setScale(210 / hull.width);
    const label = scene.add.text(0, 96, def.name.toUpperCase(), {
      fontFamily: 'Chakra Petch', fontSize: '13px', color: '#b48cff', letterSpacing: 3,
    }).setOrigin(0.5).setAlpha(0.75);
    this.add([shadow, hull, label]);

    // dying power flicker
    const flicker = scene.add.image(-34, -6, 'glow').setScale(0.35).setTint(0xb48cff).setAlpha(0);
    this.add(flicker);
    scene.time.addEvent({
      delay: 2600, loop: true,
      callback: () => {
        scene.tweens.add({ targets: flicker, alpha: 0.9, duration: 90, yoyo: true, repeat: 2 });
      },
    });

    // slow derelict drift-rock
    scene.tweens.add({ targets: hull, rotation: -0.22, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}
