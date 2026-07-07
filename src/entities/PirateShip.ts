import Phaser from 'phaser';
import { ENEMIES, type EnemyDef } from '../data/enemies';
import type { PlayerShip } from './PlayerShip';
import type { Freighter } from './Freighter';

export class PirateShip extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  def: EnemyDef;
  hp: number;
  home: { x: number; y: number; r: number };
  stunnedUntil = 0;
  /** raiders lock onto cargo when assigned prey — until someone stops them */
  prey: Freighter | null = null;
  private aggroed = false;
  private strafeSign = 1;
  private strafeTimer = 0;
  private fireCd = 0;
  private patrolTarget = new Phaser.Math.Vector2();
  private patrolTimer = 0;
  private shadow: Phaser.GameObjects.Image;
  private hpBar?: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: string, home: { x: number; y: number; r: number }) {
    const def = ENEMIES[kind];
    const hd = scene.textures.exists(`${def.tex}_hd`);
    super(scene, x, y, hd ? `${def.tex}_hd` : def.tex);
    this.def = def;
    this.hp = def.hp;
    this.home = home;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(19);
    this.body.setDamping(true);
    this.body.setDrag(0.4, 0.4);
    this.body.setMaxSpeed(def.speed);
    this.setBounce(0.6);
    if (hd) {
      // 256px bake → display length ≈ radius * 4.4
      this.setScale((def.radius * 4.4) / this.width);
    } else {
      this.setScale(def.scale);
    }
    const r = def.radius / this.scaleX; // arcade bodies scale with the sprite
    this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    const shScale = Math.max(0.6, def.radius / 16);
    this.shadow = scene.add.image(x, y + 22, 'shadow').setDepth(4).setAlpha(0.4).setScale(shScale, shScale * 0.8);
    if (def.boss) {
      this.hpBar = scene.add.graphics().setDepth(30);
    }
    this.pickPatrol();
  }

  private pickPatrol() {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * this.home.r * 0.8;
    this.patrolTarget.set(this.home.x + Math.cos(a) * r, this.home.y + Math.sin(a) * r);
    this.patrolTimer = 4 + Math.random() * 5;
  }

  stun(ms: number) {
    this.stunnedUntil = this.scene.time.now + ms;
  }

  aiUpdate(dt: number, player: PlayerShip) {
    if (!this.active) return;
    const now = this.scene.time.now;

    // EMP-stunned: dead in the water, sparking
    if (now < this.stunnedUntil) {
      this.body.setAcceleration(0, 0);
      this.rotation += 0.6 * dt;
      if (Math.random() < 0.12) {
        this.setTint(0x5aa7ff);
        this.scene.time.delayedCall(60, () => { if (this.active && now < this.stunnedUntil) this.clearTint(); });
      }
      this.updateDressing();
      return;
    }

    // raiding parties chase their cargo; everyone else watches the player
    const tgt: { x: number; y: number; active: boolean } =
      this.prey && this.prey.active ? this.prey : player;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, tgt.x, tgt.y);
    if (!this.aggroed && (dist < this.def.aggro || tgt !== player)) this.aggroed = true;
    if (this.aggroed && dist > this.def.aggro * 2.2 && tgt === player) this.aggroed = false;

    if (this.aggroed && tgt.active) {
      const toPlayer = Phaser.Math.Angle.Between(this.x, this.y, tgt.x, tgt.y);
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, toPlayer, this.def.turn * dt);

      // movement per behavior profile
      let moveA = toPlayer;
      switch (this.def.behavior) {
        case 'swarm': {
          // charge in close, tight orbit, quick flips
          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) { this.strafeSign *= -1; this.strafeTimer = 1 + Math.random() * 1.4; }
          if (dist > 260) moveA = toPlayer;
          else moveA = toPlayer + (Math.PI / 2) * this.strafeSign;
          break;
        }
        case 'strafe': {
          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) { this.strafeSign *= -1; this.strafeTimer = 2 + Math.random() * 2.5; }
          if (dist > 430) moveA = toPlayer;
          else if (dist < 220) moveA = toPlayer + Math.PI;
          else moveA = toPlayer + (Math.PI / 2) * this.strafeSign;
          break;
        }
        case 'heavy': {
          // artillery barge: hold the sweet spot, never chase into knife range
          if (dist > 640) moveA = toPlayer;
          else if (dist < 440) moveA = toPlayer + Math.PI;
          else moveA = toPlayer + Math.PI / 2; // slow lateral drift
          break;
        }
      }
      this.body.setAcceleration(Math.cos(moveA) * this.def.accel, Math.sin(moveA) * this.def.accel);

      // fire control
      this.fireCd -= dt;
      const facing = Math.abs(Phaser.Math.Angle.Wrap(this.rotation - toPlayer));
      if (this.fireCd <= 0 && dist < this.def.range && facing < 0.5) {
        this.fireCd = 1 / this.def.fireRate;
        this.fireVolley();
      }
    } else {
      // patrol drift
      this.patrolTimer -= dt;
      const d = Phaser.Math.Distance.Between(this.x, this.y, this.patrolTarget.x, this.patrolTarget.y);
      if (this.patrolTimer <= 0 || d < 90) this.pickPatrol();
      const a = Phaser.Math.Angle.Between(this.x, this.y, this.patrolTarget.x, this.patrolTarget.y);
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, a, this.def.turn * 0.5 * dt);
      this.body.setAcceleration(Math.cos(a) * this.def.accel * 0.35, Math.sin(a) * this.def.accel * 0.35);
    }

    this.updateDressing();
  }

  private fireVolley() {
    const scene = this.scene as any;
    const burst = this.def.burst;
    if (burst) {
      for (let i = 0; i < burst.count; i++) {
        this.scene.time.delayedCall(i * burst.gap * 1000, () => {
          if (this.active) scene.fireEnemyBolt(this);
        });
      }
    } else {
      scene.fireEnemyBolt(this);
    }
  }

  private updateDressing() {
    this.shadow.setPosition(this.x, this.y + 22);
    this.shadow.rotation = this.rotation;
    if (this.hpBar) {
      this.hpBar.clear();
      const w = 74;
      this.hpBar.fillStyle(0x0a0e18, 0.8).fillRect(this.x - w / 2, this.y - 52, w, 6);
      this.hpBar.fillStyle(0xff5d5d, 1).fillRect(this.x - w / 2 + 1, this.y - 51, (w - 2) * Math.max(0, this.hp / this.def.hp), 4);
    }
  }

  takeDamage(dmg: number): boolean {
    this.hp -= dmg;
    this.aggroed = true;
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
