import { PLAYER_MAX_HP, PLAYER_BASE_ENERGY } from './config.js';
import { createRng } from './random.js';
import { createCardInstance } from './cards.js';
import { createEnemyInstance } from './enemies.js';
import { generateMap } from './map.js';

const SHOT_SEED = 20261208;

export function getShotParam() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const clean = shot.trim().toLowerCase();
  return ['cover', 'map', 'reward', 'phone'].includes(clean) ? clean : null;
}

/**
 * Finds a real connected path through layers 0..targetLayer on the generated map
 * so the mini-map and full map show an authentic branching progression.
 */
function buildWalkedPath(map, targetLayer) {
  const path = [];
  let cur = map.layers[0][1] || map.layers[0][0];
  path.push(cur.id);
  for (let l = 0; l < targetLayer; l++) {
    const nextChoices = cur.next.map((id) => map.nodeMap[id]).filter(Boolean);
    // Prefer combat node on final targetLayer if building cover combat
    let chosen = nextChoices.find((n) => l === targetLayer - 1 && n.type === 'combat')
      || nextChoices[Math.floor(nextChoices.length / 2)]
      || nextChoices[0];
    if (!chosen) break;
    path.push(chosen.id);
    cur = chosen;
  }
  return path;
}

/**
 * Deterministic, playable COVER / PHONE combat state:
 * - 3 distinct enemies: Null Sentinel (ATK 12), Signal Mite (ATK 6), Static Warden (DEF 8)
 * - 5 distinct cards in hand across all 3 archetypes
 * - Energy 2/3 HUGE + Chain AMP 2/3 (2 pips lit) + Glass Capacitor 2/3
 * - Exact deck math: 6 Draw + 5 Hand + 2 Discard = 13 cards total
 */
export function buildCoverShotState(isPhone = false) {
  const rng = createRng(SHOT_SEED);
  const map = generateMap(rng);
  const walked = buildWalkedPath(map, 4);
  const currentNodeId = walked[walked.length - 1];
  const visitedNodeIds = walked.slice(0, -1);

  const hand = [
    createCardInstance('amp_overdrive', false),
    createCardInstance('amp_spike', false),
    createCardInstance('ins_bastion', false),
    createCardInstance('ins_buffer', false),
    createCardInstance('sta_siphon', false),
  ];
  const discardPile = [
    createCardInstance('amp_pulse', true),
    createCardInstance('amp_spike', false),
  ];
  const drawPile = [
    createCardInstance('amp_pulse', false),
    createCardInstance('amp_pulse', false),
    createCardInstance('ins_shield', false),
    createCardInstance('ins_shield', false),
    createCardInstance('ins_shield', false),
    createCardInstance('sta_jam', false),
  ];

  const deck = [...drawPile, ...hand, ...discardPile];

  const sentinel = createEnemyInstance('sentinel', 1); // ATK 12
  sentinel.hp = 34;

  const mite = createEnemyInstance('mite', 0); // ATK 6
  mite.hp = 18;

  const warden = createEnemyInstance('warden', 0); // DEF 8
  warden.hp = 36;

  const combat = {
    nodeId: currentNodeId,
    nodeType: 'combat',
    layer: 4,
    turn: 3,
    energy: 2,
    maxEnergy: PLAYER_BASE_ENERGY,
    chainType: 'amp',
    chainLevel: 2,
    capacitorCount: 2,
    selectedCardUid: null,
    status: 'active',
    phase2Announced: false,
    player: {
      hp: 48,
      maxHp: PLAYER_MAX_HP,
      block: 10,
      weak: 0,
      reflect: 0,
    },
    enemies: [sentinel, mite, warden],
    drawPile,
    hand,
    discardPile,
    log: [
      'Copper Antenna: +4 BLK',
      'Pulse+ (CH1)',
      'Spike (CH2)',
    ],
  };

  return {
    seed: SHOT_SEED,
    shotMode: isPhone ? 'phone' : 'cover',
    screen: 'combat',
    hp: 48,
    maxHp: PLAYER_MAX_HP,
    shards: 68,
    relics: ['copper_antenna', 'glass_capacitor'],
    deck,
    map,
    visitedNodeIds,
    currentNodeId,
    combat,
    reward: null,
    shop: null,
    rest: null,
    stats: {
      turns: 9,
      cardsPlayed: 24,
      combatsWon: 3,
    },
  };
}

/**
 * Deterministic ?shot=map state: Full 8-layer branching map mid-run.
 */
export function buildMapShotState() {
  const base = buildCoverShotState(false);
  base.shotMode = 'map';
  base.screen = 'map';
  base.hp = 52;
  base.shards = 84;
  base.visitedNodeIds = [...base.visitedNodeIds, base.currentNodeId];
  base.combat = null;
  base.stats.combatsWon = 4;
  return base;
}

/**
 * Deterministic ?shot=reward state: Elite victory reward screen with Relic + 3 distinct cards + Skip.
 */
export function buildRewardShotState() {
  const base = buildCoverShotState(false);
  base.shotMode = 'reward';
  base.screen = 'reward';
  base.hp = 46;
  base.shards = 92;
  base.visitedNodeIds = [...base.visitedNodeIds, base.currentNodeId];
  base.combat = null;
  base.reward = {
    nodeType: 'elite',
    shardsEarned: 38,
    relicEarned: 'signal_compass',
    cards: [
      createCardInstance('amp_harmonic', false),
      createCardInstance('ins_feedback', false),
      createCardInstance('sta_scramble', false),
    ],
    picked: false,
  };
  return base;
}

export function buildShotState(shotName) {
  if (shotName === 'cover') return buildCoverShotState(false);
  if (shotName === 'phone') return buildCoverShotState(true);
  if (shotName === 'map') return buildMapShotState();
  if (shotName === 'reward') return buildRewardShotState();
  return null;
}
