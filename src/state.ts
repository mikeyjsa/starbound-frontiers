import type { MissionDef, ObjectiveDef } from './data/missions';

export interface ActiveObjective extends ObjectiveDef { progress: number }

export interface ActiveMission {
  id: string;
  title: string;
  giver: string;
  blurb: string;
  story?: boolean;
  grantsFlags?: string[];
  rewards: MissionDef['rewards'];
  dialog?: MissionDef['dialog'];
  objectives: ActiveObjective[];
  spawns?: MissionDef['spawns'];
}

export interface ColonyState {
  probe: boolean;
  rig: number;                      // 0 = none
  lastTick: number;                 // ms epoch of last accrual
  stockpile: Record<string, number>;
}

export interface GameState {
  version: number;
  system: string; // current star system id
  credits: number;
  cargo: Record<string, number>;
  upgrades: Record<string, number>; // componentId -> level
  research: string[];               // completed node ids
  flags: Record<string, boolean>;
  discovered: string[];
  board: MissionDef[];              // current job-board offers
  active: ActiveMission[];
  completed: string[];
  colonies: Record<string, ColonyState>;
  loadout: { weapon: string; missile: string; shield: string };
  loadoutOwned: string[];
  ship: { hull: number; fuel: number };
  totals: { mined: number; kills: Record<string, number> };
  savedAt: number;
}

export function defaultState(): GameState {
  return {
    version: 1,
    system: 'zerath',
    credits: 250,
    cargo: {},
    upgrades: {},
    research: [],
    flags: {},
    discovered: ['triton_hub'],
    board: [],
    active: [],
    completed: [],
    colonies: {},
    loadout: { weapon: 'pulse', missile: 'seeker', shield: 'deflector' },
    loadoutOwned: ['pulse', 'seeker', 'deflector'],
    ship: { hull: 100, fuel: 100 },
    totals: { mined: 0, kills: {} },
    savedAt: Date.now(),
  };
}
