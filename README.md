# STARBOUND // FRONTIERS

A 2.5D top-down open-world space RPG that runs entirely in the browser.
Phaser 3 + TypeScript + Vite. No backend, no assets to download — every
texture is generated procedurally at boot.

**Visual concept:** *cold void flight terminal* — gunmetal panels cut at
angles, hairline teal strokes, amber alerts, mono type, faint scanlines.
The world itself sells the 2.5D: parallax nebulas, drop shadows under every
hull, keylit asteroids, planets with terminator shading.

## Run it

```bash
npm install
npm run dev        # http://localhost:4800
npm run build      # production build to dist/ (Phaser code-split)
```

## Controls

| Input | Action |
|---|---|
| Mouse | Aim ship |
| LMB / SPACE | Fire pulse cannons |
| W / ↑ | Thrust |
| S / ↓ | Brake |
| SHIFT | Cruise burn (drains energy + fuel) |
| Q | Seeker missile (ammo — restock at the Hangar) |
| F (hold) | Energy barrier — eats enemy fire, drains PWR hard |
| X | EMP burst — damages + stuns everything nearby |
| C | Blink — short teleport dash with afterimages |
| O | Orbit lock near a planet (thrust or O again to break) |
| E | Interact — dock, scan (hold), mine (hold), board, orbital ops |
| M | Galaxy chart — local jumps + inter-system hyperspace transits |
| I | Cargo manifest |

**On foot (EVA):** WASD walk, SHIFT sprint (burns O2 faster), hold E to
harvest, E at the lander/airlock to return. O2 refills near the lander.

## What's in the first playable

Everything in the milestone list is functional:

1. **Main menu** — new pilot / resume flight (localStorage save)
2. **Space flight** — inertial 2.5D flight, cruise boost, energy/fuel economy
3. **Asteroid mining** — 2 fields, weighted ore tables, rare crystal rolls, depletion + respawn
4. **Pirate combat** — scouts, hunters, and the Redscar Warlord boss (orbit-strafe AI, zone respawns, loot)
5. **Inventory** — cargo hold with capacity, weightless data/quest items
6. **Mission board** — Act 1 story chain + procedurally generated contracts (hunt / mine / salvage / survey / kill-order)
7. **Upgrades** — 7 ship systems × 5 marks (hyperdrive, cruise engine, shields, weapons, mining laser, scanner, cargo)
8. **Research** — 12 nodes across 6 categories, unlocked by finishing Act 1
9. **Ghost ship discovery** — the Silent Wreck: scan → defense drones → black box recovery
10. **Story Act 1 — THE SIGNAL** — First Haul → The Signal → The Silent Wreck → Foothold (Act 2 hook)

Plus: planet colonies on Vorga-9 (probe → rig → offline-accruing stockpile),
hyperjump fast travel with fuel costs and combat lockout, fog-of-war
discovery on the quadrant chart, death/recovery loop, autosave.

### Celestial physics & combat depth (v0.2)

- **Gravity** — inverse-square wells on both planets, the star **Zerath Prime**,
  and the black hole **The Maw**. Pulls ships, enemies, missiles, and even
  bolts. The Maw's event horizon is a one-way trip; the star's corona cooks
  your hull. Slingshots are free if you're brave.
- **Real collisions** — everything bounces (asteroids, planets, ships,
  structures) with speed-based hull damage, directional impact sparks, shock
  rings, and floating damage numbers.
- **Seeker missiles (Q)** — homing, AoE, limited ammo, restock at the Hangar.
- **Energy barrier (hold F)** — a bubble that absorbs enemy fire into PWR.
- **EMP burst (X)** / **Blink (C)** — crowd-control stun and a teleport dash.
- **Varied enemy fleet** — interceptor swarms, scouts, hunters, twin-cannon
  gunships, slow burst-firing destroyers, the Redscar Warlord — three AI
  profiles (swarm / strafe / heavy artillery) plus the **Redscar Bastion**,
  a pirate fortress that shells you and launches reinforcements until razed.
- **Living environment** — drifting gas clouds (baked from Solar Winds GLBs),
  ambient dust, comet flybys, debris around the Silent Wreck, a second
  colony world (**Opaline**).

### The wider galaxy (v0.3)

- **Three star systems** reachable by hyperspace transit from the galaxy
  chart (M): **Zerath Quadrant** (core, story), **Vantar Reach** (frontier —
  richer belts, destroyer patrols, the Reachwatch Bastion, colony worlds
  Ashfall and Veil), and **Kharon Deep** (dark sector — no stations, a
  bigger singularity, ghost fleets, and Sepulchre with alien surface salvage).
  Each system is its own world, up to 16000×12000.
- **Planet orbit (O)** — lock into a circular orbit rail; aim and fire
  freely while riding it, thrust to break away.
- **EVA / lander mode** — from Planet Ops, launch a lander and walk the
  surface (or walk a station concourse from the Hangar). Harvest surface
  resource nodes unique to each world against a **limited oxygen** clock;
  O2 refills near the lander, and running dry costs you a medical fee.
  Astronaut + lander models generated with **Meshy AI** (`meshy_output/`),
  baked to sprites via `tools/bake.html`.
- **Flight feel** — twin-engine exhaust trails, afterburner plume + camera
  pull-back on cruise burn, and a proper warp sequence for jumps: charge
  ring, radial star-streaks, hyperspace tunnel on system transits.
- **Combat pacing** — all enemy classes flew ~20% slower after pilot
  feedback; dogfights are readable instead of frantic.

### Meshy art pass + a living galaxy (v0.4)

- **Full Meshy AI asset fleet** (`meshy_output/`, baked via `tools/bake.html`):
  player ship, astronaut, lander, 4 pirate hulls (interceptor/gunship/
  destroyer/warlord), wheel-shaped trade station, spiked pirate bastion,
  volcanic/ice/alien planets, swirling black-hole accretion disk, ore
  asteroids (3 rotations), gas clouds. Procedural textures remain as
  automatic fallbacks for every key.
- **Ship loadouts** (`src/data/loadout.ts`, bought & equipped at the Shipyard):
  weapons — Pulse Cannons / Scatter Array (5-bolt fan) / Helix Railgun
  (piercing slug); warheads — Seeker / Cluster (splits mid-flight) / EMP
  (area stun); shield matrices — Deflector / Reactive Lattice (shocks
  attackers) / Aegis Weave (stronger barrier, heavier drain). All stack
  with upgrade marks and research.
- **Living space** — neutral freighter traffic runs station-planet routes,
  pirates raid them (rescues pay), station defense patrols engage raiders,
  and periodic skirmish events erupt near the flight path.
- **Docking, alive** — hangar-bay scene behind the station panel (landing
  pad, your ship under work lights, service drones, welding sparks) plus a
  rotating station news ticker.
- **Surfaces, alive** — swaying alien flora, skittering native critters,
  wind-blown dust, meteor streaks overhead, richer terrain variation.

### Art refresh, save slots & richer landings (v0.5)

- **New art** — hand-crafted *Interstellar*-style black hole (void core,
  photon ring, lensed arc), cross-armed deep-space station with stylized
  bronze/teal lighting, Meshy container freighter for the traffic lanes.
- **Save system** — ESC opens the Ship's Log: three manual save slots
  (save/load with timestamps, credits, and system shown), quit-to-menu,
  plus slot loading from the main menu. Autosave still runs on dock,
  undock, and every 25s.
- **Landing cinematic** — the lander now descends on a retro-burn, kicks
  up a dust ring on touchdown, and the pilot climbs out before you get
  control. Station arrivals get an airlock hiss.
- **Your colonies exist on the ground** — probed worlds show the survey
  probe; each rig mark adds a lit hab-block with a smoking stack near the
  landing site.
- **Alien ruins** — glowing rune pillars on worlds carrying alien salvage.
- **Concourse upgrades** — market kiosks with holo-signs, an observation
  viewport with passing traffic, more crates and dock workers.

### Capital lanes & contract variety (v0.6)

- **Bulk freighters** — haulers are now 240px capital ships (850 hull),
  slow and stately, with ~45% of runs escorted by a two-fighter navy wing
  (Meshy white/teal escort fighters) that holds formation and engages raiders.
- **Three new contract types** on every job board:
  *Cold Rescue* (find a drifting escape pod, take the survivor aboard),
  *Anomalous Reading* (chase down and scan a collapsing anomaly),
  *Convoy Escort* (fly wing on a hauler through a scheduled ambush —
  it arrives, you get paid; it dies, the contract fails).
  Mission targets get pulsing amber diamonds on the minimap.
- **Two new ship systems** at the Shipyard: **Fusion Reactor** (energy
  capacity + regen — feeds lasers, barrier, EMP, and blink) and
  **Hull Plating** (structure).
- **Ghost fleet art** — Meshy spectral defense drone (bone-white, violet
  core) and derelict wreck hull for the Silent Wreck and Drowned Choir.

### Meshy AI art pass (v0.3.1)

The placeholder art is gone. Thirteen models were generated with the
**Meshy text-to-3D API** (sources + task history in `meshy_output/`,
GLBs in `tools/`, baked to top-down sprites in `public/sprites/`):
astronaut + lander (EVA), interceptor / gunship / destroyer / warlord
hulls (scout and hunter share hulls at different scales), the teal-lit
trade station, the spiked pirate bastion, volcanic / ice / alien planets,
a glowing accretion-disk black hole, and a cratered ore asteroid baked at
three rotations for field variety. Every texture key falls back to the
procedural version if a sprite file is missing, so the game never breaks
on absent art. Re-bake any GLB at `/tools/bake.html`.

## Architecture

```
src/
  main.ts               Phaser bootstrap
  events.ts             global event bus — the multiplayer seam
  state.ts              serializable GameState (one JSON blob)
  data/                 pure data: items, upgrades, research, enemies,
                        systems (Zerath Quadrant), missions (story + templates)
  systems/              headless managers, no rendering:
    SaveManager         StorageDriver interface (localStorage now, Supabase later)
    InventoryManager    cargo, credits, market
    UpgradeManager      derived Stats pipeline (base × upgrades × research)
    ResearchManager     tech tree
    MissionManager      offers, acceptance, objective tracking, turn-in
    GalaxyManager       POIs, discovery, colonies/rigs (timestamp accrual)
    MiningManager       extraction pacing + yield rolls
    EnemyManager        zone spawning, AI group, loot, respawn
  entities/             Phaser game objects (PlayerShip, PirateShip, Asteroid,
                        Station, Planet, GhostShip)
  scenes/               Boot (procedural textures), MainMenu, Space, Station
  ui/                   DOM cockpit: HUD, Minimap, MissionTracker, StationUI,
                        UpgradeUI, ResearchUI, InventoryUI, GalaxyMapUI,
                        PlanetUI, Dialog
```

**Design note vs. the original spec:** Research/Upgrade/Planet/SystemMap were
specced as separate Phaser scenes. They're implemented as DOM overlay modules
(`src/ui/*`) driven by two scenes (Space + Station) instead — same feature
set, better text rendering, and the station stays one coherent place. The
requested module names all exist.

### Multiplayer readiness

Every gameplay mutation flows through the managers and announces itself on
the event bus (`events.ts`). Co-op later means: a `NetAdapter` that
serializes bus events + input snapshots per player, a second `PlayerShip`
instance keyed by player id, and shared `GameState` reconciliation. Nothing
in the entities or scenes assumes a single pilot beyond `SpaceScene.player`.

### Supabase readiness

`SaveManager` persists one serializable `GameState` blob through a
`StorageDriver` interface. Swapping localStorage for Supabase is one driver
implementation; the schema is already versioned for migration.

## Roadmap (post-milestone)

- Acts 2–5 (Ghost Fleet, The Collective, Ancient Architects, The Rift)
- Additional quadrants (Frontier / Outer Rim / Dark Sectors) — `data/systems.ts` is already multi-system shaped
- WebAudio synth SFX, real sprite art over the procedural placeholder keys
- Black holes + probe gameplay, EMP weapons, tractor beam / salvage drones
- Supabase persistence, then 2-player co-op via the event bus seam
