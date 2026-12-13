export const GAME_TITLE = 'THE LAST SIGNAL';

export const PLAYER_MAX_HP = 60;
export const PLAYER_BASE_ENERGY = 3;
export const PLAYER_BASE_DRAW = 5;
export const PLAYER_START_SHARDS = 45;
export const MAX_HAND_SIZE = 9;
export const MAX_CHAIN_LEVEL = 3;
export const WEAK_MULTIPLIER = 0.75;
export const UPGRADE_BONUS = 3;

export const MAP_LAYERS = 8;

export const SHOP_PRICES = {
  card: 35,
  heal: 25,
  healAmount: 20,
  deleteCard: 30,
};

export const REST_HEAL_AMOUNT = 20;

export const REWARD_SHARDS = {
  combat: [18, 24],
  elite: [34, 42],
  boss: [80, 80],
};

export const ARCHETYPES = {
  amp: {
    id: 'amp',
    name: 'AMPLITUDE',
    short: 'AMP',
    color: '#2ee6ff',
    glow: 'rgba(46, 230, 255, 0.35)',
    desc: 'Burst damage & resonance scaling',
  },
  ins: {
    id: 'ins',
    name: 'INSULATION',
    short: 'INS',
    color: '#ffb43b',
    glow: 'rgba(255, 180, 59, 0.35)',
    desc: 'Shielding, reflection & stability',
  },
  sta: {
    id: 'sta',
    name: 'STATIC',
    short: 'STA',
    color: '#ff5a5f',
    glow: 'rgba(255, 90, 95, 0.35)',
    desc: 'Jamming, weak, draw & surge energy',
  },
};

export const NODE_META = {
  combat: {
    id: 'combat',
    label: 'HOSTILE',
    short: 'CMB',
    color: '#2ee6ff',
    desc: 'Intercept hostile signal relay',
  },
  elite: {
    id: 'elite',
    label: 'ELITE',
    short: 'ELT',
    color: '#ffb43b',
    desc: 'Heavy relay + Relic drop',
  },
  shop: {
    id: 'shop',
    label: 'DEPOT',
    short: 'SHP',
    color: '#3ef2a8',
    desc: 'Buy cards, heal, or purge deck',
  },
  rest: {
    id: 'rest',
    label: 'RECHARGE',
    short: 'RST',
    color: '#7ef9ff',
    desc: 'Restore +20 HP or Upgrade +3',
  },
  boss: {
    id: 'boss',
    label: 'CHOIR BOSS',
    short: 'BOS',
    color: '#ff5a5f',
    desc: 'Final Signal Lock encounter',
  },
};
