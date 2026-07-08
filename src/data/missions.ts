export interface DialogLine { who: string; text: string }

export interface ObjectiveDef {
  kind: 'collect' | 'kill' | 'scan' | 'goto' | 'flag' | 'rescue' | 'escort';
  target: string;
  qty: number;
  label: string;
}

export interface MissionDef {
  id: string;
  title: string;
  giver: string;
  blurb: string;
  story?: boolean;
  requiresFlags?: string[];
  acceptFlags?: string[];   // set the moment the mission is accepted
  grantsFlags?: string[];   // set at turn-in
  objectives: ObjectiveDef[];
  rewards: { credits?: number; items?: Record<string, number> };
  dialog?: { accept?: DialogLine[]; turnIn?: DialogLine[] };
  /** scene-side asset to spawn when accepted (pod / anomaly / convoy) */
  spawns?: 'pod' | 'anomaly' | 'convoy';
}

export const VOSS = 'DR ELARA VOSS';
export const ROOK = 'TALIA ROOK';
export const VALE = 'COMMANDER VALE';

/* ============================================================
   ACT 1 — THE SIGNAL
   ============================================================ */
export const STORY: MissionDef[] = [
  {
    id: 'act1_first_haul',
    title: 'First Haul',
    giver: ROOK,
    story: true,
    blurb: 'Triton Hub runs on iron and nobody ships it for free. Take that clunker out to the Ironwake, fill the hold, and prove you can earn.',
    objectives: [
      { kind: 'collect', target: 'iron', qty: 10, label: 'Mine 10 Iron Ore in the Ironwake field' },
    ],
    rewards: { credits: 400 },
    grantsFlags: ['met_voss'],
    dialog: {
      accept: [
        { who: ROOK, text: 'Hold E near a rock and let the laser chew. Watch the pirates in the drift — they like new pilots. New pilots are slow.' },
      ],
      turnIn: [
        { who: ROOK, text: 'Not bad. Hull still attached, cargo full — around here that counts as talent.' },
        { who: VOSS, text: 'Excuse me — pilot. Dr Elara Voss, Hub Science Annex. My array keeps catching a signal from past the Ironwake. Officially it doesn\'t exist. Unofficially… come see me when you\'re bored of hauling rocks.' },
      ],
    },
  },
  {
    id: 'act1_the_signal',
    title: 'The Signal',
    giver: VOSS,
    story: true,
    requiresFlags: ['met_voss'],
    acceptFlags: ['beacon_active'],
    blurb: 'The signal repeats every 61 seconds. The military calls it a sensor ghost. Ghosts don\'t keep time. I\'ve triangulated a distress beacon in the Ironwake\'s northern drift — go and listen.',
    objectives: [
      { kind: 'goto', target: 'distress_beacon', qty: 1, label: 'Reach the distress beacon' },
      { kind: 'scan', target: 'distress_beacon', qty: 1, label: 'Run a full-spectrum scan [hold E]' },
      { kind: 'kill', target: 'pirate_scout', qty: 3, label: 'Drive off the ambushers' },
    ],
    rewards: { credits: 700, items: { research_data: 5 } },
    grantsFlags: ['signal_found'],
    dialog: {
      accept: [
        { who: VOSS, text: 'Take a full reading and get out. And pilot — beacons that old attract scavengers. Expect company.' },
      ],
      turnIn: [
        { who: VOSS, text: 'This isn\'t a distress call. It\'s a repeater — something rebroadcasting a much older voice. The origin vector points at a hulk the charts call the Silent Wreck.' },
        { who: VOSS, text: 'I need its flight recorder. Whatever you do, don\'t listen to the playback yourself.' },
      ],
    },
  },
  {
    id: 'act1_silent_wreck',
    title: 'The Silent Wreck',
    giver: VOSS,
    story: true,
    requiresFlags: ['signal_found'],
    acceptFlags: ['wreck_marked'],
    blurb: 'The wreck predates the colony by decades. Nobody logged it, nobody salvaged it. That frightens me more than the pirates do. Board it. Bring me the black box.',
    objectives: [
      { kind: 'goto', target: 'silent_wreck', qty: 1, label: 'Locate the Silent Wreck' },
      { kind: 'scan', target: 'silent_wreck', qty: 1, label: 'Scan the hull [hold E]' },
      { kind: 'kill', target: 'ghost_drone', qty: 2, label: 'Disable the wreck\'s defenses' },
      { kind: 'collect', target: 'black_box', qty: 1, label: 'Recover the black box [E at the wreck]' },
    ],
    rewards: { credits: 1200, items: { research_data: 10 } },
    grantsFlags: ['act1_complete', 'research_unlocked', 'probes_unlocked'],
    dialog: {
      accept: [
        { who: VOSS, text: 'Its transponder died before either of us was born, yet something aboard is still drawing power. Be careful what you wake.' },
      ],
      turnIn: [
        { who: VOSS, text: 'The recorder is encrypted with a cipher I have never seen — and I wrote my thesis on ciphers nobody has seen.' },
        { who: VOSS, text: 'The Hub is opening its Research Annex to you. Take these probe schematics too — whatever spoke first, spoke from much further out.' },
      ],
    },
  },
  {
    id: 'act1_foothold',
    title: 'Foothold',
    giver: VOSS,
    story: true,
    requiresFlags: ['act1_complete'],
    blurb: 'If we\'re reaching past the charts, we need industry of our own. Vorga-9 is ugly, airless, and rich. Perfect. Put a probe down, then a rig.',
    objectives: [
      { kind: 'flag', target: 'vorga9_probe', qty: 1, label: 'Deploy a survey probe at Vorga-9 [E near planet]' },
      { kind: 'flag', target: 'vorga9_rig', qty: 1, label: 'Establish a mining rig on Vorga-9' },
    ],
    rewards: { credits: 900, items: { research_data: 8 } },
    grantsFlags: ['colony_established'],
    dialog: {
      turnIn: [
        { who: VOSS, text: 'Rigs are pumping. Now — about that cipher. I isolated the header last night. The black box isn\'t transmitting TO anything, pilot.' },
        { who: VOSS, text: 'It\'s counting down.' },
      ],
    },
  },
];

/* ============================================================
   PROCEDURAL JOB BOARD
   Situation + choice + complication live in the flavor text and
   spawn logic; templates below keep the numbers honest.
   ============================================================ */

let jobCounter = 0;

const HUNT_BLURBS = [
  'Raiders hit a grain convoy off the Ironwake this morning. Two crews still breathing, one isn\'t. Thin the drift.',
  'A scout wing has been tagging cargo transponders for someone bigger. Remove the eyes.',
  'The Red Scar crews are getting bold. Bold pirates become organized pirates. Interrupt the process.',
];
const MINE_BLURBS = [
  'The Hub foundry is running on fumes. Standing bounty on ore, no questions about the dents in your hull.',
  'A bulk hauler skipped its run and left the smelters starving. Fill the gap, name your price. Actually — we\'ll name the price.',
];
const SALVAGE_BLURBS = [
  'Wrecks don\'t grieve and scrap doesn\'t rust out here. Strip salvage from destroyed raiders and the Hub pays clean credits.',
  'Insurance wants proof the drift is dangerous. Charred pirate components count as proof.',
];
const SURVEY_BLURBS = [
  'The Annex charts are older than the station. Fly the vector, log what\'s actually out there.',
  'Long-eyes picked up a mass shadow we can\'t explain. Probably rock. Probably.',
];

function pick<T>(arr: T[], r: () => number): T { return arr[Math.floor(r() * arr.length)]; }
function ri(min: number, max: number, r: () => number) { return min + Math.floor(r() * (max - min + 1)); }

export function generateOffer(r: () => number, surveyTargets: [string, string][] = []): MissionDef {
  const id = `job_${Date.now().toString(36)}_${jobCounter++}`;
  const roll = r();

  if (roll < 0.22) {
    // Pirate hunt — target class scales pay
    const table: [string, string, string, number, number, number][] = [
      // kind, title, plural, minQty, maxQty, payPer
      ['pirate_interceptor', 'Bounty: Interceptor Swarm', 'Pirate Interceptors', 4, 6, 60],
      ['pirate_scout', 'Bounty: Scout Pack', 'Pirate Scouts', 3, 5, 95],
      ['pirate_hunter', 'Bounty: Hunter Wing', 'Pirate Hunters', 2, 3, 190],
      ['pirate_gunship', 'Bounty: Gunship Patrol', 'Pirate Gunships', 1, 2, 320],
      ['pirate_destroyer', 'Kill Order: Destroyer', 'Pirate Destroyers', 1, 1, 850],
    ];
    const [kind, title, plural, minQ, maxQ, payPer] = table[Math.floor(r() * table.length)];
    const qty = ri(minQ, maxQ, r);
    return {
      id, title, giver: VALE,
      blurb: pick(HUNT_BLURBS, r),
      objectives: [{ kind: 'kill', target: kind, qty, label: `Destroy ${qty} ${qty > 1 ? plural : plural.replace(/s$/, '')}` }],
      rewards: { credits: qty * payPer + ri(0, 60, r) },
    };
  }
  if (roll < 0.27) {
    // Raze the bastion
    return {
      id, title: 'Siege Order: Redscar Bastion', giver: VALE,
      blurb: 'Every raider wing in the Scar flies home to the same fortress. Reinforcements, repairs, resupply — all of it stops if the Bastion burns.',
      objectives: [{ kind: 'kill', target: 'pirate_bastion', qty: 1, label: 'Destroy the Redscar Bastion' }],
      rewards: { credits: 2000, items: { research_data: 6 } },
    };
  }
  if (roll < 0.42) {
    // Mining contract
    const ti = r() < 0.4;
    const item = ti ? 'titanium' : 'iron';
    const qty = ti ? ri(6, 12, r) : ri(10, 22, r);
    const pay = Math.round(qty * (ti ? 24 : 8) * 1.7) + 90;
    return {
      id, title: `Ore Contract: ${ti ? 'Titanium' : 'Iron'}`, giver: ROOK,
      blurb: pick(MINE_BLURBS, r),
      objectives: [{ kind: 'collect', target: item, qty, label: `Deliver ${qty} ${ti ? 'Titanium' : 'Iron Ore'}` }],
      rewards: { credits: pay },
    };
  }
  if (roll < 0.54) {
    // Salvage
    const qty = ri(3, 6, r);
    return {
      id, title: 'Salvage Sweep', giver: VALE,
      blurb: pick(SALVAGE_BLURBS, r),
      objectives: [{ kind: 'collect', target: 'salvage_components', qty, label: `Deliver ${qty} Salvage Components` }],
      rewards: { credits: qty * 55 + 80 },
    };
  }
  if (roll < 0.66) {
    // Cold rescue — a life-pod is drifting out there with hours of air left
    const blurbs = [
      'A mining tug broke up two shifts ago. Traffic control swears they heard a pod transponder. Nobody else is going.',
      'Escape pod on a decaying vector, one heartbeat inside. The insurance company stopped listening; the family didn\'t.',
      'Automated SOS, short-range, faint. Whoever is in that pod bet everything on a stranger with a scanner.',
    ];
    return {
      id, title: 'Cold Rescue', giver: VALE,
      blurb: pick(blurbs, r),
      spawns: 'pod',
      objectives: [{ kind: 'rescue', target: id, qty: 1, label: 'Locate the escape pod and take the survivor aboard [E]' }],
      rewards: { credits: ri(320, 460, r), items: { research_data: 2 } },
    };
  }
  if (roll < 0.76) {
    // Anomaly research
    const blurbs = [
      'The Annex long-eyes flagged a gravitational shimmer that shouldn\'t exist. Fly a full-spectrum scan before it evaporates.',
      'Something is bending starlight out there in a way the charts refuse to acknowledge. Voss wants numbers, not rumors.',
    ];
    return {
      id, title: 'Anomalous Reading', giver: VOSS,
      blurb: pick(blurbs, r),
      spawns: 'anomaly',
      objectives: [{ kind: 'scan', target: `anom:${id}`, qty: 1, label: 'Scan the anomaly [hold E]' }],
      rewards: { credits: ri(220, 320, r), items: { research_data: ri(6, 10, r) } },
    };
  }
  if (roll < 0.86) {
    // Convoy escort — see a hauler home alive
    const blurbs = [
      'A grain hauler with a nervous captain wants guns on the wing for the full run. Pirates know the schedule.',
      'High-value manifest, low-value armor. The shipping line pays for arrivals, not attempts.',
    ];
    return {
      id, title: 'Convoy Escort', giver: VALE,
      blurb: pick(blurbs, r),
      spawns: 'convoy',
      objectives: [{ kind: 'escort', target: id, qty: 1, label: 'See the convoy safely to its destination' }],
      rewards: { credits: ri(500, 720, r) },
    };
  }
  if (roll < 0.95 && surveyTargets.length > 0) {
    // Survey — targets drawn from the system where the offer is posted
    const [tid, tname] = pick(surveyTargets, r);
    return {
      id, title: 'Deep Range Survey', giver: VOSS,
      blurb: pick(SURVEY_BLURBS, r),
      objectives: [{ kind: 'goto', target: tid, qty: 1, label: `Fly a survey pass over ${tname}` }],
      rewards: { credits: ri(200, 340, r), items: { research_data: ri(3, 6, r) } },
    };
  }
  // Rare: warlord bounty
  return {
    id, title: 'Kill Order: Redscar Warlord', giver: VALE,
    blurb: 'The Red Scar crews answer to one hull — an over-gunned cutter flying a warlord\'s colors. Sanctioned kill order. Bring proof or don\'t come back.',
    objectives: [{ kind: 'kill', target: 'pirate_leader', qty: 1, label: 'Destroy the Redscar Warlord' }],
    rewards: { credits: 1500, items: { research_data: 5 } },
  };
}
