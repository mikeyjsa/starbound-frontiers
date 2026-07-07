import Phaser from 'phaser';
import { StationUI } from '../ui/StationUI';
import { Save } from '../systems/SaveManager';
import { bus, EV, notify } from '../events';
import type { SpaceScene } from './SpaceScene';

/**
 * Runs on top of a paused SpaceScene while docked. The DOM panel does
 * the business; this scene renders the hangar bay behind it — your ship
 * on the pad, service drones fussing over it, welders throwing sparks.
 */
export class StationScene extends Phaser.Scene {
  private stationName = 'Triton Hub';

  constructor() { super('Station'); }

  create(data: { stationName: string }) {
    this.stationName = data.stationName ?? 'Triton Hub';
    const space = this.scene.get('Space') as SpaceScene;
    const player = space.player;

    player.syncToSave();
    Save.save();

    this.buildHangar();

    const onWalk = ({ name }: { name: string }) => {
      this.scene.launch('Surface', { kind: 'station', id: 'concourse', name: name || this.stationName });
      this.scene.stop();
    };
    bus.on(EV.WalkStation, onWalk);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => bus.off(EV.WalkStation, onWalk));

    StationUI.open(this.stationName, player, () => {
      player.syncToSave();
      Save.save();
      notify('UNDOCKED — CLEAR SKIES, PILOT');
      this.scene.stop();
      this.scene.resume('Space');
    });
  }

  /* ---------------- hangar bay dressing ---------------- */

  private buildHangar() {
    const w = this.scale.width, h = this.scale.height;
    const g = this.add.graphics().setDepth(0);

    // deck plating
    g.fillGradientStyle(0x0b101b, 0x0b101b, 0x060a12, 0x060a12, 1);
    g.fillRect(0, 0, w, h);
    g.lineStyle(1, 0x1d2a40, 0.7);
    for (let x = 0; x <= w; x += 90) g.lineBetween(x, 0, x, h);
    for (let y = 0; y <= h; y += 90) g.lineBetween(0, y, w, y);
    // hazard chevrons along the bay mouth
    g.fillStyle(0xffb454, 0.14);
    for (let x = 0; x < w; x += 64) g.fillTriangle(x, h - 8, x + 32, h - 8, x + 16, h - 26);

    // landing pad, stage left
    const px = w * 0.16, py = h * 0.68;
    g.lineStyle(3, 0x2c4666, 1).strokeCircle(px, py, 130);
    g.lineStyle(1.5, 0x67f0d8, 0.4).strokeCircle(px, py, 146);
    g.fillStyle(0x0e1524, 1).fillCircle(px, py, 118);
    g.lineStyle(2, 0xffb454, 0.5);
    g.lineBetween(px - 60, py, px + 60, py);
    g.lineBetween(px, py - 60, px, py + 60);

    // pad strobes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const s = this.add.image(px + Math.cos(a) * 130, py + Math.sin(a) * 130, 'glow')
        .setScale(0.28).setTint(0x67f0d8).setDepth(2);
      this.tweens.add({ targets: s, alpha: 0.1, duration: 700, yoyo: true, repeat: -1, delay: i * 120 });
    }

    // the ship, parked under a work light
    const cone = this.add.image(px, py - 30, 'glow').setScale(5, 4).setTint(0xdfefff).setAlpha(0.1).setDepth(1);
    this.tweens.add({ targets: cone, alpha: 0.16, duration: 2400, yoyo: true, repeat: -1 });
    const hd = this.textures.exists('ship_hd');
    const ship = this.add.image(px, py, hd ? 'ship_hd' : 'ship')
      .setScale(hd ? 0.62 : 2.6).setRotation(-Math.PI / 2).setDepth(3);
    this.add.image(px + 16, py + 34, 'shadow').setScale(2.6, 1.8).setAlpha(0.5).setDepth(2);
    this.tweens.add({ targets: ship, y: py - 4, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // service drones fussing around the hull
    for (let i = 0; i < 2; i++) {
      const drone = this.add.image(px, py - 80, 'glow').setScale(0.34).setTint(i ? 0xffb454 : 0x9adfff).setDepth(4);
      const orbitR = 95 + i * 40;
      const off = i * Math.PI;
      this.tweens.addCounter({
        from: 0, to: Math.PI * 2, duration: 9000 + i * 4000, repeat: -1,
        onUpdate: (tw) => {
          const a = (tw.getValue() ?? 0) + off;
          drone.setPosition(px + Math.cos(a) * orbitR, py + Math.sin(a) * orbitR * 0.55 - 20);
        },
      });
    }

    // welding sparks off the hull, every few seconds
    this.time.addEvent({
      delay: 2600, loop: true,
      callback: () => {
        if (!this.scene.isActive()) return;
        const sx = px + (Math.random() - 0.5) * 110;
        const sy = py + (Math.random() - 0.5) * 80;
        const p = this.add.particles(sx, sy, 'chip', {
          speed: { min: 30, max: 130 }, scale: { start: 0.6, end: 0 },
          lifespan: 420, quantity: 10, tint: [0xffd86b, 0xffb454, 0xffffff], emitting: false,
        });
        p.explode();
        const flash = this.add.image(sx, sy, 'glow').setScale(0.5).setTint(0xffffff).setDepth(5);
        this.tweens.add({ targets: flash, alpha: 0, duration: 180, onComplete: () => flash.destroy() });
        this.time.delayedCall(500, () => p.destroy());
      },
    });

    // gantry crane silhouette, stage right (under the DOM panel edge)
    g.fillStyle(0x131c2e, 1);
    g.fillRect(w * 0.86, 0, 26, h * 0.5);
    g.fillRect(w * 0.7, h * 0.48, w * 0.3, 18);
    const craneLight = this.add.image(w * 0.87, h * 0.5, 'glow').setScale(0.4).setTint(0xff5d5d).setDepth(2);
    this.tweens.add({ targets: craneLight, alpha: 0.2, duration: 1200, yoyo: true, repeat: -1 });
  }
}
