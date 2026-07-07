import { $, show, hide, UIState } from './dom';
import { bus, EV } from '../events';
import { Galaxy, type PoiInfo } from '../systems/GalaxyManager';
import { Save } from '../systems/SaveManager';
import { Upgrades } from '../systems/UpgradeManager';

const KIND_COLORS: Record<string, string> = {
  station: '#67f0d8', planet: '#ffb454', field: '#8a97a8',
  wreck: '#b48cff', beacon: '#ffd86b', zone: '#ff5d5d',
  star: '#ffd86b', blackhole: '#b48cff', base: '#ff5d5d',
};

const TIER_COLORS: Record<string, string> = {
  core: '#67f0d8', frontier: '#ffb454', dark: '#b48cff',
};

let open = false;
let onJump: ((poi: PoiInfo) => void) | null = null;
let onJumpSystem: ((systemId: string) => void) | null = null;
let getPlayer: (() => { x: number; y: number; fuel: number }) | null = null;
let bound = false;

function visiblePois(): PoiInfo[] {
  return Galaxy.allPois().filter(p => {
    if (!Galaxy.isDiscovered(p.id)) return false;
    if (p.requiresFlag && !Save.state.flags[p.requiresFlag]) return false;
    return true;
  });
}

function renderSystems() {
  const strip = $('#map-systems');
  const current = Galaxy.currentId();
  strip.innerHTML = Galaxy.systems().map(s => {
    const here = s.id === current;
    const fuel = here ? '' : ` · ${Math.ceil(Galaxy.systemJumpFuel(s.id))} FUEL`;
    return `<button class="map-sys ${here ? 'here' : ''}" data-sys="${s.id}" style="--tier:${TIER_COLORS[s.tier]}">
      <b>${s.name.toUpperCase()}</b><span>${s.tier.toUpperCase()}${here ? ' · CURRENT' : fuel}</span>
    </button>`;
  }).join('');
  strip.querySelectorAll<HTMLButtonElement>('.map-sys').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sys!;
      if (id === Galaxy.currentId()) return;
      GalaxyMapUI.close();
      onJumpSystem?.(id);
    });
  });
}

function draw() {
  const canvas = $('#map-canvas') as unknown as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const world = Galaxy.world();
  const sys = Galaxy.sys();
  const { width: W, height: H } = canvas;
  const sx = W / world.w, sy = H / world.h;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#04060c';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(29,42,64,0.7)';
  for (let gx = 0; gx <= world.w; gx += 2000) {
    ctx.beginPath(); ctx.moveTo(gx * sx, 0); ctx.lineTo(gx * sx, H); ctx.stroke();
  }
  for (let gy = 0; gy <= world.h; gy += 2000) {
    ctx.beginPath(); ctx.moveTo(0, gy * sy); ctx.lineTo(W, gy * sy); ctx.stroke();
  }

  // system name watermark
  ctx.fillStyle = 'rgba(109,127,153,0.16)';
  ctx.font = '48px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(sys.name.toUpperCase(), 24, H - 28);

  // zone rings
  for (const z of sys.zones) {
    if (!Galaxy.isDiscovered(z.id)) continue;
    ctx.beginPath();
    ctx.arc(z.x * sx, z.y * sy, z.r * sx, 0, Math.PI * 2);
    ctx.fillStyle = z.danger ? 'rgba(255,93,93,0.07)' : 'rgba(138,151,168,0.05)';
    ctx.fill();
    ctx.strokeStyle = z.danger ? 'rgba(255,93,93,0.4)' : 'rgba(138,151,168,0.25)';
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = '10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(z.name.toUpperCase(), z.x * sx, (z.y - z.r) * sy - 6);
  }

  for (const poi of visiblePois()) {
    if (poi.kind === 'zone') continue;
    const px = poi.x * sx, py = poi.y * sy;
    ctx.fillStyle = KIND_COLORS[poi.kind];
    ctx.beginPath();
    if (poi.kind === 'station' || poi.kind === 'base') { ctx.rect(px - 5, py - 5, 10, 10); }
    else if (poi.kind === 'planet' || poi.kind === 'blackhole') { ctx.arc(px, py, 7, 0, Math.PI * 2); }
    else if (poi.kind === 'star') { ctx.arc(px, py, 10, 0, Math.PI * 2); }
    else { ctx.arc(px, py, 4, 0, Math.PI * 2); }
    ctx.fill();
    if (poi.kind === 'blackhole') {
      ctx.fillStyle = '#05070d';
      ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(219,230,244,0.75)';
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(poi.name, px, py + 20);
  }

  // player
  const p = getPlayer?.();
  if (p) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#67f0d8';
    ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#67f0d8';
    ctx.font = '10px "Chakra Petch", sans-serif';
    ctx.fillText('YOU', p.x * sx, p.y * sy - 14);
    $('#map-fuel').textContent = `FUEL ${Math.floor(p.fuel)} — LOCAL JUMP ~${Upgrades.stats().jumpFuel.toFixed(1)}/1000u`;
  }
}

function clickHandler(e: MouseEvent) {
  const canvas = $('#map-canvas') as unknown as HTMLCanvasElement;
  const world = Galaxy.world();
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const my = (e.clientY - rect.top) * (canvas.height / rect.height);
  const sx = canvas.width / world.w, sy = canvas.height / world.h;
  let best: PoiInfo | null = null;
  let bestD = 26; // px hit radius
  for (const poi of visiblePois()) {
    if (poi.kind === 'zone') continue;
    const d = Math.hypot(poi.x * sx - mx, poi.y * sy - my);
    if (d < bestD) { bestD = d; best = poi; }
  }
  if (best) {
    GalaxyMapUI.close();
    onJump?.(best);
  }
}

function keyHandler(e: KeyboardEvent) {
  if (e.code === 'KeyM' || e.code === 'Escape') {
    e.preventDefault();
    GalaxyMapUI.close();
  }
}

export const GalaxyMapUI = {
  isOpen() { return open; },

  init(opts: {
    onJump: (poi: PoiInfo) => void;
    onJumpSystem: (systemId: string) => void;
    getPlayer: () => { x: number; y: number; fuel: number };
  }) {
    onJump = opts.onJump;
    onJumpSystem = opts.onJumpSystem;
    getPlayer = opts.getPlayer;
    if (!bound) {
      bound = true;
      ($('#map-canvas') as unknown as HTMLCanvasElement).addEventListener('click', clickHandler);
      $('#btn-map-close').addEventListener('click', () => GalaxyMapUI.close());
    }
  },

  toggle() { open ? GalaxyMapUI.close() : GalaxyMapUI.open(); },

  open() {
    if (open) return;
    open = true;
    UIState.blocking++;
    bus.emit(EV.UiOpen);
    show('#map');
    renderSystems();
    draw();
    document.addEventListener('keydown', keyHandler);
  },

  close() {
    if (!open) return;
    open = false;
    UIState.blocking--;
    hide('#map');
    document.removeEventListener('keydown', keyHandler);
    bus.emit(EV.UiClose);
  },
};
