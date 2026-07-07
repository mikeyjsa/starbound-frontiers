import Phaser from 'phaser';
import { Upgrades } from '../systems/UpgradeManager';
import { Loadout } from '../systems/LoadoutManager';
import { Save } from '../systems/SaveManager';
import { bus, EV } from '../events';

export class PlayerShip extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  hull: number;
  shield: number;
  energy: number;
  fuel: number;
  invulnUntil = 0;
  lastHitAt = 0;
  barrierOn = false;
  isBoosting = false;
  isThrusting = false;
  private baseRadius: number;
  private barrierRadius: number;
  private bubble: Phaser.GameObjects.Image;
  private fireCd = 0;
  private shadow: Phaser.GameObjects.Image;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter;
  private flame: Phaser.GameObjects.Particles.ParticleEmitter;
  private plume: Phaser.GameObjects.Image;
  onDeath?: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const hd = scene.textures.exists('ship_hd');
    super(scene, x, y, hd ? 'ship_hd' : 'ship');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(20);
    if (hd) this.setScale(0.3); // 256px bake → ~77px in-world
    this.body.setDamping(true);
    this.body.setDrag(0.35, 0.35);
    this.setBounce(0.5);
    this.baseRadius = hd ? this.width * 0.2 : 16;
    this.barrierRadius = hd ? this.width * 0.46 : 40;
    const rad = this.baseRadius;
    this.body.setCircle(rad, this.width / 2 - rad, this.height / 2 - rad);
    this.setCollideWorldBounds(true);

    // barrier bubble visual (hold F)
    this.bubble = scene.add.image(x, y, 'ring').setTint(0x67f0d8).setAlpha(0).setDepth(21);

    const stats = Upgrades.stats();
    this.hull = Math.min(Save.state.ship.hull, stats.hullMax);
    this.fuel = Math.min(Save.state.ship.fuel, stats.fuelMax);
    this.shield = stats.shieldMax;
    this.energy = stats.energyMax;
    this.refreshStats();

    // 2.5D dressing: drop shadow + twin-engine trail + afterburner
    this.shadow = scene.add.image(x, y + 26, 'shadow').setDepth(4).setAlpha(0.5).setScale(1.1, 0.9);
    this.trail = scene.add.particles(0, 0, 'glow', {
      speed: { min: 10, max: 40 },
      scale: { start: 0.32, end: 0 },
      alpha: { start: 0.7, end: 0 },
      lifespan: 340,
      frequency: 22,
      tint: 0x67f0d8,
      emitting: false,
    }).setDepth(18);
    // afterburner flame — only while cruise-burning
    this.flame = scene.add.particles(0, 0, 'chip', {
      speed: { min: 120, max: 260 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 420,
      frequency: 10,
      tint: [0xfff2d0, 0xffb454, 0xff8433],
      emitting: false,
    }).setDepth(18);
    // stretched exhaust plume behind the ship
    this.plume = scene.add.image(x, y, 'glow').setDepth(17).setAlpha(0).setTint(0xffb454);
  }

  refreshStats() {
    const s = Upgrades.stats();
    this.body.setMaxSpeed(s.speed);
    this.hull = Math.min(this.hull, s.hullMax);
    this.shield = Math.min(this.shield, s.shieldMax);
    this.energy = Math.min(this.energy, s.energyMax);
    this.fuel = Math.min(this.fuel, s.fuelMax);
  }

  shipUpdate(dt: number, opts: {
    aim: Phaser.Math.Vector2;
    thrust: boolean;
    brake: boolean;
    boost: boolean;
    fire: boolean;
    barrier: boolean;
  }) {
    const s = Upgrades.stats();
    const now = this.scene.time.now;

    // barrier: hold to project, drains energy hard
    const wantBarrier = opts.barrier && this.energy > 4;
    if (wantBarrier !== this.barrierOn) {
      this.barrierOn = wantBarrier;
      const r = wantBarrier ? this.barrierRadius : this.baseRadius;
      this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    }
    if (this.barrierOn) {
      const shield = Loadout.shield();
      this.energy = Math.max(0, this.energy - 26 * shield.drainMult * dt);
      const dia = this.barrierRadius * 2 * this.scaleX + 10;
      this.bubble.setDisplaySize(dia, dia);
      this.bubble.setPosition(this.x, this.y);
      this.bubble.setTint(shield.tint);
      this.bubble.setAlpha(0.5 + Math.sin(now / 90) * 0.18);
      this.bubble.rotation += 0.8 * dt;
    } else {
      this.bubble.setAlpha(Math.max(0, this.bubble.alpha - 4 * dt));
      this.bubble.setPosition(this.x, this.y);
    }

    // rotate toward aim point
    const want = Phaser.Math.Angle.Between(this.x, this.y, opts.aim.x, opts.aim.y);
    this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, want, s.turn * dt);

    // thrust
    const boosting = opts.boost && opts.thrust && this.energy > 2 && this.fuel > 0.2;
    this.isBoosting = boosting;
    this.isThrusting = opts.thrust;
    const accel = s.accel * (boosting ? s.boostMult : 1);
    this.body.setMaxSpeed(s.speed * (boosting ? s.boostMult : 1));
    const back = Math.max(24, this.displayWidth * 0.42);
    const bx = this.x - Math.cos(this.rotation) * back;
    const by = this.y - Math.sin(this.rotation) * back;
    const perpX = Math.cos(this.rotation + Math.PI / 2) * 7;
    const perpY = Math.sin(this.rotation + Math.PI / 2) * 7;
    if (opts.thrust) {
      this.body.setAcceleration(Math.cos(this.rotation) * accel, Math.sin(this.rotation) * accel);
      // twin engine trails, alternating nozzles
      this.trail.emitting = true;
      const side = (this.scene.time.now & 64) ? 1 : -1;
      this.trail.setPosition(bx + perpX * side, by + perpY * side);
      this.trail.particleTint = boosting ? 0xffb454 : 0x67f0d8;
      // afterburner: flame cone blasting backwards + stretched plume
      if (boosting) {
        this.flame.emitting = true;
        this.flame.setPosition(bx, by);
        const backDeg = Phaser.Math.RadToDeg(this.rotation) + 180;
        this.flame.particleAngle = { min: backDeg - 14, max: backDeg + 14 } as any;
        const flicker = 0.85 + Math.random() * 0.3;
        this.plume.setPosition(bx - Math.cos(this.rotation) * 16, by - Math.sin(this.rotation) * 16);
        this.plume.setRotation(this.rotation);
        this.plume.setScale(1.6 * flicker, 0.55 * flicker);
        this.plume.setAlpha(0.75);
      } else {
        this.flame.emitting = false;
        this.plume.setAlpha(Math.max(0, this.plume.alpha - 6 * dt));
      }
    } else {
      this.body.setAcceleration(0, 0);
      this.trail.emitting = false;
      this.flame.emitting = false;
      this.plume.setAlpha(Math.max(0, this.plume.alpha - 6 * dt));
    }
    if (opts.brake) {
      this.body.velocity.scale(Math.pow(0.05, dt));
    }
    if (boosting) {
      this.energy = Math.max(0, this.energy - s.boostEnergy * dt);
      this.fuel = Math.max(0, this.fuel - s.boostFuel * dt);
    }

    // regen — aegis-class matrices mend passive shields faster
    this.energy = Math.min(s.energyMax, this.energy + s.energyRegen * dt);
    if (now - this.lastHitAt > 3000) {
      const regenBonus = Loadout.shield().regenBonus ?? 1;
      this.shield = Math.min(s.shieldMax, this.shield + s.shieldRegen * regenBonus * dt);
    }

    // weapons — loadout governs cadence and energy draw
    const weapon = Loadout.weapon();
    this.fireCd -= dt;
    if (opts.fire && this.fireCd <= 0 && this.energy >= weapon.energyCost) {
      this.fireCd = 1 / (s.fireRate * weapon.fireRateMult);
      this.energy -= weapon.energyCost;
      (this.scene as any).firePlayerBolt(this, s);
    }

    // 2.5D dressing
    this.shadow.setPosition(this.x, this.y + 26);
    this.shadow.rotation = this.rotation;

    // low-hull smoke flicker
    if (this.hull < s.hullMax * 0.3 && Math.random() < 0.1) {
      this.setTint(0xff9977);
      this.scene.time.delayedCall(60, () => this.clearTint());
    }
  }

  takeDamage(dmg: number) {
    const now = this.scene.time.now;
    if (now < this.invulnUntil) return;
    if (this.barrierOn) {
      // the barrier eats the hit — paid for in energy
      const shield = Loadout.shield();
      this.energy = Math.max(0, this.energy - dmg * 0.9 * shield.absorbMult);
      this.bubble.setAlpha(1);
      if (shield.thorns) (this.scene as any).barrierThorns?.(this, shield.thorns);
      return;
    }
    this.lastHitAt = now;
    let remaining = dmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.hull -= remaining;
      this.scene.cameras.main.shake(90, 0.004);
      this.setTint(0xff5d5d);
      this.scene.time.delayedCall(80, () => this.clearTint());
    }
    if (this.hull <= 0) {
      this.hull = 0;
      bus.emit(EV.Notify, { text: 'HULL BREACH — EMERGENCY RECOVERY', tone: 'bad' });
      this.onDeath?.();
    }
  }

  syncToSave() {
    Save.state.ship.hull = this.hull;
    Save.state.ship.fuel = this.fuel;
  }
}
