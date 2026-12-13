import { MAX_CHAIN_LEVEL, UPGRADE_BONUS, WEAK_MULTIPLIER } from './config.js';

/**
 * 15 Cards total: 5 Amplitude, 5 Insulation, 5 Static.
 * Costs 0-2, big readable primary numbers, uniform +3 upgrade rule.
 */
export const CARD_DEFS = {
  // === AMPLITUDE (5) ===
  amp_pulse: {
    id: 'amp_pulse',
    name: 'Pulse',
    archetype: 'amp',
    cost: 1,
    target: 'enemy',
    starter: true,
    dmg: 6,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg} DMG`,
  },
  amp_spike: {
    id: 'amp_spike',
    name: 'Spike',
    archetype: 'amp',
    cost: 0,
    target: 'enemy',
    starter: false,
    dmg: 4,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg} DMG`,
  },
  amp_overdrive: {
    id: 'amp_overdrive',
    name: 'Overdrive',
    archetype: 'amp',
    cost: 2,
    target: 'enemy',
    starter: false,
    dmg: 14,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg} DMG`,
  },
  amp_sweep: {
    id: 'amp_sweep',
    name: 'Sweep',
    archetype: 'amp',
    cost: 1,
    target: 'all',
    starter: false,
    dmg: 5,
    upgradeStat: 'dmg',
    primaryLabel: 'ALL',
    summary: (v) => `Deal ${v.dmg} to ALL`,
  },
  amp_harmonic: {
    id: 'amp_harmonic',
    name: 'Harmonic',
    archetype: 'amp',
    cost: 1,
    target: 'enemy',
    starter: false,
    dmg: 8,
    chain2BonusDmg: 3,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg} (+3 if Ch2+)`,
  },

  // === INSULATION (5) ===
  ins_shield: {
    id: 'ins_shield',
    name: 'Shielding',
    archetype: 'ins',
    cost: 1,
    target: 'self',
    starter: true,
    block: 6,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Gain ${v.block} BLK`,
  },
  ins_ground: {
    id: 'ins_ground',
    name: 'Ground',
    archetype: 'ins',
    cost: 0,
    target: 'self',
    starter: false,
    block: 4,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Gain ${v.block} BLK`,
  },
  ins_bastion: {
    id: 'ins_bastion',
    name: 'Bastion',
    archetype: 'ins',
    cost: 2,
    target: 'self',
    starter: false,
    block: 15,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Gain ${v.block} BLK`,
  },
  ins_feedback: {
    id: 'ins_feedback',
    name: 'Feedback',
    archetype: 'ins',
    cost: 1,
    target: 'self',
    starter: false,
    block: 7,
    reflect: 4,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Gain ${v.block} BLK, 4 Thorns`,
  },
  ins_buffer: {
    id: 'ins_buffer',
    name: 'Buffer',
    archetype: 'ins',
    cost: 1,
    target: 'self',
    starter: false,
    block: 8,
    draw: 1,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Gain ${v.block} BLK, Draw 1`,
  },

  // === STATIC (5) ===
  sta_jam: {
    id: 'sta_jam',
    name: 'Jam',
    archetype: 'sta',
    cost: 1,
    target: 'enemy',
    starter: true,
    dmg: 4,
    weak: 1,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg}, 1 Weak`,
  },
  sta_glitch: {
    id: 'sta_glitch',
    name: 'Glitch',
    archetype: 'sta',
    cost: 0,
    target: 'enemy',
    starter: false,
    dmg: 3,
    weak: 1,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg}, 1 Weak`,
  },
  sta_siphon: {
    id: 'sta_siphon',
    name: 'Siphon',
    archetype: 'sta',
    cost: 1,
    target: 'enemy',
    starter: false,
    dmg: 6,
    energy: 1,
    upgradeStat: 'dmg',
    primaryLabel: 'DMG',
    summary: (v) => `Deal ${v.dmg}, +1 EN`,
  },
  sta_scramble: {
    id: 'sta_scramble',
    name: 'Scramble',
    archetype: 'sta',
    cost: 1,
    target: 'all',
    starter: false,
    dmg: 4,
    weak: 1,
    upgradeStat: 'dmg',
    primaryLabel: 'ALL',
    summary: (v) => `ALL ${v.dmg} DMG + Weak`,
  },
  sta_ping: {
    id: 'sta_ping',
    name: 'Ping',
    archetype: 'sta',
    cost: 1,
    target: 'self',
    starter: false,
    block: 4,
    draw: 2,
    upgradeStat: 'block',
    primaryLabel: 'BLK',
    summary: (v) => `Draw 2, Gain ${v.block} BLK`,
  },
};

export const ALL_CARD_IDS = Object.keys(CARD_DEFS);
export const REWARD_POOL_IDS = ALL_CARD_IDS.filter((id) => !CARD_DEFS[id].starter);

let nextUid = 1;

export function createCardInstance(defId, upgraded = false) {
  const def = CARD_DEFS[defId];
  if (!def) throw new Error(`Unknown card id: ${defId}`);
  return {
    uid: `c${nextUid++}`,
    defId,
    upgraded: Boolean(upgraded),
  };
}

export function createStarterDeck() {
  return [
    createCardInstance('amp_pulse'),
    createCardInstance('amp_pulse'),
    createCardInstance('amp_pulse'),
    createCardInstance('amp_pulse'),
    createCardInstance('ins_shield'),
    createCardInstance('ins_shield'),
    createCardInstance('ins_shield'),
    createCardInstance('ins_shield'),
    createCardInstance('sta_jam'),
    createCardInstance('sta_jam'),
  ];
}

export function getCardDef(card) {
  return CARD_DEFS[card.defId];
}

export function getCardBaseValues(card) {
  const def = getCardDef(card);
  const bonus = card.upgraded ? UPGRADE_BONUS : 0;
  return {
    dmg: def.dmg != null ? def.dmg + (def.upgradeStat === 'dmg' ? bonus : 0) : 0,
    block: def.block != null ? def.block + (def.upgradeStat === 'block' ? bonus : 0) : 0,
    weak: def.weak || 0,
    draw: def.draw || 0,
    energy: def.energy || 0,
    reflect: def.reflect || 0,
    chain2BonusDmg: def.chain2BonusDmg || 0,
  };
}

export function getNextChainLevel(combat, archetype) {
  if (!combat) return 1;
  if (combat.chainType === archetype) {
    return Math.min(MAX_CHAIN_LEVEL, combat.chainLevel + 1);
  }
  return 1;
}

/**
 * Computes exact live stats when this card is played in the current combat state.
 */
export function getEffectiveCardValues(card, combat) {
  const def = getCardDef(card);
  const base = getCardBaseValues(card);
  const nextChain = combat ? getNextChainLevel(combat, def.archetype) : 0;

  let dmg = base.dmg;
  let block = base.block;

  if (combat) {
    if (dmg > 0) {
      dmg += nextChain;
      if (base.chain2BonusDmg > 0 && nextChain >= 2) {
        dmg += base.chain2BonusDmg;
      }
      if (combat.player.weak > 0) {
        dmg = Math.floor(dmg * WEAK_MULTIPLIER);
      }
    }
    if (block > 0) {
      block += nextChain;
    }
  }

  const staticDraw = combat && def.archetype === 'sta' && nextChain === 2 ? 1 : 0;
  const staticWeak = combat && def.archetype === 'sta' && nextChain === 3 ? 1 : 0;

  return {
    dmg,
    block,
    baseDmg: base.dmg,
    baseBlock: base.block,
    weak: base.weak + staticWeak,
    draw: base.draw + staticDraw,
    energy: base.energy,
    reflect: base.reflect,
    nextChain,
    staticDraw,
    staticWeak,
  };
}

export function getCardPrimaryDisplay(card, combat = null) {
  const def = getCardDef(card);
  const vals = combat ? getEffectiveCardValues(card, combat) : getCardBaseValues(card);
  const value = def.upgradeStat === 'dmg' ? vals.dmg : vals.block;
  const baseVal = def.upgradeStat === 'dmg'
    ? (combat ? vals.baseDmg : vals.dmg)
    : (combat ? vals.baseBlock : vals.block);
  return {
    value,
    baseVal,
    label: def.primaryLabel,
    boosted: combat ? value > baseVal : false,
    weakened: combat ? value < baseVal : false,
    summary: def.summary(vals),
    vals,
  };
}

export function upgradeCard(card) {
  if (card.upgraded) return false;
  card.upgraded = true;
  return true;
}

export function rollRewardCards(rng, count = 3) {
  const pool = rng.shuffle(REWARD_POOL_IDS);
  // Ensure archetype diversity when picking 3 cards
  const byArch = {
    amp: pool.filter((id) => CARD_DEFS[id].archetype === 'amp'),
    ins: pool.filter((id) => CARD_DEFS[id].archetype === 'ins'),
    sta: pool.filter((id) => CARD_DEFS[id].archetype === 'sta'),
  };
  const chosen = [];
  const order = rng.shuffle(['amp', 'ins', 'sta']);
  for (const arch of order) {
    if (chosen.length < count && byArch[arch].length > 0) {
      chosen.push(byArch[arch][0]);
    }
  }
  for (const id of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(id)) chosen.push(id);
  }
  return chosen.map((id) => createCardInstance(id));
}
