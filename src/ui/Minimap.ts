import { Galaxy } from '../systems/GalaxyManager';
import { Save } from '../systems/SaveManager';

export interface MinimapBlip { x: number; y: number; kind: 'player' | 'enemy' | 'boss' | 'objective' | 'friend' }

const KIND_COLORS: Record<string, string> = {
  station: '#67f0d8',
  planet: '#ffb454',
  field: '#8a97a8',
  wreck: '#b48cff',
  beacon: '#ffd86b',
  zone: '#ff5d5d',
  star: '#ffd86b',
  blackhole: '#b48cff',
  base: '#ff5d5d',
};

export function drawMinimap(canvas: HTMLCanvasElement, blips: MinimapBlip[]) {
  const ctx = canvas.getContext('2d')!;
  const world = Galaxy.world();
  const { width: W, height: H } = canvas;
  const sx = W / world.w, sy = H / world.h;
  ctx.clearRect(0, 0, W, H);

  // grid
  ctx.strokeStyle = 'rgba(29,42,64,0.6)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= world.w; gx += 3000) {
    ctx.beginPath(); ctx.moveTo(gx * sx, 0); ctx.lineTo(gx * sx, H); ctx.stroke();
  }
  for (let gy = 0; gy <= world.h; gy += 3000) {
    ctx.beginPath(); ctx.moveTo(0, gy * sy); ctx.lineTo(W, gy * sy); ctx.stroke();
  }

  // danger zones (discovered only)
  for (const z of Galaxy.sys().zones) {
    if (!Galaxy.isDiscovered(z.id)) continue;
    ctx.beginPath();
    ctx.arc(z.x * sx, z.y * sy, z.r * sx, 0, Math.PI * 2);
    ctx.fillStyle = z.danger ? 'rgba(255,93,93,0.08)' : 'rgba(138,151,168,0.05)';
    ctx.fill();
  }

  // discovered POIs
  for (const poi of Galaxy.allPois()) {
    if (poi.kind === 'zone') continue;
    if (!Galaxy.isDiscovered(poi.id)) continue;
    if (poi.requiresFlag && !Save.state.flags[poi.requiresFlag]) continue;
    ctx.fillStyle = KIND_COLORS[poi.kind] ?? '#dbe6f4';
    const px = poi.x * sx, py = poi.y * sy;
    ctx.beginPath();
    if (poi.kind === 'station') {
      ctx.rect(px - 3, py - 3, 6, 6);
    } else if (poi.kind === 'base') {
      ctx.rect(px - 2.5, py - 2.5, 5, 5);
    } else {
      const r = poi.kind === 'star' ? 5 : poi.kind === 'planet' || poi.kind === 'blackhole' ? 3.5 : 2.5;
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fill();
    if (poi.kind === 'blackhole') {
      ctx.fillStyle = '#05070d';
      ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // live blips
  for (const b of blips) {
    if (b.kind === 'player') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(103,240,216,0.8)';
      ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 6, 0, Math.PI * 2); ctx.stroke();
    } else if (b.kind === 'objective') {
      // pulsing amber diamond — go here
      ctx.fillStyle = '#ffd86b';
      ctx.save();
      ctx.translate(b.x * sx, b.y * sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    } else if (b.kind === 'friend') {
      ctx.fillStyle = 'rgba(154,223,255,0.9)';
      ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = b.kind === 'boss' ? '#ff5d5d' : 'rgba(255,93,93,0.9)';
      const s = b.kind === 'boss' ? 3 : 1.8;
      ctx.fillRect(b.x * sx - s / 2, b.y * sy - s / 2, s, s);
    }
  }
}
