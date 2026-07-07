import Phaser from 'phaser';
import type { PlanetDef } from '../data/systems';

export class Planet extends Phaser.GameObjects.Container {
  def: PlanetDef;
  interactRadius: number;

  constructor(scene: Phaser.Scene, def: PlanetDef) {
    super(scene, def.x, def.y);
    this.def = def;
    this.interactRadius = def.surface + 190;
    scene.add.existing(this);
    this.setDepth(6);

    const hd = def.hd && scene.textures.exists(def.hd);
    const shadow = scene.add.image(30, 80, 'shadow').setAlpha(0.55).setScale(5.2, 3.6);
    const body = hd
      ? scene.add.image(0, 0, def.hd!)
      : scene.add.image(0, 0, 'planet').setTint(def.tint);
    // visual diameter tracks the physical surface used by gravity/collision
    body.setScale((def.surface * 2) / (hd ? body.width : body.width * 0.96));
    const atmo = scene.add.image(0, 0, 'glow').setScale((def.surface * 3.6) / 64).setTint(def.tint).setAlpha(0.14);
    const label = scene.add.text(0, def.surface + 40, def.name.toUpperCase(), {
      fontFamily: 'Chakra Petch', fontSize: '15px', color: '#dbe6f4', letterSpacing: 3,
    }).setOrigin(0.5).setAlpha(0.8);
    this.add([shadow, atmo, body, label]);

    scene.tweens.add({ targets: body, rotation: Math.PI * 2, duration: 600000, repeat: -1 });
  }
}
