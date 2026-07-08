import Phaser from 'phaser';

/**
 * All art is generated at boot — placeholder-quality by design so the
 * gameplay systems could land first. Swapping any texture key for a
 * loaded sprite sheet upgrades visuals without touching game code.
 */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // baked from the user's Solar Winds GLBs (tools/*.glb via tools/bake.html) —
    // all optional: procedural textures stand in for anything missing
    this.load.image('ship_hd', '/sprites/player-ship.png');
    this.load.image('star_hd', '/sprites/star-sun.png');
    this.load.image('blackhole_hd', '/sprites/blackhole-well.png');
    this.load.image('planet_rocky_hd', '/sprites/planet-rocky.png');
    this.load.image('planet_opal_hd', '/sprites/planet-opal.png');
    this.load.image('gascloud_hd', '/sprites/gas-cloud.png');
    // Meshy-generated assets (see meshy_output/ + tools/bake.html)
    this.load.image('astronaut_hd', '/sprites/astronaut.png');
    this.load.image('lander_hd', '/sprites/lander.png');
    this.load.image('planet_volcanic_hd', '/sprites/planet-volcanic.png');
    this.load.image('planet_ice_hd', '/sprites/planet-ice.png');
    this.load.image('planet_alien_hd', '/sprites/planet-alien.png');
    this.load.image('station_hd', '/sprites/station-trade.png');
    this.load.image('pirate_station_hd', '/sprites/station-pirate.png');
    this.load.image('pirate_interceptor_hd', '/sprites/enemy-interceptor.png');
    this.load.image('pirate_scout_hd', '/sprites/enemy-interceptor.png');  // shared hull, bigger scale
    this.load.image('pirate_gunship_hd', '/sprites/enemy-gunship.png');
    this.load.image('pirate_hunter_hd', '/sprites/enemy-gunship.png');     // shared hull, smaller scale
    this.load.image('pirate_destroyer_hd', '/sprites/enemy-destroyer.png');
    this.load.image('pirate_leader_hd', '/sprites/enemy-warlord.png');
    this.load.image('freighter_hd', '/sprites/freighter.png');
    this.load.image('wreck_hd', '/sprites/ghost-wreck.png');
    this.load.image('ghost_drone_hd', '/sprites/ghost-drone.png');
    this.load.image('escort_hd', '/sprites/escort-fighter.png');
    this.load.image('asteroid_0_hd', '/sprites/asteroid-0.png');
    this.load.image('asteroid_1_hd', '/sprites/asteroid-1.png');
    this.load.image('asteroid_2_hd', '/sprites/asteroid-2.png');
    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn('[boot] optional asset missing:', file.key);
    });
  }

  create() {
    this.makeShipTextures();
    this.makeRockTextures();
    this.makeStructureTextures();
    this.makeFxTextures();
    this.makeBackgroundTextures();
    this.scene.start('Menu');
  }

  /* ---------------- ships (all drawn facing RIGHT) ---------------- */

  private ship(key: string, w: number, h: number, hull: number, accent: number, drawExtra?: (g: Phaser.GameObjects.Graphics) => void) {
    const g = this.add.graphics();
    // main hull — angular dart
    g.fillStyle(hull, 1);
    g.fillPoints([
      new Phaser.Geom.Point(w, h / 2),
      new Phaser.Geom.Point(w * 0.28, h * 0.08),
      new Phaser.Geom.Point(0, h * 0.3),
      new Phaser.Geom.Point(w * 0.16, h / 2),
      new Phaser.Geom.Point(0, h * 0.7),
      new Phaser.Geom.Point(w * 0.28, h * 0.92),
    ], true);
    // accent stripe
    g.fillStyle(accent, 1);
    g.fillRect(w * 0.3, h * 0.44, w * 0.42, h * 0.12);
    // cockpit
    g.fillStyle(0x0a1220, 1);
    g.fillCircle(w * 0.62, h / 2, h * 0.14);
    g.lineStyle(1.5, accent, 0.9);
    g.strokeCircle(w * 0.62, h / 2, h * 0.14);
    drawExtra?.(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private makeShipTextures() {
    this.ship('ship', 56, 40, 0xcfd8e3, 0x67f0d8);
    this.ship('pirate_interceptor', 30, 20, 0x4a3a40, 0xff5d5d);
    this.ship('pirate_scout', 40, 30, 0x5a4247, 0xff5d5d);
    this.ship('pirate_hunter', 52, 38, 0x6e4a50, 0xff5d5d);
    this.ship('pirate_gunship', 62, 48, 0x64484e, 0xff5d5d, (g) => {
      // side cannon pods
      g.fillStyle(0x3b2f33, 1);
      g.fillRect(20, 2, 22, 7);
      g.fillRect(20, 39, 22, 7);
      g.fillStyle(0xff5d5d, 1);
      g.fillRect(40, 3, 5, 5);
      g.fillRect(40, 40, 5, 5);
    });
    this.destroyerTexture();
    this.ship('pirate_leader', 84, 60, 0x7a3d45, 0xff8433, (g) => {
      g.fillStyle(0xff5d5d, 1);
      g.fillTriangle(20, 6, 44, 6, 32, 16);
      g.fillTriangle(20, 54, 44, 54, 32, 44);
    });
    this.ship('ghost_drone', 42, 32, 0x9aa4c4, 0xb48cff);
  }

  /** long capital hull, drawn facing right like the fighters */
  private destroyerTexture() {
    const g = this.add.graphics();
    const w = 136, h = 52;
    g.fillStyle(0x54424a, 1);
    g.fillPoints([
      new Phaser.Geom.Point(w, h / 2),
      new Phaser.Geom.Point(w * 0.82, h * 0.16),
      new Phaser.Geom.Point(w * 0.2, h * 0.06),
      new Phaser.Geom.Point(0, h * 0.32),
      new Phaser.Geom.Point(0, h * 0.68),
      new Phaser.Geom.Point(w * 0.2, h * 0.94),
      new Phaser.Geom.Point(w * 0.82, h * 0.84),
    ], true);
    // armor ridge
    g.fillStyle(0x3a2d33, 1);
    g.fillRect(w * 0.14, h * 0.38, w * 0.62, h * 0.24);
    // turrets
    g.fillStyle(0x2b2126, 1);
    g.fillCircle(w * 0.3, h * 0.5, 7);
    g.fillCircle(w * 0.55, h * 0.5, 7);
    g.lineStyle(1.5, 0xff8433, 0.9);
    g.strokeCircle(w * 0.3, h * 0.5, 7);
    g.strokeCircle(w * 0.55, h * 0.5, 7);
    // engine blocks
    g.fillStyle(0xff5d5d, 1);
    g.fillRect(0, h * 0.36, 4, h * 0.1);
    g.fillRect(0, h * 0.54, 4, h * 0.1);
    // running lights
    g.fillStyle(0xff8433, 1);
    g.fillRect(w * 0.72, h * 0.2, 3, 3);
    g.fillRect(w * 0.72, h * 0.77, 3, 3);
    g.generateTexture('pirate_destroyer', w, h);
    g.destroy();
  }

  /* ---------------- asteroids ---------------- */

  private makeRockTextures() {
    for (let v = 0; v < 3; v++) {
      const g = this.add.graphics();
      const size = 64;
      const cx = size / 2, cy = size / 2;
      const pts: Phaser.Geom.Point[] = [];
      const n = 9 + v;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = size * 0.32 + Math.random() * size * 0.14;
        pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
      }
      g.fillStyle(0x5d636e, 1);
      g.fillPoints(pts, true);
      g.lineStyle(2, 0x3b404a, 1);
      g.strokePoints(pts, true, true);
      // craters
      g.fillStyle(0x484e59, 1);
      for (let c = 0; c < 4; c++) {
        g.fillCircle(cx + (Math.random() - 0.5) * size * 0.4, cy + (Math.random() - 0.5) * size * 0.4, 2 + Math.random() * 4);
      }
      // lit edge (fake top-left keylight for the 2.5D feel)
      g.lineStyle(2, 0x8b93a1, 0.7);
      g.beginPath();
      for (let i = 0; i <= Math.floor(n / 2); i++) {
        const p = pts[i % n];
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      }
      g.strokePath();
      g.generateTexture(`asteroid_${v}`, size, size);
      g.destroy();
    }
  }

  /* ---------------- stations / planets / wrecks ---------------- */

  private makeStructureTextures() {
    // station ring
    {
      const g = this.add.graphics();
      const s = 200, c = s / 2;
      g.lineStyle(10, 0x39465e, 1);
      g.strokeCircle(c, c, 82);
      g.lineStyle(2, 0x67f0d8, 0.8);
      g.strokeCircle(c, c, 90);
      // docking pylons
      g.fillStyle(0x4a5a76, 1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.fillRect(c + Math.cos(a) * 78 - 5, c + Math.sin(a) * 78 - 5, 10, 10);
      }
      g.generateTexture('station_ring', s, s);
      g.destroy();
    }
    // station core
    {
      const g = this.add.graphics();
      const s = 120, c = s / 2;
      g.fillStyle(0x2b3a52, 1);
      g.fillCircle(c, c, 40);
      g.lineStyle(2, 0x67f0d8, 0.9);
      g.strokeCircle(c, c, 40);
      g.fillStyle(0x101827, 1);
      g.fillCircle(c, c, 24);
      // window lights
      g.fillStyle(0xffd86b, 1);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 28 + Math.random() * 9;
        g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 2, 2);
      }
      g.generateTexture('station_core', s, s);
      g.destroy();
    }
    // planet — canvas radial gradient (tinted at runtime)
    {
      const size = 256;
      const canvas = this.textures.createCanvas('planet', size, size)!;
      const ctx = canvas.getContext();
      const grad = ctx.createRadialGradient(size * 0.35, size * 0.32, size * 0.05, size * 0.5, size * 0.5, size * 0.52);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#b9b9b9');
      grad.addColorStop(0.8, '#5d5d5d');
      grad.addColorStop(1, '#181818');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
      ctx.fill();
      // latitude banding
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#000';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(0, size * (0.2 + i * 0.12), size, 3 + Math.random() * 6);
      }
      ctx.globalAlpha = 1;
      // re-clip to circle
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      canvas.refresh();
    }
    // wreck hull
    {
      const g = this.add.graphics();
      const w = 170, h = 64;
      g.fillStyle(0x2c3244, 1);
      g.fillPoints([
        new Phaser.Geom.Point(w * 0.95, h * 0.5),
        new Phaser.Geom.Point(w * 0.6, h * 0.1),
        new Phaser.Geom.Point(w * 0.18, h * 0.22),
        new Phaser.Geom.Point(0, h * 0.55),
        new Phaser.Geom.Point(w * 0.22, h * 0.9),
        new Phaser.Geom.Point(w * 0.66, h * 0.85),
      ], true);
      // hull breach
      g.fillStyle(0x05070d, 1);
      g.fillCircle(w * 0.4, h * 0.5, 9);
      g.fillCircle(w * 0.55, h * 0.34, 5);
      // broken spar
      g.lineStyle(4, 0x3d465e, 1);
      g.lineBetween(w * 0.6, h * 0.1, w * 0.72, -4);
      g.lineStyle(1.5, 0xb48cff, 0.5);
      g.strokeCircle(w * 0.4, h * 0.5, 9);
      g.generateTexture('wreck', w, h + 6);
      g.destroy();
    }
    // pirate bastion — spiked ring fortress
    {
      const g = this.add.graphics();
      const s = 220, c = s / 2;
      // spikes
      g.fillStyle(0x3a2d33, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tip = 104, base = 74, half = 0.22;
        g.fillTriangle(
          c + Math.cos(a) * tip, c + Math.sin(a) * tip,
          c + Math.cos(a - half) * base, c + Math.sin(a - half) * base,
          c + Math.cos(a + half) * base, c + Math.sin(a + half) * base,
        );
      }
      g.lineStyle(9, 0x54424a, 1);
      g.strokeCircle(c, c, 76);
      g.lineStyle(2, 0xff5d5d, 0.9);
      g.strokeCircle(c, c, 84);
      // hex core
      g.fillStyle(0x2b2126, 1);
      const hex: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        hex.push(new Phaser.Geom.Point(c + Math.cos(a) * 46, c + Math.sin(a) * 46));
      }
      g.fillPoints(hex, true);
      g.lineStyle(2, 0xff5d5d, 0.8);
      g.strokePoints(hex, true, true);
      // window lights
      g.fillStyle(0xff8433, 1);
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 18 + Math.random() * 22;
        g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 3, 3);
      }
      g.generateTexture('pirate_station', s, s);
      g.destroy();
    }
    // star (procedural fallback for star_hd)
    {
      const size = 320;
      const canvas = this.textures.createCanvas('sun', size, size)!;
      const ctx = canvas.getContext();
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, '#fff8e8');
      grad.addColorStop(0.28, '#ffd86b');
      grad.addColorStop(0.52, '#ff8433');
      grad.addColorStop(0.75, 'rgba(255,93,60,0.25)');
      grad.addColorStop(1, 'rgba(255,93,60,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      canvas.refresh();
    }
    // black hole (procedural fallback for blackhole_hd)
    {
      const size = 320;
      const canvas = this.textures.createCanvas('blackhole', size, size)!;
      const ctx = canvas.getContext();
      const c = size / 2;
      // accretion disk
      const disk = ctx.createRadialGradient(c, c, size * 0.16, c, c, size * 0.48);
      disk.addColorStop(0, 'rgba(255,180,84,0.95)');
      disk.addColorStop(0.35, 'rgba(180,110,255,0.5)');
      disk.addColorStop(0.7, 'rgba(90,60,160,0.18)');
      disk.addColorStop(1, 'rgba(90,60,160,0)');
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.ellipse(c, c, size * 0.48, size * 0.34, 0.5, 0, Math.PI * 2);
      ctx.fill();
      // event horizon
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(c, c, size * 0.15, 0, Math.PI * 2);
      ctx.fill();
      // photon ring
      ctx.strokeStyle = 'rgba(255,240,220,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c, c, size * 0.155, 0, Math.PI * 2);
      ctx.stroke();
      canvas.refresh();
    }
    // beacon
    {
      const g = this.add.graphics();
      g.fillStyle(0xffd86b, 1);
      g.fillPoints([
        new Phaser.Geom.Point(12, 0), new Phaser.Geom.Point(24, 12),
        new Phaser.Geom.Point(12, 24), new Phaser.Geom.Point(0, 12),
      ], true);
      g.fillStyle(0x05070d, 1);
      g.fillCircle(12, 12, 4);
      g.generateTexture('beacon', 24, 24);
      g.destroy();
    }
  }

  /* ---------------- fx ---------------- */

  private makeFxTextures() {
    // bolt (white, tinted at runtime)
    {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(0, 0, 16, 5, 2.5);
      g.generateTexture('bolt', 16, 5);
      g.destroy();
    }
    // soft glow (canvas radial)
    {
      const size = 64;
      const canvas = this.textures.createCanvas('glow', size, size)!;
      const ctx = canvas.getContext();
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      canvas.refresh();
    }
    // shadow ellipse
    {
      const w = 72, h = 28;
      const canvas = this.textures.createCanvas('shadow', w, h)!;
      const ctx = canvas.getContext();
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(1, h / w);
      ctx.translate(-w / 2, -h / 2);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      canvas.refresh();
    }
    // chip particle
    {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 4, 4);
      g.generateTexture('chip', 4, 4);
      g.destroy();
    }
    // missile (faces right)
    {
      const g = this.add.graphics();
      g.fillStyle(0xcfd8e3, 1);
      g.fillRoundedRect(3, 2, 13, 4, 2);
      g.fillStyle(0xff8433, 1);
      g.fillTriangle(16, 1, 21, 4, 16, 7);
      g.fillStyle(0x8b93a1, 1); // tail fins
      g.fillRect(0, 0, 4, 2);
      g.fillRect(0, 6, 4, 2);
      g.generateTexture('missile', 22, 8);
      g.destroy();
    }
    // astronaut (procedural fallback, faces up — rotation math adds PI/2)
    {
      const g = this.add.graphics();
      g.fillStyle(0x8b93a1, 1);       // backpack
      g.fillRoundedRect(3, 8, 12, 10, 3);
      g.fillStyle(0xe8ecf2, 1);       // suit body
      g.fillRoundedRect(4, 2, 10, 12, 4);
      g.fillStyle(0xff8433, 1);       // accent stripe
      g.fillRect(8, 4, 2, 8);
      g.fillStyle(0x1a2432, 1);       // visor
      g.fillCircle(9, 4, 3.4);
      g.lineStyle(1, 0xffd86b, 0.9);
      g.strokeCircle(9, 4, 3.4);
      g.generateTexture('astronaut', 18, 20);
      g.destroy();
    }
    // lander (procedural fallback, top-down)
    {
      const g = this.add.graphics();
      const s = 56, c = s / 2;
      // splayed legs
      g.lineStyle(3, 0x54606e, 1);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.lineBetween(c + Math.cos(a) * 10, c + Math.sin(a) * 10, c + Math.cos(a) * 24, c + Math.sin(a) * 24);
        g.fillStyle(0x54606e, 1);
        g.fillCircle(c + Math.cos(a) * 24, c + Math.sin(a) * 24, 3);
      }
      // octagonal descent module
      const oct: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        oct.push(new Phaser.Geom.Point(c + Math.cos(a) * 14, c + Math.sin(a) * 14));
      }
      g.fillStyle(0x3a4557, 1);
      g.fillPoints(oct, true);
      g.lineStyle(1.5, 0x67f0d8, 0.9);
      g.strokePoints(oct, true, true);
      // top thruster
      g.fillStyle(0x22304a, 1);
      g.fillCircle(c, c, 6);
      g.lineStyle(1, 0xffb454, 0.9);
      g.strokeCircle(c, c, 6);
      g.generateTexture('lander', s, s);
      g.destroy();
    }
    // freighter — boxy cargo hauler (faces right)
    {
      const g = this.add.graphics();
      const w = 84, h = 34;
      g.fillStyle(0x46525f, 1);                    // spine
      g.fillRect(6, h / 2 - 5, w - 20, 10);
      g.fillStyle(0x3a4557, 1);                    // cargo blocks
      for (let i = 0; i < 4; i++) g.fillRect(10 + i * 15, 3, 12, h - 6);
      g.fillStyle(0x67f0d8, 0.9);                  // container lights
      for (let i = 0; i < 4; i++) g.fillRect(14 + i * 15, h / 2 - 1, 4, 2);
      g.fillStyle(0x5d6b7a, 1);                    // command cab
      g.fillRoundedRect(w - 18, h / 2 - 8, 16, 16, 4);
      g.fillStyle(0xffd86b, 1);
      g.fillRect(w - 8, h / 2 - 3, 4, 6);          // cockpit glow
      g.fillStyle(0xff8433, 1);                    // engines
      g.fillRect(0, h / 2 - 7, 4, 5);
      g.fillRect(0, h / 2 + 2, 4, 5);
      g.generateTexture('freighter', w, h);
      g.destroy();
    }
    // surface resource node — crystal cluster (white, tinted at runtime)
    {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(10, 2, 14, 16, 6, 16);
      g.fillTriangle(4, 8, 8, 18, 0, 18);
      g.fillTriangle(16, 7, 20, 17, 12, 17);
      g.fillStyle(0xffffff, 0.5);
      g.fillTriangle(10, 5, 12, 14, 8, 14);
      g.generateTexture('node', 20, 19);
      g.destroy();
    }
    // supply crate
    {
      const g = this.add.graphics();
      g.fillStyle(0x54606e, 1);
      g.fillRect(0, 0, 18, 18);
      g.fillStyle(0x3a4557, 1);
      g.fillRect(2, 2, 14, 14);
      g.lineStyle(2, 0xffb454, 0.9);
      g.lineBetween(9, 0, 9, 18);
      g.lineBetween(0, 9, 18, 9);
      g.generateTexture('crate', 18, 18);
      g.destroy();
    }
    // flora tuft — alien growth for planet surfaces (white, tinted)
    {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 0.9);
      g.fillTriangle(7, 14, 9, 14, 8, 2);
      g.fillTriangle(3, 14, 5, 14, 2, 5);
      g.fillTriangle(11, 14, 13, 14, 14, 4);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 3, 1.6);
      g.fillCircle(2, 6, 1.3);
      g.fillCircle(14, 5, 1.3);
      g.generateTexture('flora', 16, 15);
      g.destroy();
    }
    // critter — six-legged surface skitterer
    {
      const g = this.add.graphics();
      g.lineStyle(1, 0x8b93a1, 1);
      for (let i = 0; i < 3; i++) {
        g.lineBetween(3 + i * 3, 1, 4 + i * 3, 4);
        g.lineBetween(3 + i * 3, 9, 4 + i * 3, 6);
      }
      g.fillStyle(0x5d6b7a, 1);
      g.fillEllipse(6, 5, 9, 5);
      g.fillStyle(0xffb454, 1);
      g.fillCircle(10, 5, 1.2);
      g.generateTexture('critter', 12, 10);
      g.destroy();
    }
    // ground speckle tile (grayscale noise, tinted per world)
    {
      const size = 256;
      const canvas = this.textures.createCanvas('ground', size, size)!;
      const ctx = canvas.getContext();
      ctx.fillStyle = '#8a8a8a';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 900; i++) {
        const v = 90 + Math.floor(Math.random() * 110);
        ctx.fillStyle = `rgba(${v},${v},${v},${0.25 + Math.random() * 0.5})`;
        const r = Math.random() < 0.92 ? 1 + Math.random() * 2 : 3 + Math.random() * 5;
        ctx.beginPath();
        ctx.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
      canvas.refresh();
    }
    // ring (EMP shockwave / barrier bubble / impact ring — tinted at runtime)
    {
      const size = 128;
      const canvas = this.textures.createCanvas('ring', size, size)!;
      const ctx = canvas.getContext();
      const c = size / 2;
      const grad = ctx.createRadialGradient(c, c, size * 0.36, c, c, size * 0.5);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.72, 'rgba(255,255,255,0.85)');
      grad.addColorStop(0.86, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      canvas.refresh();
    }
  }

  /* ---------------- background ---------------- */

  private makeBackgroundTextures() {
    for (let layer = 0; layer < 2; layer++) {
      const size = 512;
      const key = `stars${layer}`;
      const canvas = this.textures.createCanvas(key, size, size)!;
      const ctx = canvas.getContext();
      const count = layer === 0 ? 90 : 45;
      for (let i = 0; i < count; i++) {
        const x = Math.random() * size, y = Math.random() * size;
        const r = layer === 0 ? Math.random() * 1.1 : 0.8 + Math.random() * 1.6;
        const a = 0.25 + Math.random() * (layer === 0 ? 0.4 : 0.65);
        ctx.fillStyle = `rgba(${210 + Math.random() * 45},${215 + Math.random() * 40},255,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      canvas.refresh();
    }
    // nebula blob (tinted at runtime)
    {
      const size = 512;
      const canvas = this.textures.createCanvas('nebula', size, size)!;
      const ctx = canvas.getContext();
      for (let i = 0; i < 5; i++) {
        const x = size * (0.3 + Math.random() * 0.4);
        const y = size * (0.3 + Math.random() * 0.4);
        const r = size * (0.18 + Math.random() * 0.22);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, 'rgba(255,255,255,0.16)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
      canvas.refresh();
    }
  }
}
