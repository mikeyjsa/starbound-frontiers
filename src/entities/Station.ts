import Phaser from 'phaser';
import type { StationDef } from '../data/systems';

export class Station extends Phaser.GameObjects.Container {
  def: StationDef;
  interactRadius = 300;

  constructor(scene: Phaser.Scene, def: StationDef) {
    super(scene, def.x, def.y);
    this.def = def;
    scene.add.existing(this);
    this.setDepth(8);

    const shadow = scene.add.image(14, 46, 'shadow').setAlpha(0.5).setScale(3.4, 2.4);
    const hd = scene.textures.exists('station_hd');
    const label = scene.add.text(0, 128, def.name.toUpperCase(), {
      fontFamily: 'Chakra Petch', fontSize: '15px', color: '#67f0d8', letterSpacing: 3,
    }).setOrigin(0.5).setAlpha(0.85);
    if (hd) {
      const body = scene.add.image(0, 0, 'station_hd');
      body.setScale(210 / body.width);
      this.add([shadow, body, label]);
      scene.tweens.add({ targets: body, rotation: Math.PI * 2, duration: 140000, repeat: -1 });
    } else {
      const ring = scene.add.image(0, 0, 'station_ring');
      const core = scene.add.image(0, 0, 'station_core');
      this.add([shadow, ring, core, label]);
      scene.tweens.add({ targets: ring, rotation: Math.PI * 2, duration: 90000, repeat: -1 });
    }

    // nav strobe
    const strobe = scene.add.image(0, -92, 'glow').setScale(0.4).setTint(0xffb454);
    this.add(strobe);
    scene.tweens.add({ targets: strobe, alpha: 0.15, yoyo: true, duration: 900, repeat: -1 });
  }
}
