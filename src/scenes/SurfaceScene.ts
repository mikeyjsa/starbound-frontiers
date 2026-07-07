import Phaser from 'phaser';
import { Galaxy } from '../systems/GalaxyManager';
import { Inv } from '../systems/InventoryManager';
import { Save } from '../systems/SaveManager';
import { ITEMS } from '../data/items';
import { notify } from '../events';
import { HUD } from '../ui/HUD';

interface SurfaceData {
  kind: 'planet' | 'station';
  id: string;
  name?: string;
}

interface ResourceNode {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  item: string;
  qty: number;
  x: number;
  y: number;
}

const AREA = { w: 2400, h: 1800 };
const O2_MAX = 100;

/**
 * EVA mode — leave the ship in a lander and walk the ground.
 * Planet surfaces: harvest resource nodes against the oxygen clock.
 * Station concourse: stretch your legs, crack a few supply crates.
 */
export class SurfaceScene extends Phaser.Scene {
  private data2!: SurfaceData;
  private walker!: Phaser.Physics.Arcade.Sprite;
  private lander!: Phaser.GameObjects.Container;
  private nodes: ResourceNode[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private o2 = O2_MAX;
  private o2WarnAt = 0;
  private harvest: { node: ResourceNode; t: number } | null = null;
  private walkerShadow!: Phaser.GameObjects.Image;
  private isStation = false;
  private displayName = '';
  private critters: { s: Phaser.GameObjects.Image; vx: number; vy: number; retargetAt: number }[] = [];
  private inputLockedUntil = 0;

  constructor() { super('Surface'); }

  create(data: SurfaceData) {
    this.data2 = data;
    this.isStation = data.kind === 'station';
    this.nodes = [];
    this.o2 = O2_MAX;
    this.o2WarnAt = 0;
    this.harvest = null;
    this.critters = [];

    const planet = this.isStation ? undefined : Galaxy.planetById(data.id);
    this.displayName = this.isStation ? (data.name ?? 'Concourse') : (planet?.name ?? data.id);
    const groundTint = this.isStation ? 0x232c3d : (planet?.eva.ground ?? 0x5e5470);

    this.physics.world.setBounds(0, 0, AREA.w, AREA.h);
    this.cameras.main.setBounds(0, 0, AREA.w, AREA.h);
    this.cameras.main.setBackgroundColor(this.isStation ? '#0a0e18' : '#08060a');

    // ground + dressing
    this.add.tileSprite(0, 0, AREA.w, AREA.h, 'ground').setOrigin(0).setTint(groundTint).setDepth(0);
    if (this.isStation) {
      this.buildConcourse();
    } else {
      this.buildPlanetSurface(planet!.eva.nodes);
    }

    // the lander (or airlock) — home base
    this.lander = this.buildLander(AREA.w / 2, AREA.h / 2 + 300);
    if (!this.isStation) this.buildColonyPresence(this.data2.id);

    // the walker
    const hd = this.textures.exists('astronaut_hd');
    this.walker = this.physics.add.sprite(AREA.w / 2, AREA.h / 2 + 380, hd ? 'astronaut_hd' : 'astronaut');
    if (hd) this.walker.setScale(0.22);
    this.walker.setDepth(20);
    (this.walker.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.walkerShadow = this.add.image(this.walker.x, this.walker.y + 10, 'shadow')
      .setDepth(4).setAlpha(0.4).setScale(0.5, 0.35);
    this.cameras.main.startFollow(this.walker, false, 0.12, 0.12);
    this.cameras.main.setZoom(1.4);

    // arrival: descent cinematic on planets, airlock hiss on stations
    if (!this.isStation) {
      this.playLandingSequence();
    } else {
      const hiss = this.add.particles(AREA.w / 2, AREA.h / 2 + 300, 'chip', {
        speed: { min: 30, max: 90 }, scale: { start: 0.5, end: 0 }, alpha: { start: 0.5, end: 0 },
        lifespan: 600, quantity: 14, tint: 0xdfefff, emitting: false,
      });
      hiss.explode();
      this.time.delayedCall(800, () => hiss.destroy());
    }

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,SHIFT,UP,DOWN,LEFT,RIGHT') as any;

    // suit dust kicked up while walking
    HUD.init();
    HUD.setO2(this.o2);
    notify(this.isStation
      ? `${this.displayName.toUpperCase()} CONCOURSE — SUIT PROTOCOL ACTIVE`
      : `EVA — ${this.displayName.toUpperCase()} SURFACE. WATCH YOUR O2.`, 'story');

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => HUD.setO2(null));
  }

  /* ---------------- generation ---------------- */

  private buildPlanetSurface(nodeWeights: [string, number][]) {
    // large tonal patches — breaks up the tile repeat
    for (let i = 0; i < 8; i++) {
      this.add.image(Math.random() * AREA.w, Math.random() * AREA.h, 'glow')
        .setScale(6 + Math.random() * 8)
        .setTint(Math.random() < 0.5 ? 0x000000 : 0xffffff)
        .setAlpha(0.05 + Math.random() * 0.05)
        .setDepth(1);
    }
    // craters
    for (let i = 0; i < 16; i++) {
      this.add.image(Math.random() * AREA.w, Math.random() * AREA.h, 'shadow')
        .setAlpha(0.25 + Math.random() * 0.2)
        .setScale(1 + Math.random() * 2.6, 0.8 + Math.random() * 2)
        .setDepth(1);
    }
    // alien flora, swaying in whatever passes for wind here
    for (let i = 0; i < 16; i++) {
      const tuft = this.add.image(Math.random() * AREA.w, Math.random() * AREA.h, 'flora')
        .setTint([0x67f0d8, 0xb48cff, 0xffb454][i % 3])
        .setScale(0.9 + Math.random() * 1.3)
        .setAlpha(0.85)
        .setDepth(6)
        .setOrigin(0.5, 1);
      this.tweens.add({
        targets: tuft, scaleX: tuft.scaleX * 0.86, angle: Phaser.Math.Between(-7, 7),
        duration: 1600 + Math.random() * 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut',
      });
    }
    // native skitterers — harmless, easily spooked
    for (let i = 0; i < 3; i++) {
      const s = this.add.image(300 + Math.random() * (AREA.w - 600), 300 + Math.random() * (AREA.h - 600), 'critter')
        .setDepth(7).setScale(1.4);
      this.critters.push({ s, vx: 0, vy: 0, retargetAt: 0 });
    }
    // wind-blown dust streaming across the surface
    this.add.particles(0, 0, 'chip', {
      x: { min: 0, max: AREA.w },
      y: { min: 0, max: AREA.h },
      lifespan: 2600,
      speedX: { min: 40, max: 90 },
      speedY: { min: -12, max: 12 },
      alpha: { start: 0.16, end: 0 },
      scale: { start: 0.5, end: 0.2 },
      quantity: 1,
      frequency: 160,
    }).setDepth(9);
    // meteor streaks overhead
    this.time.addEvent({
      delay: 14000, loop: true,
      callback: () => {
        if (!this.scene.isActive()) return;
        const cam = this.cameras.main;
        const x0 = cam.scrollX + Math.random() * cam.width;
        const streak = this.add.image(x0, cam.scrollY - 40, 'bolt')
          .setScale(7, 1.3).setTint(0xffd8a0).setAlpha(0.8).setRotation(1.1).setDepth(30);
        this.tweens.add({
          targets: streak, x: x0 + 320, y: cam.scrollY + cam.height + 60, alpha: 0,
          duration: 900, ease: 'Linear', onComplete: () => streak.destroy(),
        });
      },
    });
    // rocks
    for (let i = 0; i < 22; i++) {
      const rock = this.add.image(Math.random() * AREA.w, Math.random() * AREA.h, `asteroid_${i % 3}`)
        .setTint(0x3a3f4a).setScale(0.25 + Math.random() * 0.5).setDepth(6)
        .setRotation(Math.random() * Math.PI * 2);
      rock.setAlpha(0.9);
    }
    // ancient ruins on worlds that carry alien salvage
    if (nodeWeights.some(([id]) => id === 'alien_fragment' || id === 'ancient_tech')) {
      for (let i = 0; i < 3; i++) {
        const rx = 300 + Math.random() * (AREA.w - 600);
        const ry = 300 + Math.random() * (AREA.h - 600);
        const pillar = this.add.container(rx, ry).setDepth(9);
        const g = this.add.graphics();
        g.fillStyle(0x1f1a30, 1).fillRect(-14, -86, 28, 92);
        g.fillStyle(0x2c2545, 1).fillRect(-18, -94, 36, 10);
        g.lineStyle(2, 0xb48cff, 0.8);
        for (let seg = 0; seg < 3; seg++) g.strokeRect(-7, -74 + seg * 26, 14, 14);
        pillar.add(g);
        const rune = this.add.image(0, -50, 'glow').setScale(0.5).setTint(0xb48cff).setAlpha(0.45);
        pillar.add(rune);
        this.tweens.add({ targets: rune, alpha: 0.1, duration: 2000 + i * 700, yoyo: true, repeat: -1 });
        this.add.image(rx + 10, ry + 16, 'shadow').setAlpha(0.4).setScale(1.4, 0.7).setDepth(2);
      }
    }

    // resource nodes
    const total = nodeWeights.reduce((s, [, w]) => s + w, 0);
    const count = 11 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      let roll = Math.random() * total;
      let item = nodeWeights[0][0];
      for (const [id, w] of nodeWeights) { roll -= w; if (roll <= 0) { item = id; break; } }
      const x = 150 + Math.random() * (AREA.w - 300);
      const y = 150 + Math.random() * (AREA.h - 300);
      this.spawnNode(x, y, item, 1 + Math.floor(Math.random() * 3), 'node');
    }
    // a couple of sensor echoes worth research data
    for (let i = 0; i < 2; i++) {
      this.spawnNode(150 + Math.random() * (AREA.w - 300), 150 + Math.random() * (AREA.h - 300), 'research_data', 2, 'beacon');
    }
  }

  /** descent cinematic: the lander drops onto the pad, kicking up dust */
  private playLandingSequence() {
    const lx = this.lander.x, ly = this.lander.y;
    this.inputLockedUntil = this.time.now + 1900;
    this.walker.setAlpha(0);
    this.walkerShadow.setAlpha(0);
    this.lander.setPosition(lx + 60, ly - 340);
    this.lander.setScale(2.1);
    // retro-thruster glow under the lander during descent
    const burn = this.add.image(lx, ly, 'glow').setScale(1.4).setTint(0xffb454).setAlpha(0).setDepth(9);
    this.tweens.add({ targets: burn, alpha: 0.55, duration: 500 });
    this.tweens.add({
      targets: this.lander, x: lx, y: ly, scale: 1,
      duration: 1500, ease: 'Sine.easeIn',
      onUpdate: () => burn.setPosition(this.lander.x, this.lander.y + 26),
      onComplete: () => {
        this.tweens.add({ targets: burn, alpha: 0, duration: 300, onComplete: () => burn.destroy() });
        this.cameras.main.shake(220, 0.006);
        // touchdown dust ring
        const dust = this.add.particles(lx, ly + 18, 'chip', {
          speed: { min: 70, max: 200 }, scale: { start: 0.9, end: 0 }, alpha: { start: 0.5, end: 0 },
          lifespan: 700, quantity: 26, tint: 0x8b93a1, emitting: false,
        });
        dust.explode();
        this.time.delayedCall(900, () => dust.destroy());
        // pilot climbs out
        this.tweens.add({ targets: [this.walker, this.walkerShadow], alpha: 1, duration: 500, delay: 250 });
      },
    });
  }

  /** if you've built here, the surface shows it — probe dish, rigs, smoke */
  private buildColonyPresence(planetId: string) {
    const col = Save.state.colonies[planetId];
    if (!col || (!col.probe && col.rig <= 0)) return;
    const bx = AREA.w / 2 - 420, by = AREA.h / 2 + 240;

    if (col.probe) {
      // survey probe: mast + dish + blinking telemetry light
      const probe = this.add.container(bx + 300, by - 160).setDepth(9);
      const g = this.add.graphics();
      g.fillStyle(0x54606e, 1).fillRect(-3, -26, 6, 30);
      g.fillStyle(0x8b93a1, 1).fillEllipse(0, -30, 30, 12);
      g.fillStyle(0x22304a, 1).fillEllipse(0, -32, 18, 7);
      probe.add(g);
      const tl = this.add.image(0, -40, 'glow').setScale(0.22).setTint(0x5aa7ff);
      probe.add(tl);
      this.tweens.add({ targets: tl, alpha: 0.15, duration: 650, yoyo: true, repeat: -1 });
    }

    for (let i = 0; i < col.rig; i++) {
      // each rig mark adds a hab-block with lit windows and a smokestack
      const rig = this.add.container(bx + i * 150, by + (i % 2) * 90).setDepth(9);
      const g = this.add.graphics();
      g.fillStyle(0x2b3a52, 1).fillRoundedRect(-42, -30, 84, 60, 6);
      g.fillStyle(0x1a2432, 1).fillRoundedRect(-34, -22, 34, 44, 4);
      g.fillStyle(0xffd86b, 1);
      for (let wdx = 0; wdx < 3; wdx++) for (let wdy = 0; wdy < 2; wdy++) {
        if (Math.random() < 0.7) g.fillRect(6 + wdx * 11, -18 + wdy * 22, 6, 8);
      }
      g.fillStyle(0x54606e, 1).fillRect(-30, -46, 10, 18); // stack
      rig.add(g);
      const beacon = this.add.image(38, -34, 'glow').setScale(0.25).setTint(0xffb454);
      rig.add(beacon);
      this.tweens.add({ targets: beacon, alpha: 0.15, duration: 800 + i * 200, yoyo: true, repeat: -1 });
      // stack smoke
      this.add.particles(rig.x - 25, rig.y - 48, 'glow', {
        speedY: { min: -34, max: -18 }, speedX: { min: -6, max: 6 },
        scale: { start: 0.16, end: 0.5 }, alpha: { start: 0.25, end: 0 },
        lifespan: 2400, frequency: 420, tint: 0x8b93a1,
      }).setDepth(8);
    }
    // drilled ground scarring near the rigs
    for (let i = 0; i < 5; i++) {
      this.add.image(bx + Math.random() * 300 - 60, by + Math.random() * 200 - 60, 'shadow')
        .setAlpha(0.35).setScale(1.2, 0.5).setDepth(2);
    }
  }

  private buildConcourse() {
    // deck plating grid
    const g = this.add.graphics().setDepth(1);
    g.lineStyle(1, 0x2c4666, 0.35);
    for (let x = 0; x <= AREA.w; x += 120) g.lineBetween(x, 0, x, AREA.h);
    for (let y = 0; y <= AREA.h; y += 120) g.lineBetween(0, y, AREA.w, y);
    // glow strips
    for (let i = 0; i < 6; i++) {
      const y = 200 + i * 280;
      this.add.image(AREA.w / 2, y, 'glow').setScale(9, 0.5).setTint(0x67f0d8).setAlpha(0.07).setDepth(2);
    }
    // supply crates
    for (let i = 0; i < 6; i++) {
      const item = ['salvage_components', 'fuel_cells', 'iron'][i % 3];
      const x = 200 + Math.random() * (AREA.w - 400);
      const y = 200 + Math.random() * (AREA.h - 400);
      this.spawnNode(x, y, item, 1 + Math.floor(Math.random() * 2), 'crate');
    }
    // dock workers pacing the deck (astronaut sprites, tinted overalls)
    for (let i = 0; i < 3; i++) {
      const hd = this.textures.exists('astronaut_hd');
      const s = this.add.image(400 + Math.random() * (AREA.w - 800), 400 + Math.random() * (AREA.h - 800),
        hd ? 'astronaut_hd' : 'astronaut')
        .setScale(hd ? 0.17 : 0.9)
        .setTint([0xffb454, 0x9adfff, 0xb48cff][i])
        .setDepth(7);
      this.critters.push({ s, vx: 0, vy: 0, retargetAt: 0 });
    }
    // vending alcove hum-lights along the walls
    for (let i = 0; i < 4; i++) {
      const vx = 120 + Math.random() * (AREA.w - 240);
      const vy = 120 + Math.random() * (AREA.h - 240);
      const lamp = this.add.image(vx, vy, 'glow').setScale(0.9)
        .setTint([0xff5d5d, 0x67f0d8, 0xffd86b, 0xb48cff][i]).setAlpha(0.3).setDepth(3);
      this.tweens.add({ targets: lamp, alpha: 0.12, duration: 900 + i * 300, yoyo: true, repeat: -1 });
    }

    // observation viewport along the top wall — stars and passing traffic
    const vg = this.add.graphics().setDepth(3);
    vg.fillStyle(0x02040a, 1).fillRect(140, 40, AREA.w - 280, 90);
    vg.lineStyle(3, 0x2c4666, 1).strokeRect(140, 40, AREA.w - 280, 90);
    for (let i = 0; i < 90; i++) {
      vg.fillStyle(0xdfefff, 0.3 + Math.random() * 0.6);
      vg.fillCircle(160 + Math.random() * (AREA.w - 320), 50 + Math.random() * 70, Math.random() * 1.4);
    }
    const passer = this.add.image(120, 85, this.textures.exists('freighter_hd') ? 'freighter_hd' : 'freighter')
      .setScale(0.12).setAlpha(0.85).setDepth(4);
    this.tweens.add({
      targets: passer, x: AREA.w - 120, duration: 26000, repeat: -1,
      onRepeat: () => passer.setY(60 + Math.random() * 55),
    });

    // market kiosks with holo-signs
    const kioskColors = [0x67f0d8, 0xffb454, 0xb48cff];
    for (let i = 0; i < 3; i++) {
      const kx = 400 + i * 640, ky = 320;
      const kiosk = this.add.container(kx, ky).setDepth(9);
      const g = this.add.graphics();
      g.fillStyle(0x1a2432, 1).fillRoundedRect(-52, -24, 104, 48, 6);
      g.fillStyle(0x2c4666, 1).fillRect(-52, -34, 104, 12);
      g.fillStyle(kioskColors[i], 0.9);
      for (let d = 0; d < 5; d++) g.fillRect(-40 + d * 18, -6, 10, 3);
      kiosk.add(g);
      const holo = this.add.image(0, -52, 'glow').setScale(0.8, 0.4).setTint(kioskColors[i]).setAlpha(0.5);
      kiosk.add(holo);
      this.tweens.add({ targets: holo, alpha: 0.2, scaleX: 0.7, duration: 1100 + i * 250, yoyo: true, repeat: -1 });
      this.add.image(kx + 8, ky + 30, 'shadow').setAlpha(0.4).setScale(1.6, 0.7).setDepth(2);
    }
  }

  private spawnNode(x: number, y: number, item: string, qty: number, tex: string) {
    const color = Phaser.Display.Color.HexStringToColor(ITEMS[item]?.color ?? '#ffffff').color;
    const glow = this.add.image(x, y, 'glow').setScale(0.9).setTint(color).setAlpha(0.35).setDepth(7);
    this.tweens.add({ targets: glow, alpha: 0.12, scale: 0.6, yoyo: true, duration: 1200, repeat: -1 });
    const sprite = this.add.image(x, y, tex).setTint(tex === 'crate' ? 0xffffff : color).setDepth(8);
    if (tex === 'node') sprite.setScale(1.1);
    this.nodes.push({ sprite, glow, item, qty, x, y });
  }

  private buildLander(x: number, y: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(10);
    const shadow = this.add.image(4, 16, 'shadow').setAlpha(0.5).setScale(1.6, 1.1);
    const hd = this.textures.exists('lander_hd');
    const body = this.add.image(0, 0, hd ? 'lander_hd' : 'lander');
    if (hd) body.setScale(0.42);
    const strobe = this.add.image(0, -26, 'glow').setScale(0.3).setTint(0x67f0d8);
    this.tweens.add({ targets: strobe, alpha: 0.15, yoyo: true, duration: 700, repeat: -1 });
    const label = this.add.text(0, 52, this.isStation ? 'AIRLOCK' : 'LANDER', {
      fontFamily: 'Chakra Petch', fontSize: '11px', color: '#67f0d8', letterSpacing: 3,
    }).setOrigin(0.5).setAlpha(0.8);
    c.add([shadow, body, strobe, label]);
    return c;
  }

  /* ---------------- exit paths ---------------- */

  private leave() {
    if (this.isStation) {
      this.scene.launch('Station', { stationName: this.data2.name });
      this.scene.stop();
    } else {
      notify('LANDER ASCENT — RETURNING TO SHIP');
      this.scene.stop();
      this.scene.resume('Space');
    }
    Save.save();
  }

  private blackout() {
    notify('O2 DEPLETED — SUIT AUTOPILOT DRAGGED YOU BACK', 'bad');
    const fee = Math.min(50, Save.state.credits);
    if (fee > 0) { Inv.spend(fee); notify(`MEDICAL FEE: -${fee} CR`, 'warn'); }
    this.leave();
  }

  /* ---------------- update ---------------- */

  update(_t: number, dtMs: number) {
    const dt = Math.min(dtMs / 1000, 0.05);
    const body = this.walker.body as Phaser.Physics.Arcade.Body;

    // landing cinematic in progress
    if (this.time.now < this.inputLockedUntil) {
      body.setVelocity(0, 0);
      return;
    }

    // movement
    const sprint = this.keys.SHIFT.isDown;
    const speed = sprint ? 260 : 175;
    let vx = 0, vy = 0;
    if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
    if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
    if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
    if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      const len = Math.hypot(vx, vy);
      body.setVelocity((vx / len) * speed, (vy / len) * speed);
      this.walker.setRotation(Math.atan2(vy, vx) + Math.PI / 2);
    } else {
      body.setVelocity(0, 0);
    }
    this.walkerShadow.setPosition(this.walker.x, this.walker.y + 10);

    // ambient life: skitterers wander, then bolt when you loom over them
    const now = this.time.now;
    for (const c of this.critters) {
      const d = Phaser.Math.Distance.Between(c.s.x, c.s.y, this.walker.x, this.walker.y);
      if (d < 150) {
        const a = Phaser.Math.Angle.Between(this.walker.x, this.walker.y, c.s.x, c.s.y);
        c.vx = Math.cos(a) * 130;
        c.vy = Math.sin(a) * 130;
        c.retargetAt = now + 600;
      } else if (now > c.retargetAt) {
        c.retargetAt = now + 1500 + Math.random() * 2500;
        if (Math.random() < 0.4) { c.vx = 0; c.vy = 0; }
        else {
          const a = Math.random() * Math.PI * 2;
          const sp = 24 + Math.random() * 30;
          c.vx = Math.cos(a) * sp;
          c.vy = Math.sin(a) * sp;
        }
      }
      c.s.x = Phaser.Math.Clamp(c.s.x + c.vx * dt, 40, AREA.w - 40);
      c.s.y = Phaser.Math.Clamp(c.s.y + c.vy * dt, 40, AREA.h - 40);
      if (c.vx || c.vy) c.s.setRotation(Math.atan2(c.vy, c.vx) + (this.isStation ? Math.PI / 2 : 0));
    }

    // oxygen
    const nearLander = Phaser.Math.Distance.Between(this.walker.x, this.walker.y, this.lander.x, this.lander.y) < 110;
    if (nearLander) {
      this.o2 = Math.min(O2_MAX, this.o2 + 9 * dt);
    } else {
      const drain = this.isStation ? 0.7 : (moving ? (sprint ? 3 : 1.9) : 1.1);
      this.o2 = Math.max(0, this.o2 - drain * dt);
    }
    HUD.setO2(this.o2);
    if (this.o2 <= 0) { this.blackout(); return; }
    if (this.o2 < 28 && this.time.now > this.o2WarnAt) {
      this.o2WarnAt = this.time.now + 6000;
      notify('O2 LOW — GET BACK TO THE ' + (this.isStation ? 'AIRLOCK' : 'LANDER'), 'bad');
      this.cameras.main.shake(150, 0.003);
    }

    // interactions
    const eDown = this.keys.E.isDown;
    const eJust = Phaser.Input.Keyboard.JustDown(this.keys.E);

    if (nearLander) {
      HUD.prompt(this.isStation ? 'RETURN TO STATION [E] — O2 REFILLING' : 'ASCEND TO SHIP [E] — O2 REFILLING');
      this.harvest = null;
      if (eJust) { this.leave(); return; }
      return;
    }

    // nearest harvestable node
    let best: ResourceNode | null = null;
    let bestD = 90;
    for (const n of this.nodes) {
      const d = Phaser.Math.Distance.Between(this.walker.x, this.walker.y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    if (!best) {
      HUD.prompt(null);
      this.harvest = null;
      return;
    }
    const label = this.isStation ? 'CRACK CRATE' : 'HARVEST';
    if (eDown) {
      if (!this.harvest || this.harvest.node !== best) this.harvest = { node: best, t: 0 };
      this.harvest.t += dt;
      const frac = Math.min(1, this.harvest.t / 1.6);
      HUD.prompt(`${label}: ${ITEMS[best.item]?.name.toUpperCase()}…`, frac);
      if (frac >= 1) {
        this.harvest = null;
        const added = Inv.add(best.item, best.qty, 'mined');
        if (added > 0) {
          Save.state.totals.mined += added;
          const burst = this.add.particles(best.x, best.y, 'chip', {
            speed: { min: 40, max: 120 }, scale: { start: 0.8, end: 0 }, lifespan: 400,
            quantity: 8, tint: best.sprite.tintTopLeft, emitting: false,
          });
          burst.explode();
          this.time.delayedCall(500, () => burst.destroy());
        }
        best.sprite.destroy();
        best.glow.destroy();
        this.nodes = this.nodes.filter(n => n !== best);
      }
    } else {
      this.harvest = null;
      HUD.prompt(`${label} ${ITEMS[best.item]?.name.toUpperCase()} ×${best.qty} [HOLD E]`);
    }
  }
}
