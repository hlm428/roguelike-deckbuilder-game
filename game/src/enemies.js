import { WEAK_MULTIPLIER } from './config.js';

/**
 * 5 Enemies:
 * - Signal Mite (22 HP): ATK 6
 * - Static Warden (36 HP): ATK 11 / DEF 8
 * - Arc Weaver (32 HP): ATK 5x2 / CHARGE 16
 * - Null Sentinel (48 HP): WEAK 2 / ATK 12
 * - Choir Engine Boss (80 HP): ATK 13 / SUMMON 1 / CHARGE 20;
 *   Phase 2 at <= 40 HP summons 2 Signal Mites and shifts to heavier moves.
 */
export const ENEMY_DEFS = {
  mite: {
    id: 'mite',
    name: 'Signal Mite',
    maxHp: 22,
    role: 'hostile',
    pattern: [
      { type: 'atk', word: 'ATK', value: 6, hits: 1 },
    ],
  },
  warden: {
    id: 'warden',
    name: 'Static Warden',
    maxHp: 36,
    role: 'hostile',
    pattern: [
      { type: 'def', word: 'DEF', value: 8 },
      { type: 'atk', word: 'ATK', value: 11, hits: 1 },
    ],
  },
  weaver: {
    id: 'weaver',
    name: 'Arc Weaver',
    maxHp: 32,
    role: 'hostile',
    pattern: [
      { type: 'atk', word: 'ATK', value: 5, hits: 2 },
      { type: 'charge', word: 'CHG', value: 16, hits: 1 },
    ],
  },
  sentinel: {
    id: 'sentinel',
    name: 'Null Sentinel',
    maxHp: 48,
    role: 'elite',
    pattern: [
      { type: 'weak', word: 'WEAK', value: 2 },
      { type: 'atk', word: 'ATK', value: 12, hits: 1 },
    ],
  },
  choir: {
    id: 'choir',
    name: 'Choir Engine',
    maxHp: 80,
    role: 'boss',
    phase2Threshold: 40,
    pattern: [
      { type: 'atk', word: 'ATK', value: 13, hits: 1 },
      { type: 'summon', word: 'SUMMON', value: 1, summonId: 'mite' },
      { type: 'charge', word: 'CHG', value: 20, hits: 1 },
    ],
    phase2Pattern: [
      { type: 'atk', word: 'ATK', value: 16, hits: 1 },
      { type: 'charge', word: 'CHG', value: 24, hits: 1 },
      { type: 'summon', word: 'SUMMON', value: 2, summonId: 'mite' },
    ],
  },
};

let enemyUidCounter = 1;

export function createEnemyInstance(defId, patternOffset = 0) {
  const def = ENEMY_DEFS[defId];
  if (!def) throw new Error(`Unknown enemy id: ${defId}`);
  const enemy = {
    uid: `e${enemyUidCounter++}`,
    defId,
    name: def.name,
    role: def.role,
    maxHp: def.maxHp,
    hp: def.maxHp,
    block: 0,
    weak: 0,
    phase: 1,
    patternIndex: patternOffset % def.pattern.length,
    intent: null,
  };
  enemy.intent = computeIntentForEnemy(enemy);
  return enemy;
}

export function computeIntentForEnemy(enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  const pat = enemy.phase === 2 && def.phase2Pattern ? def.phase2Pattern : def.pattern;
  const move = pat[enemy.patternIndex % pat.length];
  return {
    type: move.type,
    word: move.word,
    baseValue: move.value,
    hits: move.hits || 1,
    summonId: move.summonId || null,
  };
}

/**
 * Exact intent display & execution math. Guarantees intent shown === intent executed.
 */
export function resolveIntentDisplay(enemy) {
  const intent = enemy.intent;
  if (!intent) return { type: 'atk', word: 'ATK', value: 0, hits: 1, text: 'ATK 0' };

  let value = intent.baseValue;
  if ((intent.type === 'atk' || intent.type === 'charge') && enemy.weak > 0) {
    value = Math.floor(value * WEAK_MULTIPLIER);
  }

  const numText = intent.hits > 1 ? `${value}x${intent.hits}` : `${value}`;
  return {
    type: intent.type,
    word: intent.word,
    value,
    hits: intent.hits || 1,
    summonId: intent.summonId || null,
    text: `${intent.word} ${numText}`,
    numText,
  };
}

export function advanceEnemyIntent(enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  const pat = enemy.phase === 2 && def.phase2Pattern ? def.phase2Pattern : def.pattern;
  enemy.patternIndex = (enemy.patternIndex + 1) % pat.length;
  enemy.intent = computeIntentForEnemy(enemy);
}

/**
 * Encounter builder scaled by layer (0..7) and node type.
 */
export function buildEncounter(nodeType, layer, rng) {
  if (nodeType === 'boss') {
    return [createEnemyInstance('choir', 0)];
  }
  if (nodeType === 'elite') {
    if (layer <= 3) {
      return [
        createEnemyInstance('sentinel', 0),
        createEnemyInstance('mite', 0),
      ];
    }
    return [
      createEnemyInstance('sentinel', 1),
      createEnemyInstance('weaver', 0),
    ];
  }

  // Standard combat encounters scaled across layers 0..5
  if (layer === 0) {
    return rng.next() < 0.5
      ? [createEnemyInstance('mite', 0), createEnemyInstance('mite', 0)]
      : [createEnemyInstance('warden', 0)];
  }
  if (layer <= 2) {
    const pools = [
      [createEnemyInstance('warden', 1), createEnemyInstance('mite', 0)],
      [createEnemyInstance('weaver', 0), createEnemyInstance('mite', 0)],
      [createEnemyInstance('mite', 0), createEnemyInstance('mite', 0), createEnemyInstance('warden', 0)],
    ];
    return rng.pick(pools);
  }
  // Layers 3..5 mid-late combat
  const latePools = [
    [createEnemyInstance('weaver', 0), createEnemyInstance('warden', 0)],
    [createEnemyInstance('sentinel', 1), createEnemyInstance('mite', 0), createEnemyInstance('warden', 0)],
    [createEnemyInstance('weaver', 1), createEnemyInstance('mite', 0), createEnemyInstance('mite', 0)],
  ];
  return rng.pick(latePools);
}
