/**
 * 3 Relics:
 * - Copper Antenna: +4 Block at combat start
 * - Glass Capacitor: Every 3rd card played grants +1 Energy
 * - Signal Compass: Draw +1 card on Turn 1
 */
export const RELIC_DEFS = {
  copper_antenna: {
    id: 'copper_antenna',
    name: 'Copper Antenna',
    short: 'ANTENNA',
    accent: '#ffb43b',
    desc: '+4 BLK at combat start',
  },
  glass_capacitor: {
    id: 'glass_capacitor',
    name: 'Glass Capacitor',
    short: 'CAPACITOR',
    accent: '#2ee6ff',
    desc: 'Every 3rd card: +1 Energy',
  },
  signal_compass: {
    id: 'signal_compass',
    name: 'Signal Compass',
    short: 'COMPASS',
    accent: '#3ef2a8',
    desc: 'Draw +1 card on Turn 1',
  },
};

export const ALL_RELIC_IDS = Object.keys(RELIC_DEFS);

export function hasRelic(run, relicId) {
  return Boolean(run && Array.isArray(run.relics) && run.relics.includes(relicId));
}

export function getNextUnownedRelic(run) {
  for (const id of ALL_RELIC_IDS) {
    if (!hasRelic(run, id)) return id;
  }
  return null;
}

export function getRelicCombatStartBlock(run) {
  return hasRelic(run, 'copper_antenna') ? 4 : 0;
}

export function getRelicTurn1ExtraDraw(run) {
  return hasRelic(run, 'signal_compass') ? 1 : 0;
}

export function onCardPlayedRelics(run, combat) {
  const events = [];
  if (hasRelic(run, 'glass_capacitor')) {
    combat.capacitorCount = (combat.capacitorCount + 1) % 3;
    if (combat.capacitorCount === 0) {
      combat.energy += 1;
      events.push({
        type: 'relic',
        relicId: 'glass_capacitor',
        text: 'CAPACITOR +1 EN',
      });
    }
  }
  return events;
}
