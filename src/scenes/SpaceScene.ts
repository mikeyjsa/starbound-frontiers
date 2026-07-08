import Phaser from 'phaser';
import { type FieldDef, type SystemDef } from '../data/systems';
import { PlayerShip } from '../entities/PlayerShip';
import { PirateShip } from '../entities/PirateShip';
import { Asteroid } from '../entities/Asteroid';
import { Station } from '../entities/Station';
import { Planet } from '../entities/Planet';
import { GhostShip } from '../entities/GhostShip';
import { Celestial } from '../entities/Celestial';
import { Missile } from '../entities/Missile';
import { PirateStation } from '../entities/PirateStation';
import { Freighter } from '../entities/Freighter';
import { PatrolShip } from '../entities/PatrolShip';
import { EnemyManager } from '../systems/EnemyManager';
import { Mining } from '../systems/MiningManager';
import { Missions } from '../systems/MissionManager';
import { Galaxy, type PoiInfo } from '../systems/GalaxyManager';
import { Save } from '../systems/SaveManager';
import { Upgrades, type Stats } from '../systems/UpgradeManager';
import { Loadout } from '../systems/LoadoutManager';
import { Inv } from '../systems/InventoryManager';
import { bus, EV, notify } from '../events';
import { HUD } from '../ui/HUD';
import { drawMinimap, type MinimapBlip } from '../ui/Minimap';
import { GalaxyMapUI } from '../ui/GalaxyMapUI';
import { InventoryUI } from '../ui/InventoryUI';
import { PlanetUI } from '../ui/PlanetUI';
import { PauseUI } from '../ui/PauseUI';
import { Dialog } from '../ui/Dialog';
import { UIState } from '../ui/dom';

type Interact =
  | { kind: 'dock'; station: Station }
  | { kind: 'planet'; planet: Planet }
  | { kind: 'scan'; id: string; name: string; x: number; y: number }
  | { kind: 'board'; wreck: GhostShip }
  | { kind: 'pod'; missionId: string }
  | { kind: 'mine'; asteroid: Asteroid };

interface GravityWell {
  x: number; y: number;
  surface: number; influence: number; pull: number;
  kind: 'planet' | 'star' | 'blackhole';
  name: string;
  hazard: number; hazardRadius: number;
}

export class SpaceScene extends Phaser.Scene {
  player!: PlayerShip;
  enemies!: EnemyManager;
  asteroids!: Phaser.Physics.Arcade.Group;
  playerBolts!: Phaser.Physics.Arcade.Group;
  enemyBolts!: Phaser.Physics.Arcade.Group;

  private stations: Station[] = [];
  private planets: Planet[] = [];
  private wrecks: GhostShip[] = [];
  private beaconSprites = new Map<string, Phaser.GameObjects.Container>();

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private mineBeam!: Phaser.GameObjects.Graphics;
  private scanTarget: { id: string; t: number } | null = null;
  private jumpSpooling = false;
  private wreckDronesSpawned = false;
  private sysDef!: SystemDef;
  private orbit: { cx: number; cy: number; r: number; dir: number; speed: number; angle: number } | null = null;
  /** spawn override used when arriving from an inter-system jump */
  private static nextSpawn: { x: number; y: number } | null = null;

  // gravity & hazards
  private gravityWells: GravityWell[] = [];
  private heatTickAt = 0;
  private heatToastAt = 0;

  // weapons & powers
  missiles!: Phaser.Physics.Arcade.Group;
  structures!: Phaser.Physics.Arcade.Group;
  private missileCdAt = 0;
  private empReadyAt = 0;
  private blinkReadyAt = 0;
  private ramCdAt = 0;
  private rockCdAt = 0;

  // ambient
  private dust?: Phaser.GameObjects.Particles.ParticleEmitter;

  // civilian traffic & live events
  private freighters!: Phaser.Physics.Arcade.Group;
  private missionAssets: { missionId: string; kind: 'pod' | 'anomaly'; x: number; y: number; obj: Phaser.GameObjects.Container }[] = [];
  private patrols: PatrolShip[] = [];
  private skirmish: { freighter: Freighter; pirates: PirateShip[]; rewarded: boolean } | null = null;

  private hudTimer = 0;
  private mapTimer = 0;
  private discoverTimer = 0;
  private saveTimer = 0;
  private busHandlers: [string, (...args: any[]) => void][] = [];

  private static readonly EMP_CD = 12000;
  private static readonly BLINK_CD = 8000;
  private static readonly MISSILE_CD = 900;

  constructor() { super('Space'); }

  /* ================= CREATE ================= */

  create() {
    // this scene restarts on inter-system jumps — reset instance state
    this.sysDef = Galaxy.sys();
    this.stations = [];
    this.planets = [];
    this.wrecks = [];
    this.beaconSprites = new Map();
    this.gravityWells = [];
    this.busHandlers = [];
    this.scanTarget = null;
    this.jumpSpooling = false;
    this.wreckDronesSpawned = false;
    this.orbit = null;
    this.heatTickAt = this.heatToastAt = 0;
    this.missileCdAt = this.ramCdAt = this.rockCdAt = 0;
    this.missionAssets = [];

    const world = Galaxy.world();
    this.physics.world.setBounds(0, 0, world.w, world.h);
    this.cameras.main.setBounds(0, 0, world.w, world.h);
    this.cameras.main.setBackgroundColor('#05070d');
    this.cameras.main.setZoom(1);

    this.buildBackground();
    this.buildWorld();

    // spawn: jump arrival point, else off the first station, else system entry
    const hub = this.sysDef.stations[0];
    const spawn = SpaceScene.nextSpawn
      ?? (hub ? { x: hub.x + 420, y: hub.y + 120 } : this.sysDef.entry);
    SpaceScene.nextSpawn = null;
    this.player = new PlayerShip(this, spawn.x, spawn.y);
    this.player.onDeath = () => this.onPlayerDeath();
    this.cameras.main.startFollow(this.player, false, 0.08, 0.08);

    // projectiles
    this.playerBolts = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: 80 });
    this.enemyBolts = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: 160 });
    this.missiles = this.physics.add.group();

    // enemies & pirate structures
    this.enemies = new EnemyManager(this);
    this.enemies.setupZones();
    this.structures = this.physics.add.group();
    this.spawnBastions();

    // collisions — everything bounces, fast hits hurt
    this.physics.add.collider(this.player, this.asteroids, () => this.onRockCollision());
    this.physics.add.collider(this.enemies.group, this.asteroids);
    this.physics.add.collider(this.player, this.structures, () => this.onRockCollision());
    this.physics.add.collider(this.player, this.enemies.group, (_p, e) => this.onRamCollision(e as PirateShip));
    this.physics.add.overlap(this.playerBolts, this.enemies.group, (bolt, enemy) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      const e = enemy as PirateShip;
      if (!b.active || !e.active) return;
      const dmg = b.getData('dmg') as number;
      this.impact(b.x, b.y, 0x67f0d8, b.rotation);
      this.popDamage(b.x, b.y - 12, Math.round(dmg));
      const dead = e.takeDamage(dmg);
      // railgun slugs punch through their first victim at reduced power
      const pierce = (b.getData('pierce') as number) ?? 0;
      if (pierce > 0) {
        b.setData('pierce', pierce - 1);
        b.setData('dmg', dmg * 0.6);
      } else {
        this.recycleBolt(b);
      }
      if (dead) {
        this.boom(e.x, e.y, e.def.boss ? 2.2 : 1);
        this.enemies.kill(e);
      }
    });
    this.physics.add.overlap(this.player, this.enemyBolts, (_p, bolt) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      if (!b.active) return;
      this.impact(b.x, b.y, this.player.barrierOn ? 0x67f0d8 : 0xff5d5d, b.rotation);
      const dmg = b.getData('dmg') as number;
      if (!this.player.barrierOn) this.popDamage(this.player.x, this.player.y - 20, Math.round(dmg), '#ff5d5d');
      this.player.takeDamage(dmg);
      this.recycleBolt(b);
    });
    // bolts spark and die on rock
    this.physics.add.overlap(this.playerBolts, this.asteroids, (bolt) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      if (!b.active) return;
      this.impact(b.x, b.y, 0x8b93a1, b.rotation);
      this.recycleBolt(b);
    });
    this.physics.add.overlap(this.enemyBolts, this.asteroids, (bolt) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      if (!b.active) return;
      this.impact(b.x, b.y, 0x8b93a1, b.rotation);
      this.recycleBolt(b);
    });
    // player fire vs pirate structures
    this.physics.add.overlap(this.playerBolts, this.structures, (bolt, st) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      const s = st as PirateStation;
      if (!b.active || !s.active) return;
      const dmg = b.getData('dmg') as number;
      this.impact(b.x, b.y, 0x67f0d8, b.rotation);
      this.popDamage(b.x, b.y, Math.round(dmg));
      this.recycleBolt(b);
      if (s.takeDamage(dmg)) this.destroyBastion(s);
    });
    // missiles
    this.physics.add.overlap(this.missiles, this.enemies.group, (m, _e) => {
      this.explodeMissile(m as Missile);
    });
    this.physics.add.overlap(this.missiles, this.structures, (m, _s) => {
      this.explodeMissile(m as Missile);
    });
    this.physics.add.overlap(this.missiles, this.asteroids, (m, _a) => {
      this.explodeMissile(m as Missile);
    });

    // celestial bodies + gravity wells + ambient dressing
    this.buildCelestials();
    this.buildAmbient();
    this.setupTraffic();

    // starter missile rack (once per save)
    if (!Save.state.flags['msl_granted']) {
      Save.state.flags['msl_granted'] = true;
      if (Inv.count('missile') === 0) Inv.add('missile', 6, 'reward');
    }

    // input
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,I,M,F,Q,X,C,O,SHIFT,SPACE,UP,DOWN,LEFT,RIGHT,ESC') as any;
    this.input.mouse?.disableContextMenu();

    this.mineBeam = this.add.graphics().setDepth(25);

    // systems
    Missions.init();
    Mining.reset();
    this.accrueAllColonies();

    // UI
    HUD.init();
    Dialog.bind();
    GalaxyMapUI.init({
      onJump: (poi) => this.jumpTo(poi),
      onJumpSystem: (id) => this.jumpToSystem(id),
      getPlayer: () => ({ x: this.player.x, y: this.player.y, fuel: this.player.fuel }),
    });

    PauseUI.init({
      beforeSaveFn: () => this.player.syncToSave(),
      onQuitOrLoad: () => {
        // slot loaded: rebuild the world from the fresh state
        SpaceScene.nextSpawn = null;
        this.scene.restart();
      },
      onMenu: () => {
        this.player.syncToSave();
        Save.save();
        HUD.hideAll();
        this.scene.stop();
        this.scene.start('Menu');
      },
    });

    // arrival flourish after an inter-system transit
    if (this.registry.get('arrived')) {
      this.registry.set('arrived', false);
      this.cameras.main.flash(500, 180, 240, 255);
      const ring = this.add.image(this.player.x, this.player.y, 'ring')
        .setTint(0x67f0d8).setAlpha(0.9).setDepth(30).setDisplaySize(30, 30);
      this.tweens.add({
        targets: ring, displayWidth: 700, displayHeight: 700, alpha: 0,
        duration: 700, ease: 'Cubic.out', onComplete: () => ring.destroy(),
      });
      notify(`TRANSIT COMPLETE — ${this.sysDef.name.toUpperCase()}`, 'story');
      Galaxy.discover(this.sysDef.stations[0]?.id ?? '');
    }

    this.bindBus();

    // pause/resume with station docking
    this.events.on(Phaser.Scenes.Events.RESUME, () => {
      HUD.init();
      this.player.refreshStats();
    });
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => this.unbindBus());

    // restore field assets for contracts that survived a reload or transit
    for (const m of Save.state.active) {
      if (m.spawns && !Missions.isComplete(m)) this.spawnMissionAssets(m.id);
    }

    // first-run guidance
    if (Save.state.completed.length === 0 && Save.state.active.length === 0) {
      notify('DOCK AT TRITON HUB TO FIND WORK', 'warn');
    }
  }

  private bindBus() {
    const on = (ev: string, fn: (...args: any[]) => void) => {
      bus.on(ev, fn);
      this.busHandlers.push([ev, fn]);
    };
    on(EV.StatsChanged, () => this.player.refreshStats());
    on(EV.StoryFlag, ({ flag }: { flag: string }) => {
      if (flag === 'beacon_active') this.refreshBeacons();
    });
    on(EV.Scanned, ({ id }: { id: string }) => {
      // The Signal: scanning the beacon springs the pirate ambush
      if (id === 'distress_beacon' && this.missionActive('act1_the_signal')) {
        const poi = Galaxy.poi('distress_beacon')!;
        this.time.delayedCall(600, () => {
          notify('MULTIPLE CONTACTS INBOUND — IT\'S A TRAP', 'bad');
          for (let i = 0; i < 3; i++) {
            const a = Math.random() * Math.PI * 2;
            this.enemies.spawnAt('pirate_scout', poi.x + Math.cos(a) * 700, poi.y + Math.sin(a) * 700, { x: poi.x, y: poi.y, r: 800 });
          }
        });
      }
    });
    on(EV.UiOpen, () => this.physics.world.pause());
    on(EV.UiClose, () => { if (UIState.blocking === 0) this.physics.world.resume(); });
    on(EV.MissionAccepted, ({ id }: { id: string }) => this.spawnMissionAssets(id));
    on(EV.LanderLaunch, ({ planetId }: { planetId: string }) => {
      if (!this.sysDef.planets.some(p => p.id === planetId)) return;
      this.orbit = null;
      this.player.syncToSave();
      Save.save();
      HUD.prompt(null);
      this.mineBeam.clear();
      this.scene.pause();
      this.scene.launch('Surface', { kind: 'planet', id: planetId });
    });
  }

  private unbindBus() {
    for (const [ev, fn] of this.busHandlers) bus.off(ev, fn);
    this.busHandlers = [];
  }

  private missionActive(id: string): boolean {
    return Save.state.active.some(m => m.id === id);
  }

  private buildBackground() {
    const w = this.scale.width, h = this.scale.height;
    // parallax nebulas
    const world = Galaxy.world();
    const tints = this.sysDef.tier === 'dark'
      ? [0x2c1f4a, 0x1c3a4a, 0x3a1c33, 0x24244a]
      : [0x1c4a5e, 0x3d2c5e, 0x5e2c38, 0x2c5e46];
    const nebulas: [number, number, number, number][] = [
      [world.w * 0.25, world.h * 0.2, tints[0], 4.5],
      [world.w * 0.7, world.h * 0.65, tints[1], 5.2],
      [world.w * 0.85, world.h * 0.15, tints[2], 4],
      [world.w * 0.15, world.h * 0.8, tints[3], 3.6],
    ];
    for (const [x, y, tint, scale] of nebulas) {
      this.add.image(x * 0.18, y * 0.18, 'nebula').setScale(scale).setTint(tint).setAlpha(0.75).setScrollFactor(0.15).setDepth(0);
    }
    this.add.tileSprite(0, 0, w, h, 'stars0').setOrigin(0).setScrollFactor(0).setDepth(1).setName('starsA');
    this.add.tileSprite(0, 0, w, h, 'stars1').setOrigin(0).setScrollFactor(0).setDepth(2).setName('starsB');
    this.scale.on('resize', (gs: Phaser.Structs.Size) => {
      (this.children.getByName('starsA') as Phaser.GameObjects.TileSprite)?.setSize(gs.width, gs.height);
      (this.children.getByName('starsB') as Phaser.GameObjects.TileSprite)?.setSize(gs.width, gs.height);
    });
  }

  private buildWorld() {
    // danger zone rings
    for (const z of this.sysDef.zones) {
      if (!z.danger) continue;
      const g = this.add.graphics().setDepth(3);
      g.fillStyle(0xff5d5d, 0.03).fillCircle(z.x, z.y, z.r);
      g.lineStyle(2, 0xff5d5d, 0.14).strokeCircle(z.x, z.y, z.r);
      this.add.text(z.x, z.y - z.r - 26, `⚠ ${z.name.toUpperCase()}`, {
        fontFamily: 'Chakra Petch', fontSize: '14px', color: '#ff5d5d', letterSpacing: 4,
      }).setOrigin(0.5).setAlpha(0.6).setDepth(3);
    }

    for (const s of this.sysDef.stations) this.stations.push(new Station(this, s));
    for (const p of this.sysDef.planets) this.planets.push(new Planet(this, p));
    for (const wr of this.sysDef.wrecks) this.wrecks.push(new GhostShip(this, wr));

    // asteroid fields
    this.asteroids = this.physics.add.group();
    for (const field of this.sysDef.fields) {
      for (let i = 0; i < field.count; i++) this.spawnAsteroid(field);
    }

    this.refreshBeacons();
  }

  private refreshBeacons() {
    for (const b of this.sysDef.beacons) {
      const active = !b.requiresFlag || !!Save.state.flags[b.requiresFlag];
      if (active && !this.beaconSprites.has(b.id)) {
        const c = this.add.container(b.x, b.y).setDepth(9);
        const glow = this.add.image(0, 0, 'glow').setScale(1.6).setTint(0xffd86b).setAlpha(0.5);
        const core = this.add.image(0, 0, 'beacon');
        const label = this.add.text(0, 34, b.name.toUpperCase(), {
          fontFamily: 'Chakra Petch', fontSize: '12px', color: '#ffd86b', letterSpacing: 2,
        }).setOrigin(0.5).setAlpha(0.8);
        c.add([glow, core, label]);
        this.tweens.add({ targets: glow, alpha: 0.1, scale: 0.8, yoyo: true, duration: 800, repeat: -1 });
        this.beaconSprites.set(b.id, c);
      }
    }
  }

  /* ================= CELESTIALS / GRAVITY ================= */

  private buildCelestials() {
    for (const c of this.sysDef.celestials) {
      new Celestial(this, c);
      this.gravityWells.push({
        x: c.x, y: c.y, surface: c.surface, influence: c.influence, pull: c.pull,
        kind: c.kind, name: c.name, hazard: c.hazard, hazardRadius: c.hazardRadius,
      });
    }
    for (const p of this.sysDef.planets) {
      this.gravityWells.push({
        x: p.x, y: p.y, surface: p.surface, influence: p.gravity.influence, pull: p.gravity.pull,
        kind: 'planet', name: p.name, hazard: 0, hazardRadius: 0,
      });
    }
  }

  /** inverse-square gravity, applied to ships, bolts and missiles */
  private applyGravity(dt: number) {
    const pullOn = (x: number, y: number, body: Phaser.Physics.Arcade.Body, factor: number) => {
      for (const w of this.gravityWells) {
        const dx = w.x - x, dy = w.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 > w.influence * w.influence || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const dEff = Math.max(d, w.surface * 0.85);
        const a = w.pull * (w.surface / dEff) * (w.surface / dEff) * factor;
        body.velocity.x += (dx / d) * a * dt;
        body.velocity.y += (dy / d) * a * dt;
      }
    };
    pullOn(this.player.x, this.player.y, this.player.body, 1);
    for (const c of this.enemies.group.getChildren()) {
      const e = c as PirateShip;
      pullOn(e.x, e.y, e.body, 1);
    }
    for (const c of this.missiles.getChildren()) {
      const m = c as Missile;
      if (m.active) pullOn(m.x, m.y, m.body, 0.8);
    }
    for (const group of [this.playerBolts, this.enemyBolts]) {
      for (const c of group.getChildren()) {
        const b = c as Phaser.Physics.Arcade.Image;
        if (b.active) pullOn(b.x, b.y, b.body as Phaser.Physics.Arcade.Body, 0.6);
      }
    }
  }

  /** surface impacts, star heat, event horizons */
  private celestialHazards(_dt: number) {
    const now = this.time.now;
    for (const w of this.gravityWells) {
      // --- player ---
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, w.x, w.y);
      if (w.kind === 'blackhole' && d < w.surface) {
        notify('LOST BEYOND THE HORIZON', 'bad');
        this.player.hull = 0;
        this.player.onDeath?.();
        continue;
      }
      if (d < w.surface + 20 && w.kind !== 'blackhole') {
        this.bounceOffWell(this.player, w, d, true);
      }
      if (w.hazard > 0 && d < w.hazardRadius && now > this.heatTickAt) {
        this.heatTickAt = now + 450;
        const frac = 1 - (d - w.surface) / (w.hazardRadius - w.surface);
        const dmg = w.hazard * Math.max(0.1, Math.min(1, frac)) * 0.45;
        this.player.takeDamage(dmg);
        this.impact(this.player.x + (Math.random() - 0.5) * 30, this.player.y + (Math.random() - 0.5) * 30, 0xffb454);
        if (now > this.heatToastAt) {
          this.heatToastAt = now + 5000;
          notify(`THERMAL WARNING — ${w.name.toUpperCase()} CORONA`, 'bad');
        }
      }
      // --- enemies ---
      for (const c of this.enemies.group.getChildren()) {
        const e = c as PirateShip;
        const ed = Phaser.Math.Distance.Between(e.x, e.y, w.x, w.y);
        if (w.kind === 'blackhole' && ed < w.surface) {
          this.boom(e.x, e.y, 0.7);
          this.enemies.kill(e, false);
        } else if (ed < w.surface + 16 && w.kind !== 'blackhole') {
          this.bounceOffWell(e, w, ed, false);
        }
      }
    }
  }

  private bounceOffWell(ship: PlayerShip | PirateShip, w: GravityWell, d: number, hurts: boolean) {
    const nx = (ship.x - w.x) / (d || 1);
    const ny = (ship.y - w.y) / (d || 1);
    const body = ship.body as Phaser.Physics.Arcade.Body;
    const speed = body.velocity.length();
    // reflect and dampen
    const dot = body.velocity.x * nx + body.velocity.y * ny;
    body.velocity.x = (body.velocity.x - 2 * dot * nx) * 0.55;
    body.velocity.y = (body.velocity.y - 2 * dot * ny) * 0.55;
    // shove clear of the surface
    ship.setPosition(w.x + nx * (w.surface + 26), w.y + ny * (w.surface + 26));
    this.impact(ship.x - nx * 14, ship.y - ny * 14, 0xffb454);
    if (hurts && speed > 150) {
      const dmg = (speed - 130) / 11;
      (ship as PlayerShip).takeDamage(dmg);
      this.popDamage(ship.x, ship.y - 24, Math.round(dmg), '#ffb454');
      this.cameras.main.shake(120, 0.005);
    }
  }

  /* ================= ORBIT ================= */

  private enterOrbit(planet: Planet) {
    const p = planet.def;
    const rx = this.player.x - p.x, ry = this.player.y - p.y;
    const d = Math.hypot(rx, ry) || 1;
    const r = Phaser.Math.Clamp(d, p.surface + 130, p.surface + 420);
    // keep spinning the way you arrived
    const v = this.player.body.velocity;
    const cross = rx * v.y - ry * v.x;
    this.orbit = {
      cx: p.x, cy: p.y, r,
      dir: cross >= 0 ? 1 : -1,
      speed: 170,
      angle: Math.atan2(ry, rx),
    };
    notify(`ORBIT LOCK — ${p.name.toUpperCase()}`);
  }

  private breakOrbit() {
    if (!this.orbit) return;
    const o = this.orbit;
    const tangent = o.angle + o.dir * Math.PI / 2;
    this.player.body.setVelocity(Math.cos(tangent) * o.speed, Math.sin(tangent) * o.speed);
    this.orbit = null;
    notify('ORBIT RELEASED');
  }

  /* ================= COLLISION HANDLERS ================= */

  private onRockCollision() {
    const now = this.time.now;
    if (now < this.rockCdAt) return;
    const speed = this.player.body.velocity.length();
    if (speed < 190) return;
    this.rockCdAt = now + 350;
    const dmg = (speed - 160) / 13;
    this.player.takeDamage(dmg);
    this.impact(this.player.x, this.player.y, 0x8b93a1);
    this.popDamage(this.player.x, this.player.y - 24, Math.round(dmg), '#ffb454');
    this.cameras.main.shake(100, 0.004);
  }

  private onRamCollision(e: PirateShip) {
    const now = this.time.now;
    if (now < this.ramCdAt) return;
    const rel = this.player.body.velocity.clone().subtract(e.body.velocity).length();
    if (rel < 160) return;
    this.ramCdAt = now + 400;
    const dmg = rel / 20;
    this.impact((this.player.x + e.x) / 2, (this.player.y + e.y) / 2, 0xffb454);
    this.popDamage(e.x, e.y - 20, Math.round(dmg), '#ffb454');
    this.player.takeDamage(dmg * 0.45);
    if (e.takeDamage(dmg)) {
      this.boom(e.x, e.y, e.def.boss ? 2.2 : 1);
      this.enemies.kill(e);
    }
  }

  /* ================= PIRATE BASTIONS ================= */

  private spawnBastions() {
    for (const b of this.sysDef.pirateBases) {
      const st = new PirateStation(this, b.id, b.name, b.x, b.y);
      this.structures.add(st);
      st.body.setImmovable(true);
      st.body.moves = false;
    }
  }

  fireStationBolt(st: PirateStation, target: PlayerShip, dmg: number) {
    const bolt = this.enemyBolts.get(st.x, st.y, 'bolt') as Phaser.Physics.Arcade.Image;
    if (!bolt) return;
    const angle = Phaser.Math.Angle.Between(st.x, st.y, target.x, target.y) + (Math.random() - 0.5) * 0.08;
    // lead slightly from the ring edge
    bolt.setPosition(st.x + Math.cos(angle) * 90, st.y + Math.sin(angle) * 90);
    this.launchBolt(bolt, angle, 460, dmg, 0xff8433, new Phaser.Math.Vector2());
    bolt.setScale(1.6, 1.3);
  }

  private destroyBastion(st: PirateStation) {
    const { x, y, baseId, baseName } = st;
    this.boom(x, y, 3);
    this.time.delayedCall(120, () => this.boom(x + 60, y - 40, 1.6));
    this.time.delayedCall(260, () => this.boom(x - 50, y + 50, 1.8));
    Inv.addCredits(Phaser.Math.Between(350, 550));
    Inv.add('salvage_components', Phaser.Math.Between(4, 8), 'loot');
    if (Math.random() < 0.6) Inv.add('cyber_core', 1, 'loot');
    notify(`${baseName.toUpperCase()} DESTROYED`, 'story');
    bus.emit(EV.EnemyKilled, { kind: 'pirate_bastion', x, y });
    this.structures.remove(st);
    st.destroy();
    // pirates rebuild eventually
    this.time.delayedCall(300000, () => {
      if (!this.scene.isActive()) return;
      const def = this.sysDef.pirateBases.find(b => b.id === baseId);
      if (def) {
        const rebuilt = new PirateStation(this, def.id, def.name, def.x, def.y);
        this.structures.add(rebuilt);
        rebuilt.body.setImmovable(true);
        rebuilt.body.moves = false;
        notify(`PIRATE ACTIVITY RESUMING AT ${baseName.toUpperCase()}`, 'warn');
      }
    });
  }

  /* ================= POWERS ================= */

  private fireMissile() {
    const now = this.time.now;
    if (now < this.missileCdAt) return;
    if (Inv.count('missile') <= 0) { notify('MISSILE RACK EMPTY — RESTOCK AT THE HANGAR', 'warn'); return; }
    if (this.player.energy < 8) return;
    this.missileCdAt = now + SpaceScene.MISSILE_CD;
    this.player.energy -= 8;
    Inv.remove('missile', 1);
    const wh = Loadout.missile();
    const rot = this.player.rotation;
    const m = new Missile(
      this,
      this.player.x + Math.cos(rot) * 34,
      this.player.y + Math.sin(rot) * 34,
      rot,
      (42 + Upgrades.stats().damage * 1.4) * wh.dmgMult,
      this.player.body.velocity,
    );
    m.aoe = 140 * wh.aoeMult;
    this.missiles.add(m);
  }

  explodeMissile(m: Missile, secondary = false) {
    if (!m.active) return;
    const { x, y, dmg, aoe } = m;
    m.destroy();
    this.detonate(x, y, dmg, aoe, secondary);
  }

  private detonate(x: number, y: number, dmg: number, aoe: number, secondary: boolean) {
    const wh = Loadout.missile();
    this.boom(x, y, 1.4);
    // cluster warheads: sub-blasts walk outward from the impact
    if (!secondary && wh.cluster) {
      for (let i = 0; i < wh.cluster; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 90 + Math.random() * 110;
        this.time.delayedCall(140 + i * 110, () => {
          if (this.scene.isActive()) this.detonate(x + Math.cos(a) * r, y + Math.sin(a) * r, dmg * 0.8, aoe * 0.8, true);
        });
      }
    }
    for (const c of this.enemies.group.getChildren().slice()) {
      const e = c as PirateShip;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < aoe) {
        const hit = dmg * (1 - (d / aoe) * 0.6);
        // EMP warheads trade damage for a blanket stun
        if (wh.empMs) {
          e.stun(wh.empMs);
          this.popDamage(e.x, e.y - 20, Math.round(hit), '#5aa7ff');
        } else {
          this.popDamage(e.x, e.y - 20, Math.round(hit), '#ff8433');
        }
        if (e.takeDamage(hit)) {
          this.boom(e.x, e.y, e.def.boss ? 2.2 : 1);
          this.enemies.kill(e);
        }
      }
    }
    for (const c of this.structures.getChildren().slice()) {
      const s = c as PirateStation;
      const d = Phaser.Math.Distance.Between(x, y, s.x, s.y);
      if (d < aoe + 80) {
        const hit = dmg * 1.2;
        this.popDamage(s.x, s.y - 40, Math.round(hit), '#ff8433');
        if (s.takeDamage(hit)) this.destroyBastion(s);
      }
    }
  }

  private fireEmp() {
    const now = this.time.now;
    if (now < this.empReadyAt) return;
    if (this.player.energy < 40) { notify('EMP NEEDS 40 PWR', 'warn'); return; }
    this.empReadyAt = now + SpaceScene.EMP_CD;
    this.player.energy -= 40;
    const { x, y } = this.player;
    const RADIUS = 520;
    // shockwave visual
    const ring = this.add.image(x, y, 'ring').setTint(0x5aa7ff).setAlpha(0.9).setDepth(30).setDisplaySize(40, 40);
    this.tweens.add({
      targets: ring, displayWidth: RADIUS * 2, displayHeight: RADIUS * 2, alpha: 0,
      duration: 450, ease: 'Cubic.out', onComplete: () => ring.destroy(),
    });
    this.cameras.main.flash(180, 90, 167, 255);
    // fry enemy bolts
    for (const c of this.enemyBolts.getChildren()) {
      const b = c as Phaser.Physics.Arcade.Image;
      if (b.active && Phaser.Math.Distance.Between(x, y, b.x, b.y) < RADIUS) this.recycleBolt(b);
    }
    // damage + stun ships
    for (const c of this.enemies.group.getChildren().slice()) {
      const e = c as PirateShip;
      if (Phaser.Math.Distance.Between(x, y, e.x, e.y) > RADIUS) continue;
      e.stun(2600);
      this.popDamage(e.x, e.y - 20, 24, '#5aa7ff');
      if (e.takeDamage(24)) {
        this.boom(e.x, e.y, e.def.boss ? 2.2 : 1);
        this.enemies.kill(e);
      }
    }
    notify('EMP DISCHARGE');
  }

  private blink() {
    const now = this.time.now;
    if (now < this.blinkReadyAt) return;
    if (this.player.energy < 25) { notify('BLINK NEEDS 25 PWR', 'warn'); return; }
    this.blinkReadyAt = now + SpaceScene.BLINK_CD;
    this.player.energy -= 25;
    const rot = this.player.rotation;
    let dist = 560;
    // don't blink into a star, planet, or the Maw
    for (const w of this.gravityWells) {
      const tx = this.player.x + Math.cos(rot) * dist;
      const ty = this.player.y + Math.sin(rot) * dist;
      if (Phaser.Math.Distance.Between(tx, ty, w.x, w.y) < w.surface + 80) {
        dist = Math.max(120, Phaser.Math.Distance.Between(this.player.x, this.player.y, w.x, w.y) - w.surface - 100);
      }
    }
    const sx = this.player.x, sy = this.player.y;
    const world = Galaxy.world();
    const tx = Phaser.Math.Clamp(sx + Math.cos(rot) * dist, 60, world.w - 60);
    const ty = Phaser.Math.Clamp(sy + Math.sin(rot) * dist, 60, world.h - 60);
    // afterimages along the path
    for (let i = 0; i < 4; i++) {
      const f = i / 4;
      const ghost = this.add.image(sx + (tx - sx) * f, sy + (ty - sy) * f, this.player.texture.key)
        .setRotation(rot).setScale(this.player.scaleX).setAlpha(0.4 - f * 0.06).setTint(0x67f0d8).setDepth(19);
      this.tweens.add({ targets: ghost, alpha: 0, duration: 320 + i * 60, onComplete: () => ghost.destroy() });
    }
    this.player.setPosition(tx, ty);
    this.impact(tx, ty, 0x67f0d8);
  }

  /* ================= AMBIENT ENVIRONMENT ================= */

  private buildAmbient() {
    // gas clouds drifting through the quadrant
    const cloudTex = this.textures.exists('gascloud_hd') ? 'gascloud_hd' : 'nebula';
    const world2 = Galaxy.world();
    const clouds: [number, number, number, number][] = [
      [world2.w * 0.4, world2.h * 0.19, 0x4a7f8c, 1.6],
      [world2.w * 0.69, world2.h * 0.62, 0x6c4a8c, 2.1],
      [world2.w * 0.87, world2.h * 0.33, 0x4a8c6a, 1.4],
      [world2.w * 0.22, world2.h * 0.7, 0x8c4a5e, 1.8],
    ];
    for (const [x, y, tint, scale] of clouds) {
      const cl = this.add.image(x, y, cloudTex).setTint(tint).setAlpha(0.2).setScale(scale).setDepth(4);
      this.tweens.add({
        targets: cl, x: x + 260, y: y + Phaser.Math.Between(-160, 160), rotation: 0.4,
        duration: 90000, yoyo: true, repeat: -1, ease: 'Sine.inOut',
      });
    }
    // debris fields around dead hulks
    for (const wreck of this.sysDef.wrecks) {
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 160 + Math.random() * 360;
        const chunk = this.add.image(wreck.x + Math.cos(a) * r, wreck.y + Math.sin(a) * r, `asteroid_${i % 3}`)
          .setTint(0x2c3244).setScale(0.3 + Math.random() * 0.4).setAlpha(0.85).setDepth(6);
        this.tweens.add({ targets: chunk, rotation: Math.PI * 2, duration: 30000 + Math.random() * 50000, repeat: -1 });
      }
    }
    // ambient dust around the player
    this.dust = this.add.particles(0, 0, 'chip', {
      lifespan: 5200,
      alpha: { start: 0.2, end: 0 },
      scale: { start: 0.45, end: 0.15 },
      speed: { min: 2, max: 14 },
      quantity: 1,
      frequency: 90,
      emitZone: {
        type: 'random',
        source: new Phaser.Geom.Circle(0, 0, 900) as Phaser.Types.GameObjects.Particles.RandomZoneSource,
      },
    }).setDepth(5);
    // comets
    this.time.addEvent({
      delay: 26000, loop: true,
      callback: () => {
        if (!this.scene.isActive()) return;
        const cam = this.cameras.main;
        const y0 = cam.scrollY + Math.random() * cam.height;
        const fromLeft = Math.random() < 0.5;
        const x0 = cam.scrollX + (fromLeft ? -120 : cam.width + 120);
        const comet = this.add.image(x0, y0, 'bolt').setScale(9, 1.6).setAlpha(0.65)
          .setTint(0xdfefff).setDepth(3).setRotation(fromLeft ? 0.18 : Math.PI - 0.18);
        const head = this.add.image(x0, y0, 'glow').setScale(0.5).setTint(0xdfefff).setAlpha(0.8).setDepth(3);
        const dx = (fromLeft ? 1 : -1) * (cam.width + 300);
        this.tweens.add({
          targets: [comet, head], x: `+=${dx}`, y: `+=${dx * 0.18}`,
          duration: 1500, ease: 'Linear',
          onComplete: () => { comet.destroy(); head.destroy(); },
        });
      },
    });
  }

  /* ================= MISSION FIELD ASSETS ================= */

  /** pods / anomalies / convoys created the moment a contract is signed */
  private spawnMissionAssets(missionId: string) {
    const m = Save.state.active.find(a => a.id === missionId);
    if (!m?.spawns) return;
    if (this.missionAssets.some(a => a.missionId === missionId)) return;
    const world = Galaxy.world();
    const a = Math.random() * Math.PI * 2;
    const dist = 2600 + Math.random() * 1600;
    const x = Phaser.Math.Clamp(this.player.x + Math.cos(a) * dist, 500, world.w - 500);
    const y = Phaser.Math.Clamp(this.player.y + Math.sin(a) * dist, 500, world.h - 500);

    if (m.spawns === 'pod') {
      const c = this.add.container(x, y).setDepth(9);
      const glow = this.add.image(0, 0, 'glow').setScale(1.3).setTint(0xdfefff).setAlpha(0.4);
      const pod = this.add.image(0, 0, 'beacon').setTint(0xdfefff).setScale(1.1);
      const sos = this.add.image(0, 0, 'ring').setTint(0xff5d5d).setAlpha(0.7).setDisplaySize(30, 30);
      const label = this.add.text(0, 36, 'ESCAPE POD', {
        fontFamily: 'Chakra Petch', fontSize: '11px', color: '#dfefff', letterSpacing: 2,
      }).setOrigin(0.5).setAlpha(0.8);
      c.add([glow, pod, sos, label]);
      this.tweens.add({ targets: sos, displayWidth: 130, displayHeight: 130, alpha: 0, duration: 1400, repeat: -1 });
      this.missionAssets.push({ missionId, kind: 'pod', x, y, obj: c });
      notify('POD TRANSPONDER ACQUIRED — MARKED ON MINIMAP');
    } else if (m.spawns === 'anomaly') {
      const c = this.add.container(x, y).setDepth(6);
      const swirl = this.add.image(0, 0, 'nebula').setScale(0.55).setTint(0xb48cff).setAlpha(0.65);
      const core = this.add.image(0, 0, 'glow').setScale(1).setTint(0xdfceff).setAlpha(0.8);
      const label = this.add.text(0, 64, 'ANOMALY', {
        fontFamily: 'Chakra Petch', fontSize: '12px', color: '#b48cff', letterSpacing: 3,
      }).setOrigin(0.5).setAlpha(0.8);
      c.add([swirl, core, label]);
      this.tweens.add({ targets: swirl, rotation: Math.PI * 2, duration: 9000, repeat: -1 });
      this.tweens.add({ targets: core, alpha: 0.3, scale: 0.7, duration: 1300, yoyo: true, repeat: -1 });
      this.missionAssets.push({ missionId, kind: 'anomaly', x, y, obj: c });
      notify('ANOMALY VECTOR LOCKED — MARKED ON MINIMAP');
    } else if (m.spawns === 'convoy') {
      const from = this.sysDef.stations[0] ?? this.sysDef.entry;
      const pts = this.routePoints().filter(p =>
        Phaser.Math.Distance.Between(p.x, p.y, from.x, from.y) > 3000);
      const to = pts[Math.floor(Math.random() * pts.length)] ?? this.sysDef.entry;
      const f = new Freighter(this, from.x + 300, from.y + 160, { x: to.x, y: to.y });
      f.missionId = missionId;
      this.freighters.add(f);
      this.patrols.push(new PatrolShip(this, f.x - 160, f.y - 160, f, -1));
      this.patrols.push(new PatrolShip(this, f.x - 160, f.y + 160, f, 1));
      notify('CONVOY DEPARTING — FORM UP', 'story');
      // pirates know the schedule
      this.time.delayedCall(20000 + Math.random() * 15000, () => {
        if (!this.scene.isActive() || !f.active) return;
        for (let i = 0; i < 2; i++) {
          const p = this.enemies.spawnAt(Math.random() < 0.5 ? 'pirate_hunter' : 'pirate_gunship',
            f.x + 900 + i * 120, f.y + (i ? 300 : -300), { x: f.x, y: f.y, r: 1200 });
          p.prey = f;
        }
        notify('CONVOY AMBUSH — RAIDERS INBOUND', 'bad');
      });
    }
  }

  private removeMissionAsset(missionId: string) {
    const a = this.missionAssets.find(x => x.missionId === missionId);
    if (!a) return;
    a.obj.destroy();
    this.missionAssets = this.missionAssets.filter(x => x !== a);
  }

  /* ================= CIVILIAN TRAFFIC & LIVE EVENTS ================= */

  private setupTraffic() {
    this.freighters = this.physics.add.group();
    this.patrols = [];
    this.skirmish = null;

    // hub security corvettes loiter around every station
    for (const st of this.sysDef.stations) {
      this.patrols.push(new PatrolShip(this, st.x + 380, st.y));
      this.patrols.push(new PatrolShip(this, st.x - 380, st.y));
    }

    // pirate fire hurts haulers
    this.physics.add.overlap(this.enemyBolts, this.freighters, (bolt, fr) => {
      const b = bolt as Phaser.Physics.Arcade.Image;
      const f = fr as Freighter;
      if (!b.active || !f.active) return;
      this.impact(b.x, b.y, 0xff5d5d, b.rotation);
      this.recycleBolt(b);
      if (f.takeDamage(b.getData('dmg') as number)) this.destroyFreighter(f);
    });

    // routine cargo runs
    this.time.addEvent({
      delay: 42000, loop: true, startAt: 30000,
      callback: () => {
        if (this.scene.isActive() && this.freighters.getLength() < 3) this.spawnFreighter();
      },
    });
    // pirate raids on cargo near the player
    this.time.addEvent({
      delay: 105000, loop: true, startAt: 60000,
      callback: () => {
        if (this.scene.isActive() && !this.skirmish) this.spawnSkirmish();
      },
    });
  }

  private routePoints(): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [this.sysDef.entry];
    for (const s of this.sysDef.stations) pts.push({ x: s.x, y: s.y });
    for (const p of this.sysDef.planets) pts.push({ x: p.x, y: p.y });
    for (const f of this.sysDef.fields) pts.push({ x: f.x, y: f.y });
    return pts;
  }

  private spawnFreighter(withEscort = Math.random() < 0.45): Freighter | null {
    const pts = this.routePoints();
    if (pts.length < 2) return null;
    const from = pts[Math.floor(Math.random() * pts.length)];
    let to = pts[Math.floor(Math.random() * pts.length)];
    if (to === from) to = pts[(pts.indexOf(from) + 1) % pts.length];
    const f = new Freighter(this, from.x + 260, from.y + 120, { x: to.x, y: to.y });
    this.freighters.add(f);
    if (withEscort) {
      this.patrols.push(new PatrolShip(this, f.x - 140, f.y - 150, f, -1));
      this.patrols.push(new PatrolShip(this, f.x - 140, f.y + 150, f, 1));
    }
    return f;
  }

  private spawnSkirmish() {
    const a = Math.random() * Math.PI * 2;
    const world = Galaxy.world();
    const x = Phaser.Math.Clamp(this.player.x + Math.cos(a) * 1500, 400, world.w - 400);
    const y = Phaser.Math.Clamp(this.player.y + Math.sin(a) * 1500, 400, world.h - 400);
    const safeTo = this.sysDef.stations[0] ?? this.sysDef.entry;
    const f = new Freighter(this, x, y, { x: safeTo.x, y: safeTo.y });
    f.escortReward = true;
    this.freighters.add(f);
    const kinds = ['pirate_interceptor', Math.random() < 0.5 ? 'pirate_scout' : 'pirate_hunter'];
    const pirates = kinds.map((k, i) => {
      const p = this.enemies.spawnAt(k, x + 300 + i * 90, y + 240, { x, y, r: 900 });
      p.prey = f;
      return p;
    });
    this.skirmish = { freighter: f, pirates, rewarded: false };
    notify('DISTRESS PING — FREIGHTER UNDER PIRATE ATTACK NEARBY', 'bad');
  }

  private destroyFreighter(f: Freighter) {
    this.boom(f.x, f.y, 2.4);
    this.time.delayedCall(150, () => this.boom(f.x + 70, f.y - 30, 1.4));
    if (f.missionId) Missions.fail(f.missionId);
    notify('FREIGHTER LOST — TRAFFIC CONTROL MOURNS THE MANIFEST', 'warn');
    this.freighters.remove(f);
    f.destroy();
  }

  private updateTraffic(dt: number) {
    for (const c of this.freighters.getChildren().slice()) {
      const f = c as Freighter;
      if (f.freighterUpdate(dt)) {
        if (f.missionId) {
          Missions.bump('escort', f.missionId);
          notify('CONVOY ARRIVED — CAPTAIN SENDS HER COMPLIMENTS', 'story');
        }
        this.freighters.remove(f);
        f.destroy();
      }
    }
    const enemyList = this.enemies.group.getChildren() as PirateShip[];
    for (const p of this.patrols) p.patrolUpdate(dt, enemyList);
    this.patrols = this.patrols.filter(p => p.active);

    // escort resolution: raiders dead, hauler breathing → payday
    if (this.skirmish) {
      const s = this.skirmish;
      if (!s.freighter.active) {
        this.skirmish = null;
      } else if (!s.rewarded && s.pirates.every(p => !p.active)) {
        s.rewarded = true;
        const pay = Phaser.Math.Between(160, 260);
        Inv.addCredits(pay);
        notify(`FREIGHTER SAVED — ESCORT BOUNTY +${pay} CR`, 'story');
        this.skirmish = null;
      }
    }
  }

  firePatrolBolt(ship: PatrolShip) {
    const bolt = this.playerBolts.get(ship.x, ship.y, 'bolt') as Phaser.Physics.Arcade.Image;
    if (!bolt) return;
    this.launchBolt(bolt, ship.rotation + (Math.random() - 0.5) * 0.1, 640, 9, 0x9adfff, ship.body.velocity);
  }

  /* ================= DAMAGE POPUPS ================= */

  popDamage(x: number, y: number, amount: number, color = '#ffdf8a') {
    if (amount < 1) return;
    const t = this.add.text(x, y, `${amount}`, {
      fontFamily: 'Chakra Petch', fontSize: '13px', color, stroke: '#05070d', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(40);
    this.tweens.add({
      targets: t, y: y - 34, alpha: 0, duration: 700, ease: 'Cubic.out',
      onComplete: () => t.destroy(),
    });
  }

  private spawnAsteroid(field: FieldDef) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * field.r;
    const ast = new Asteroid(this, field.x + Math.cos(a) * r, field.y + Math.sin(a) * r, field);
    ast.onDepleted = () => {
      this.asteroids.remove(ast);
      this.time.delayedCall(90000 + Math.random() * 60000, () => {
        if (this.scene.isActive()) this.spawnAsteroid(field);
      });
    };
    this.asteroids.add(ast);
    ast.body.setImmovable(true);
    ast.body.moves = false;
    return ast;
  }

  /* ================= WEAPONS ================= */

  firePlayerBolt(ship: PlayerShip, stats: Stats) {
    const w = Loadout.weapon();
    const shots = w.spread
      ? Array.from({ length: w.spread.count }, (_, i) =>
          -w.spread!.arc / 2 + (w.spread!.arc * i) / (w.spread!.count - 1))
      : [0];
    for (const offset of shots) {
      const bolt = this.playerBolts.get(ship.x, ship.y, 'bolt') as Phaser.Physics.Arcade.Image;
      if (!bolt) return;
      this.launchBolt(bolt, ship.rotation + offset, stats.bulletSpeed * w.speedMult,
        stats.damage * w.dmgMult, w.tint, ship.body.velocity);
      bolt.setData('expire', this.time.now + 1400 * (w.lifespanMult ?? 1));
      bolt.setData('pierce', w.pierce ? 1 : 0);
      if (w.pierce) bolt.setScale(1.7, 1.1);
    }
  }

  /** reactive lattice: zap everything that dares to shoot the barrier */
  barrierThorns(player: PlayerShip, dmg: number) {
    for (const c of this.enemies.group.getChildren().slice()) {
      const e = c as PirateShip;
      if (Phaser.Math.Distance.Between(player.x, player.y, e.x, e.y) > 260) continue;
      this.popDamage(e.x, e.y - 16, dmg, '#ffb454');
      this.impact(e.x, e.y, 0xffb454);
      if (e.takeDamage(dmg)) {
        this.boom(e.x, e.y, e.def.boss ? 2.2 : 1);
        this.enemies.kill(e);
      }
    }
  }

  fireEnemyBolt(ship: PirateShip) {
    const tint = ship.def.bulletTint ?? 0xff5d5d;
    const shots = ship.def.twin ? [-11, 11] : [0];
    for (const offset of shots) {
      const px = ship.x + Math.cos(ship.rotation + Math.PI / 2) * offset;
      const py = ship.y + Math.sin(ship.rotation + Math.PI / 2) * offset;
      const bolt = this.enemyBolts.get(px, py, 'bolt') as Phaser.Physics.Arcade.Image;
      if (!bolt) return;
      const spread = (Math.random() - 0.5) * 0.12;
      this.launchBolt(bolt, ship.rotation + spread, ship.def.bulletSpeed, ship.def.dmg, tint, ship.body.velocity);
    }
  }

  private launchBolt(bolt: Phaser.Physics.Arcade.Image, angle: number, speed: number, dmg: number, tint: number, inherit: Phaser.Math.Vector2) {
    bolt.enableBody(true, bolt.x, bolt.y, true, true);
    bolt.setActive(true).setVisible(true).setDepth(15);
    bolt.setScale(1, 1);
    bolt.setTint(tint);
    bolt.setRotation(angle);
    bolt.setData('dmg', dmg);
    bolt.setData('pierce', 0);
    bolt.setData('expire', this.time.now + 1400);
    const body = bolt.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(
      Math.cos(angle) * speed + inherit.x * 0.35,
      Math.sin(angle) * speed + inherit.y * 0.35,
    );
  }

  private recycleBolt(b: Phaser.Physics.Arcade.Image) {
    b.disableBody(true, true);
  }

  private expireBolts() {
    const now = this.time.now;
    for (const group of [this.playerBolts, this.enemyBolts]) {
      for (const child of group.getChildren()) {
        const b = child as Phaser.Physics.Arcade.Image;
        if (b.active && (b.getData('expire') as number) < now) this.recycleBolt(b);
      }
    }
  }

  /* ================= FX ================= */

  boom(x: number, y: number, scale = 1) {
    this.add.particles(x, y, 'chip', {
      speed: { min: 60, max: 260 * scale },
      scale: { start: 1.4 * scale, end: 0 },
      lifespan: 600,
      quantity: Math.round(18 * scale),
      tint: [0xffb454, 0xff5d5d, 0x8b93a1],
      emitting: false,
    }).explode();
    const flash = this.add.image(x, y, 'glow').setScale(2.4 * scale).setTint(0xffb454).setDepth(26);
    this.tweens.add({ targets: flash, alpha: 0, scale: 0.4, duration: 320, onComplete: () => flash.destroy() });
    this.cameras.main.shake(120 * scale, 0.003 * scale);
  }

  /** bullet/collision impact: directional sparks + a small shock ring */
  impact(x: number, y: number, tint: number, angle?: number) {
    const cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig = {
      speed: { min: 40, max: 150 },
      scale: { start: 0.7, end: 0 },
      lifespan: 300,
      quantity: 5,
      tint,
      emitting: false,
    };
    if (angle !== undefined) {
      // sparks ricochet back along the incoming angle
      const back = Phaser.Math.RadToDeg(angle) + 180;
      cfg.angle = { min: back - 55, max: back + 55 };
    }
    const p = this.add.particles(x, y, 'chip', cfg);
    p.explode();
    this.time.delayedCall(450, () => p.destroy());
    const ring = this.add.image(x, y, 'ring').setTint(tint).setAlpha(0.7).setDepth(26).setDisplaySize(10, 10);
    this.tweens.add({
      targets: ring, displayWidth: 46, displayHeight: 46, alpha: 0,
      duration: 220, ease: 'Cubic.out', onComplete: () => ring.destroy(),
    });
  }

  /* ================= DEATH / RESPAWN ================= */

  private onPlayerDeath() {
    this.boom(this.player.x, this.player.y, 1.8);
    const lost = Math.floor(Save.state.credits * 0.1);
    if (lost > 0) {
      Save.state.credits -= lost;
      bus.emit(EV.CreditsChanged);
      notify(`RECOVERY FEE: -${lost} CR`, 'bad');
    }
    const hub = this.sysDef.stations[0] ?? { x: this.sysDef.entry.x, y: this.sysDef.entry.y };
    const stats = Upgrades.stats();
    this.player.setPosition(hub.x + 420, hub.y + 120);
    this.player.body.setVelocity(0, 0);
    this.player.hull = stats.hullMax * 0.6;
    this.player.shield = stats.shieldMax;
    this.player.fuel = Math.max(this.player.fuel, stats.fuelMax * 0.4);
    this.player.invulnUntil = this.time.now + 3000;
    this.cameras.main.flash(600, 255, 60, 60);
    this.player.syncToSave();
    Save.save();
  }

  /* ================= JUMP ================= */

  private jumpTo(poi: PoiInfo) {
    if (this.jumpSpooling) return;
    const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, poi.x, poi.y);
    if (dist < 900) { notify('TARGET TOO CLOSE FOR A JUMP', 'warn'); return; }
    // hostiles nearby?
    for (const e of this.enemies.group.getChildren()) {
      const en = e as PirateShip;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, en.x, en.y) < 700) {
        notify('CANNOT SPOOL — HOSTILES NEARBY', 'bad');
        return;
      }
    }
    const cost = (dist / 1000) * Upgrades.stats().jumpFuel;
    if (this.player.fuel < cost) { notify(`INSUFFICIENT FUEL — NEED ${Math.ceil(cost)}`, 'warn'); return; }

    this.jumpSpooling = true;
    notify('HYPERDRIVE SPOOLING…');
    this.spoolEffect(950);
    this.time.delayedCall(950, () => {
      this.player.fuel -= cost;
      this.cameras.main.flash(350, 103, 240, 216);
      this.warpStreaks(500, 1.6);
      // arrive offset from the poi so you don't land inside it —
      // stars and black holes get a much wider berth
      const arriveAt = poi.kind === 'star' || poi.kind === 'blackhole' ? 1700
        : poi.kind === 'base' ? 950 : 480;
      const a = Math.random() * Math.PI * 2;
      this.player.setPosition(poi.x + Math.cos(a) * arriveAt, poi.y + Math.sin(a) * arriveAt);
      this.player.body.setVelocity(0, 0);
      this.cameras.main.zoomTo(1, 500, 'Back.easeOut');
      this.jumpSpooling = false;
      notify(`JUMP COMPLETE — ${poi.name.toUpperCase()}`);
    });
  }

  /** hyperspace transit to another star system — full warp sequence + scene rebuild */
  private jumpToSystem(systemId: string) {
    if (this.jumpSpooling) return;
    for (const e of this.enemies.group.getChildren()) {
      const en = e as PirateShip;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, en.x, en.y) < 700) {
        notify('CANNOT SPOOL — HOSTILES NEARBY', 'bad');
        return;
      }
    }
    const cost = Galaxy.systemJumpFuel(systemId);
    if (this.player.fuel < cost) { notify(`INSUFFICIENT FUEL — TRANSIT NEEDS ${Math.ceil(cost)}`, 'warn'); return; }

    this.jumpSpooling = true;
    notify('HYPERSPACE TRANSIT — SPOOLING FULL CHARGE…', 'story');
    this.spoolEffect(1900);
    this.warpStreaks(1900, 1);
    this.time.delayedCall(1400, () => this.warpStreaks(600, 2.4));
    this.time.delayedCall(1900, () => {
      this.player.fuel -= cost;
      this.player.syncToSave();
      Galaxy.setSystem(systemId);
      SpaceScene.nextSpawn = { ...Galaxy.sys().entry };
      Save.save();
      this.registry.set('arrived', true);
      this.cameras.main.flash(300, 255, 255, 255);
      this.scene.restart();
    });
  }

  /** charge-up: converging ring + camera push-in + engine shiver */
  private spoolEffect(durationMs: number) {
    this.cameras.main.zoomTo(1.3, durationMs, 'Sine.easeIn');
    const ring = this.add.image(this.player.x, this.player.y, 'ring')
      .setTint(0x67f0d8).setAlpha(0).setDepth(30).setDisplaySize(560, 560);
    this.tweens.add({
      targets: ring, displayWidth: 60, displayHeight: 60, alpha: { from: 0.9, to: 0.2 },
      duration: durationMs, ease: 'Cubic.in',
      onUpdate: () => ring.setPosition(this.player.x, this.player.y),
      onComplete: () => ring.destroy(),
    });
    this.cameras.main.shake(durationMs, 0.0012);
  }

  /** radial star-streaks blasting past the camera — the warp tunnel */
  private warpStreaks(durationMs: number, intensity: number) {
    const cam = this.cameras.main;
    const bursts = Math.round((durationMs / 90) * intensity);
    for (let i = 0; i < bursts; i++) {
      this.time.delayedCall((i / bursts) * durationMs, () => {
        if (!this.scene.isActive()) return;
        const cx = this.player.x, cy = this.player.y;
        const a = Math.random() * Math.PI * 2;
        const r0 = 90 + Math.random() * 160;
        const streak = this.add.image(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, 'bolt')
          .setRotation(a).setScale(2 + Math.random() * 5, 0.7)
          .setTint(Math.random() < 0.4 ? 0x67f0d8 : 0xdfefff)
          .setAlpha(0.85).setDepth(29).setScrollFactor(1);
        const reach = cam.width * 0.8;
        this.tweens.add({
          targets: streak,
          x: cx + Math.cos(a) * (r0 + reach),
          y: cy + Math.sin(a) * (r0 + reach),
          scaleX: 14, alpha: 0,
          duration: 320 + Math.random() * 220,
          ease: 'Cubic.in',
          onComplete: () => streak.destroy(),
        });
      });
    }
  }

  /* ================= INTERACTION ================= */

  private findInteract(): Interact | null {
    const px = this.player.x, py = this.player.y;
    const stats = Upgrades.stats();

    for (const s of this.stations) {
      if (Phaser.Math.Distance.Between(px, py, s.x, s.y) < s.interactRadius) {
        return { kind: 'dock', station: s };
      }
    }
    for (const w of this.wrecks) {
      if (Phaser.Math.Distance.Between(px, py, w.x, w.y) < w.interactRadius) {
        // scan first if a scan objective is open for it
        if (this.scanObjectiveOpen(w.def.id)) return { kind: 'scan', id: w.def.id, name: w.def.name, x: w.x, y: w.y };
        return { kind: 'board', wreck: w };
      }
    }
    for (const p of this.planets) {
      if (Phaser.Math.Distance.Between(px, py, p.x, p.y) < p.interactRadius) {
        return { kind: 'planet', planet: p };
      }
    }
    for (const b of this.sysDef.beacons) {
      if (b.requiresFlag && !Save.state.flags[b.requiresFlag]) continue;
      if (Phaser.Math.Distance.Between(px, py, b.x, b.y) < 300) {
        if (this.scanObjectiveOpen(b.id) || !Save.state.flags[`scanned_${b.id}`]) {
          return { kind: 'scan', id: b.id, name: b.name, x: b.x, y: b.y };
        }
      }
    }
    // mission field assets: drifting pods and anomalies
    for (const asset of this.missionAssets) {
      const d = Phaser.Math.Distance.Between(px, py, asset.x, asset.y);
      if (asset.kind === 'pod' && d < 260) {
        return { kind: 'pod', missionId: asset.missionId };
      }
      if (asset.kind === 'anomaly' && d < 420) {
        return { kind: 'scan', id: `anom:${asset.missionId}`, name: 'Anomaly', x: asset.x, y: asset.y };
      }
    }
    // stars and black holes can be surveyed from the safe edge
    for (const c of this.sysDef.celestials) {
      if (Phaser.Math.Distance.Between(px, py, c.x, c.y) < c.surface + 800) {
        if (this.scanObjectiveOpen(c.id) || !Save.state.flags[`scanned_${c.id}`]) {
          return { kind: 'scan', id: c.id, name: c.name, x: c.x, y: c.y };
        }
      }
    }
    // nearest minable asteroid
    let best: Asteroid | null = null;
    let bestD = stats.mineRange;
    for (const child of this.asteroids.getChildren()) {
      const a = child as Asteroid;
      if (!a.active || a.ore <= 0) continue;
      const d = Phaser.Math.Distance.Between(px, py, a.x, a.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best) return { kind: 'mine', asteroid: best };
    return null;
  }

  private scanObjectiveOpen(poiId: string): boolean {
    for (const m of Save.state.active) {
      for (const o of m.objectives) {
        if (o.kind === 'scan' && o.target === poiId && o.progress < o.qty) return true;
      }
    }
    return false;
  }

  private handleInteract(dt: number) {
    const it = this.findInteract();
    const eDown = this.keys.E.isDown;
    const eJust = Phaser.Input.Keyboard.JustDown(this.keys.E);
    this.mineBeam.clear();

    if (!it) {
      HUD.prompt(null);
      this.scanTarget = null;
      return;
    }

    switch (it.kind) {
      case 'dock': {
        HUD.prompt(`DOCK — ${it.station.def.name.toUpperCase()} [E]`);
        if (eJust) this.dock(it.station);
        break;
      }
      case 'planet': {
        HUD.prompt(this.orbit
          ? `ORBIT LOCK — OPS [E] · BREAK [O / W]`
          : `${it.planet.def.name.toUpperCase()} — OPS [E] · ORBIT [O]`);
        if (eJust && !PlanetUI.isOpen()) {
          Galaxy.discover(it.planet.def.id);
          PlanetUI.open(it.planet.def);
        }
        if (Phaser.Input.Keyboard.JustDown(this.keys.O) && !this.orbit) {
          this.enterOrbit(it.planet);
        }
        break;
      }
      case 'scan': {
        if (eDown) {
          if (!this.scanTarget || this.scanTarget.id !== it.id) this.scanTarget = { id: it.id, t: 0 };
          this.scanTarget.t += dt;
          const frac = Math.min(1, this.scanTarget.t / 2);
          HUD.prompt(`SCANNING ${it.name.toUpperCase()}…`, frac);
          // scan beam visual
          this.mineBeam.lineStyle(2, 0x5aa7ff, 0.8);
          this.mineBeam.lineBetween(this.player.x, this.player.y, it.x, it.y);
          if (frac >= 1) {
            this.scanTarget = null;
            this.completeScan(it.id, it.name);
          }
        } else {
          this.scanTarget = null;
          HUD.prompt(`SCAN ${it.name.toUpperCase()} [HOLD E]`);
        }
        break;
      }
      case 'board': {
        HUD.prompt(`BOARD ${it.wreck.def.name.toUpperCase()} [E]`);
        if (eJust) this.boardWreck(it.wreck);
        break;
      }
      case 'pod': {
        HUD.prompt('RESCUE SURVIVORS [E]');
        if (eJust) {
          Missions.bump('rescue', it.missionId);
          this.impact(this.player.x, this.player.y, 0xdfefff);
          notify('SURVIVOR ABOARD — SHAKING, GRATEFUL, ALIVE', 'story');
          this.removeMissionAsset(it.missionId);
        }
        break;
      }
      case 'mine': {
        if (eDown) {
          HUD.prompt('EXTRACTING…', 1 - it.asteroid.ore / it.asteroid.maxOre);
          this.mineBeam.lineStyle(3, 0xffb454, 0.9);
          this.mineBeam.lineBetween(this.player.x, this.player.y, it.asteroid.x, it.asteroid.y);
          this.mineBeam.lineStyle(1, 0xfff2d0, 0.6);
          this.mineBeam.lineBetween(this.player.x, this.player.y, it.asteroid.x + (Math.random() - 0.5) * 14, it.asteroid.y + (Math.random() - 0.5) * 14);
          const yields = Mining.tick(it.asteroid, dt);
          for (const _y of yields) {
            this.impact(it.asteroid.x, it.asteroid.y, 0xffb454);
          }
        } else {
          HUD.prompt('MINE ASTEROID [HOLD E]');
        }
        break;
      }
    }
  }

  private completeScan(id: string, name: string) {
    Galaxy.discover(id);
    if (!Save.state.flags[`scanned_${id}`]) {
      Save.state.flags[`scanned_${id}`] = true;
      Inv.add('research_data', 2, 'reward');
    }
    bus.emit(EV.Scanned, { id });
    notify(`SCAN COMPLETE: ${name.toUpperCase()}`);
    // anomalies collapse once read
    if (id.startsWith('anom:')) {
      const missionId = id.slice(5);
      const asset = this.missionAssets.find(a => a.missionId === missionId);
      if (asset) {
        this.boom(asset.x, asset.y, 0.8);
        this.removeMissionAsset(missionId);
      }
    }
  }

  private boardWreck(wreck: GhostShip) {
    const m3 = Save.state.active.find(m => m.id === 'act1_silent_wreck');
    if (!m3) {
      notify('THE HULL IS SEALED. SOMETHING INSIDE IS STILL DRAWING POWER.', 'story');
      return;
    }
    const killObj = m3.objectives.find(o => o.kind === 'kill');
    const boxObj = m3.objectives.find(o => o.target === 'black_box');
    if (killObj && killObj.progress < killObj.qty) {
      if (!this.wreckDronesSpawned) {
        this.wreckDronesSpawned = true;
        notify('AIRLOCK CYCLING — DEFENSE DRONES ONLINE', 'bad');
        for (let i = 0; i < killObj.qty; i++) {
          const a = Math.random() * Math.PI * 2;
          this.enemies.spawnAt('ghost_drone', wreck.x + Math.cos(a) * 500, wreck.y + Math.sin(a) * 500, { x: wreck.x, y: wreck.y, r: 700 });
        }
      } else {
        notify('DEFENSE DRONES STILL ACTIVE', 'warn');
      }
      return;
    }
    if (boxObj && Inv.count('black_box') < 1) {
      Inv.add('black_box', 1, 'reward');
      notify('BLACK BOX RECOVERED', 'story');
      Dialog.play([
        { who: 'SHIP COMPUTER', text: 'Recorder secured. Playback header timestamp… invalid. The date is 212 years before this vessel was commissioned.' },
      ]);
      return;
    }
    notify('COLD. SILENT. WAITING.', 'story');
  }

  private dock(station: Station) {
    this.player.body.setVelocity(0, 0);
    HUD.prompt(null);
    this.mineBeam.clear();
    this.scene.pause();
    this.scene.launch('Station', { stationName: station.def.name });
  }

  /* ================= COLONIES ================= */

  private accrueAllColonies() {
    for (const planetId of Object.keys(Save.state.colonies)) {
      Galaxy.accrue(planetId);
    }
  }

  /* ================= DISCOVERY ================= */

  private checkDiscovery() {
    const range = Upgrades.stats().scanRange * 1.5;
    for (const poi of Galaxy.allPois()) {
      if (Galaxy.isDiscovered(poi.id)) continue;
      if (poi.requiresFlag && !Save.state.flags[poi.requiresFlag]) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, poi.x, poi.y) < range) {
        Galaxy.discover(poi.id);
      }
    }
  }

  /* ================= UPDATE ================= */

  update(_t: number, dtMs: number) {
    const dt = Math.min(dtMs / 1000, 0.05);

    // parallax
    const cam = this.cameras.main;
    const sa = this.children.getByName('starsA') as Phaser.GameObjects.TileSprite;
    const sb = this.children.getByName('starsB') as Phaser.GameObjects.TileSprite;
    if (sa) { sa.tilePositionX = cam.scrollX * 0.25; sa.tilePositionY = cam.scrollY * 0.25; }
    if (sb) { sb.tilePositionX = cam.scrollX * 0.5; sb.tilePositionY = cam.scrollY * 0.5; }

    const blocked = UIState.blocking > 0;

    // toggles that work even mid-flight
    if (Phaser.Input.Keyboard.JustDown(this.keys.M) && !blocked && !this.jumpSpooling) {
      GalaxyMapUI.open();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC) && !blocked && !this.jumpSpooling) {
      PauseUI.open();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.I)) {
      InventoryUI.toggle();
    }
    if (InventoryUI.isOpen()) InventoryUI.render();

    if (!blocked && !this.jumpSpooling) {
      // player control
      const pointer = this.input.activePointer;
      const aim = cam.getWorldPoint(pointer.x, pointer.y);
      const wantThrust = this.keys.W.isDown || this.keys.UP.isDown;
      const wantBrake = this.keys.S.isDown || this.keys.DOWN.isDown;

      if (this.orbit) {
        // riding the rail: position follows the circle, ship aims freely
        const o = this.orbit;
        o.angle += o.dir * (o.speed / o.r) * dt;
        this.player.shipUpdate(dt, {
          aim: new Phaser.Math.Vector2(aim.x, aim.y),
          thrust: false, brake: false, boost: false,
          fire: (pointer.isDown && pointer.button === 0) || this.keys.SPACE.isDown,
          barrier: this.keys.F.isDown,
        });
        this.player.body.reset(o.cx + Math.cos(o.angle) * o.r, o.cy + Math.sin(o.angle) * o.r);
        if (wantThrust || wantBrake || Phaser.Input.Keyboard.JustDown(this.keys.O)) {
          this.breakOrbit();
        }
      } else {
        this.player.shipUpdate(dt, {
          aim: new Phaser.Math.Vector2(aim.x, aim.y),
          thrust: wantThrust,
          brake: wantBrake,
          boost: this.keys.SHIFT.isDown,
          fire: (pointer.isDown && pointer.button === 0) || this.keys.SPACE.isDown,
          barrier: this.keys.F.isDown,
        });
      }

      // cruise-burn camera pull-back
      const targetZoom = this.player.isBoosting ? 0.87 : 1;
      if (Math.abs(cam.zoom - targetZoom) > 0.002) {
        cam.setZoom(Phaser.Math.Linear(cam.zoom, targetZoom, Math.min(1, 3.5 * dt)));
      }

      // special powers
      if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) this.fireMissile();
      if (Phaser.Input.Keyboard.JustDown(this.keys.X)) this.fireEmp();
      if (Phaser.Input.Keyboard.JustDown(this.keys.C)) { this.breakOrbit(); this.blink(); }

      this.enemies.update(dt, this.player);

      // pirate structures
      for (const c of this.structures.getChildren()) {
        (c as PirateStation).stationUpdate(dt, this.player, this.enemies);
      }

      // missiles: home, expire, detonate
      const enemyList = this.enemies.group.getChildren() as PirateShip[];
      for (const c of this.missiles.getChildren().slice()) {
        const m = c as Missile;
        if (!m.active) continue;
        if (m.expired) { this.explodeMissile(m); continue; }
        m.steer(dt, enemyList);
      }

      // gravity + hazards
      this.applyGravity(dt);
      this.celestialHazards(dt);

      // civilian traffic, patrols, live events
      this.updateTraffic(dt);

      this.handleInteract(dt);
      Missions.tickGoto(this.player.x, this.player.y);

      // ambient dust follows the flight
      this.dust?.setPosition(this.player.x, this.player.y);
    } else {
      this.player.body.setAcceleration(0, 0);
      this.mineBeam.clear();
    }

    this.expireBolts();

    // throttled housekeeping
    this.discoverTimer += dt;
    if (this.discoverTimer > 0.5) {
      this.discoverTimer = 0;
      this.checkDiscovery();
      this.accrueAllColonies();
    }

    this.hudTimer += dt;
    if (this.hudTimer > 0.1) {
      this.hudTimer = 0;
      const s = Upgrades.stats();
      const now = this.time.now;
      HUD.update({
        hull: this.player.hull, hullMax: s.hullMax,
        shield: this.player.shield, shieldMax: s.shieldMax,
        energy: this.player.energy, energyMax: s.energyMax,
        fuel: this.player.fuel, fuelMax: s.fuelMax,
        powers: {
          barrier: this.player.barrierOn,
          missiles: Inv.count('missile'),
          emp: Math.max(0, (this.empReadyAt - now) / SpaceScene.EMP_CD),
          blink: Math.max(0, (this.blinkReadyAt - now) / SpaceScene.BLINK_CD),
        },
      });
    }

    this.mapTimer += dt;
    if (this.mapTimer > 0.2) {
      this.mapTimer = 0;
      const blips: MinimapBlip[] = [{ x: this.player.x, y: this.player.y, kind: 'player' }];
      for (const child of this.enemies.group.getChildren()) {
        const e = child as PirateShip;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) < 3200) {
          blips.push({ x: e.x, y: e.y, kind: e.def.boss ? 'boss' : 'enemy' });
        }
      }
      for (const asset of this.missionAssets) {
        blips.push({ x: asset.x, y: asset.y, kind: 'objective' });
      }
      for (const child of this.freighters.getChildren()) {
        const f = child as Freighter;
        blips.push({ x: f.x, y: f.y, kind: f.missionId ? 'objective' : 'friend' });
      }
      drawMinimap(document.getElementById('minimap') as HTMLCanvasElement, blips);
    }

    this.saveTimer += dt;
    if (this.saveTimer > 25) {
      this.saveTimer = 0;
      this.player.syncToSave();
      Save.save();
    }
  }
}
