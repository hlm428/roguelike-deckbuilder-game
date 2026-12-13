import {
  MAX_HAND_SIZE,
  PLAYER_BASE_DRAW,
  PLAYER_BASE_ENERGY,
} from './config.js';
import {
  getCardDef,
  getEffectiveCardValues,
} from './cards.js';
import {
  advanceEnemyIntent,
  buildEncounter,
  computeIntentForEnemy,
  createEnemyInstance,
  ENEMY_DEFS,
  resolveIntentDisplay,
} from './enemies.js';
import {
  getRelicCombatStartBlock,
  getRelicTurn1ExtraDraw,
  onCardPlayedRelics,
} from './relics.js';

const MAX_ENEMIES_ON_BOARD = 4;

export function createCombatState(run, node, rng, customEnemies = null) {
  const enemies = customEnemies || buildEncounter(node.type, node.layer, rng);
  const startBlock = getRelicCombatStartBlock(run);
  const drawPile = rng.shuffle(run.deck.map((c) => ({ ...c })));

  const combat = {
    nodeId: node.id,
    nodeType: node.type,
    layer: node.layer,
    turn: 1,
    energy: PLAYER_BASE_ENERGY,
    maxEnergy: PLAYER_BASE_ENERGY,
    chainType: null,
    chainLevel: 0,
    capacitorCount: 0,
    selectedCardUid: null,
    status: 'active', // 'active' | 'victory' | 'defeat'
    phase2Announced: false,
    player: {
      hp: run.hp,
      maxHp: run.maxHp,
      block: startBlock,
      weak: 0,
      reflect: 0,
    },
    enemies,
    drawPile,
    hand: [],
    discardPile: [],
    log: [],
  };

  const initialDraw = PLAYER_BASE_DRAW + getRelicTurn1ExtraDraw(run);
  drawCards(combat, initialDraw, rng);

  if (startBlock > 0) {
    combat.log.push(`Copper Antenna: +${startBlock} BLK`);
  }
  return combat;
}

export function drawCards(combat, count, rng) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= MAX_HAND_SIZE) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = rng.shuffle(combat.discardPile);
      combat.discardPile = [];
    }
    const card = combat.drawPile.pop();
    if (card) {
      combat.hand.push(card);
      drawn++;
    }
  }
  return drawn;
}

export function getLivingEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

export function canPlayCard(combat, card) {
  if (!combat || combat.status !== 'active' || !card) return false;
  const def = getCardDef(card);
  return combat.energy >= def.cost;
}

function applyDamageToEnemy(combat, enemy, rawDmg, events) {
  if (enemy.hp <= 0 || rawDmg <= 0) return;
  let remaining = rawDmg;
  let blocked = 0;
  if (enemy.block > 0) {
    blocked = Math.min(enemy.block, remaining);
    enemy.block -= blocked;
    remaining -= blocked;
  }
  if (remaining > 0) {
    enemy.hp = Math.max(0, enemy.hp - remaining);
  }
  events.push({
    type: 'enemy_hit',
    enemyUid: enemy.uid,
    damage: remaining,
    blocked,
    killed: enemy.hp <= 0,
  });

  // Check Choir Engine Boss Phase 2 transition at <= 40 HP
  const def = ENEMY_DEFS[enemy.defId];
  if (
    enemy.hp > 0 &&
    def.phase2Threshold &&
    enemy.phase === 1 &&
    enemy.hp <= def.phase2Threshold
  ) {
    triggerBossPhase2(combat, enemy, events);
  }
}

function triggerBossPhase2(combat, boss, events) {
  boss.phase = 2;
  boss.patternIndex = 0;
  boss.intent = computeIntentForEnemy(boss);
  combat.phase2Announced = true;

  // Immediately summon 2 Signal Mites (up to board cap)
  let spawned = 0;
  for (let i = 0; i < 2; i++) {
    if (getLivingEnemies(combat).length < MAX_ENEMIES_ON_BOARD) {
      const mite = createEnemyInstance('mite', 0);
      combat.enemies.push(mite);
      spawned++;
    }
  }

  const msg = `CHOIR OVERDRIVE: PHASE 2 (+${spawned} MITES)`;
  combat.log.push(msg);
  events.push({
    type: 'boss_phase2',
    enemyUid: boss.uid,
    spawned,
    text: msg,
  });
}

export function playCard(run, combat, cardUid, targetEnemyUid, rng) {
  const events = [];
  if (combat.status !== 'active') return { ok: false, reason: 'Combat finished', events };

  const handIndex = combat.hand.findIndex((c) => c.uid === cardUid);
  if (handIndex === -1) return { ok: false, reason: 'Card not in hand', events };

  const card = combat.hand[handIndex];
  const def = getCardDef(card);

  if (combat.energy < def.cost) {
    return { ok: false, reason: 'Not enough energy', events };
  }

  let targetEnemy = null;
  if (def.target === 'enemy') {
    targetEnemy = combat.enemies.find((e) => e.uid === targetEnemyUid && e.hp > 0);
    if (!targetEnemy) {
      return { ok: false, reason: 'Select a living target', events };
    }
  }

  // Compute exact values using next chain level before mutating chain state
  const eff = getEffectiveCardValues(card, combat);

  // Spend energy & update chain
  combat.energy -= def.cost;
  combat.chainType = def.archetype;
  combat.chainLevel = eff.nextChain;
  combat.selectedCardUid = null;

  // Move card out of hand into discard
  combat.hand.splice(handIndex, 1);
  combat.discardPile.push(card);

  if (run.stats) run.stats.cardsPlayed += 1;

  events.push({
    type: 'card_played',
    cardUid: card.uid,
    defId: def.id,
    archetype: def.archetype,
    chainLevel: combat.chainLevel,
  });

  // Apply Block
  if (eff.block > 0) {
    combat.player.block += eff.block;
    events.push({
      type: 'player_block',
      amount: eff.block,
    });
  }

  // Apply Reflect (Feedback)
  if (eff.reflect > 0) {
    combat.player.reflect += eff.reflect;
    events.push({
      type: 'player_reflect',
      amount: eff.reflect,
    });
  }

  // Apply Energy gain (Siphon)
  if (eff.energy > 0) {
    combat.energy += eff.energy;
    events.push({
      type: 'player_energy',
      amount: eff.energy,
    });
  }

  // Apply Damage & Base Weak
  if (def.target === 'enemy' && targetEnemy) {
    if (eff.dmg > 0) {
      applyDamageToEnemy(combat, targetEnemy, eff.dmg, events);
    }
    if (eff.weak > 0 && targetEnemy.hp > 0) {
      targetEnemy.weak += eff.weak;
      events.push({
        type: 'enemy_weak',
        enemyUid: targetEnemy.uid,
        amount: eff.weak,
      });
    }
  } else if (def.target === 'all') {
    const targets = getLivingEnemies(combat).slice();
    for (const enemy of targets) {
      if (eff.dmg > 0) {
        applyDamageToEnemy(combat, enemy, eff.dmg, events);
      }
      if (eff.weak > 0 && enemy.hp > 0) {
        enemy.weak += eff.weak;
        events.push({
          type: 'enemy_weak',
          enemyUid: enemy.uid,
          amount: eff.weak,
        });
      }
    }
  } else if (eff.staticWeak > 0) {
    // Untargeted Static card hitting Chain 3 applies 1 Weak to first living enemy
    const firstAlive = getLivingEnemies(combat)[0];
    if (firstAlive) {
      firstAlive.weak += eff.staticWeak;
      events.push({
        type: 'enemy_weak',
        enemyUid: firstAlive.uid,
        amount: eff.staticWeak,
      });
    }
  }

  // Apply card draw + Static chain 2 draw
  if (eff.draw > 0) {
    const actualDrawn = drawCards(combat, eff.draw, rng);
    if (actualDrawn > 0) {
      events.push({
        type: 'draw',
        amount: actualDrawn,
        fromStaticChain: eff.staticDraw > 0,
      });
    }
  }

  // Relics hook (Glass Capacitor)
  const relicEvents = onCardPlayedRelics(run, combat);
  for (const re of relicEvents) {
    combat.log.push(re.text);
    events.push(re);
  }

  combat.log.push(
    `${def.name}${card.upgraded ? '+' : ''} (CH${combat.chainLevel})`
  );

  // Sync HP & check victory
  run.hp = combat.player.hp;
  if (getLivingEnemies(combat).length === 0) {
    combat.status = 'victory';
    events.push({ type: 'combat_victory' });
  }

  return { ok: true, events };
}

export function endPlayerTurn(run, combat, rng) {
  const events = [];
  if (combat.status !== 'active') return { ok: false, events };

  combat.selectedCardUid = null;

  // Discard remaining hand
  while (combat.hand.length > 0) {
    combat.discardPile.push(combat.hand.pop());
  }

  // Snapshot living enemies so newly summoned mites don't act on the same turn they spawn
  const actingEnemies = getLivingEnemies(combat).slice();

  for (const enemy of actingEnemies) {
    if (enemy.hp <= 0 || combat.status !== 'active') continue;

    // Clear enemy's old block at start of its turn
    enemy.block = 0;

    // Resolve exact displayed intent
    const resolved = resolveIntentDisplay(enemy);

    if (resolved.type === 'atk' || resolved.type === 'charge') {
      for (let h = 0; h < resolved.hits; h++) {
        if (combat.player.hp <= 0) break;
        let dmg = resolved.value;
        let blocked = 0;
        if (combat.player.block > 0) {
          blocked = Math.min(combat.player.block, dmg);
          combat.player.block -= blocked;
          dmg -= blocked;
        }
        if (dmg > 0) {
          combat.player.hp = Math.max(0, combat.player.hp - dmg);
        }
        events.push({
          type: 'player_hit',
          enemyUid: enemy.uid,
          damage: dmg,
          blocked,
          isCharge: resolved.type === 'charge',
        });

        // Apply Reflect (Feedback) damage back to attacker
        if (combat.player.reflect > 0 && enemy.hp > 0) {
          applyDamageToEnemy(combat, enemy, combat.player.reflect, events);
        }
      }
      combat.log.push(`${enemy.name} -> ${resolved.text}`);
    } else if (resolved.type === 'def') {
      enemy.block += resolved.value;
      events.push({
        type: 'enemy_block',
        enemyUid: enemy.uid,
        amount: resolved.value,
      });
      combat.log.push(`${enemy.name} -> DEF ${resolved.value}`);
    } else if (resolved.type === 'weak') {
      combat.player.weak += resolved.value;
      events.push({
        type: 'player_weak',
        enemyUid: enemy.uid,
        amount: resolved.value,
      });
      combat.log.push(`${enemy.name} -> WEAK ${resolved.value}`);
    } else if (resolved.type === 'summon') {
      let spawned = 0;
      for (let s = 0; s < resolved.value; s++) {
        if (getLivingEnemies(combat).length < MAX_ENEMIES_ON_BOARD) {
          const summoned = createEnemyInstance(resolved.summonId || 'mite', 0);
          combat.enemies.push(summoned);
          spawned++;
        }
      }
      events.push({
        type: 'enemy_summon',
        enemyUid: enemy.uid,
        spawned,
      });
      combat.log.push(`${enemy.name} -> SUMMON ${spawned}`);
    }

    if (enemy.weak > 0) {
      enemy.weak -= 1;
    }

    if (enemy.hp > 0) {
      advanceEnemyIntent(enemy);
    }

    if (combat.player.hp <= 0) {
      combat.status = 'defeat';
      run.hp = 0;
      events.push({ type: 'combat_defeat' });
      return { ok: true, events };
    }
  }

  run.hp = combat.player.hp;

  // Check if reflect killed all enemies
  if (getLivingEnemies(combat).length === 0) {
    combat.status = 'victory';
    events.push({ type: 'combat_victory' });
    return { ok: true, events };
  }

  // Start next player turn
  combat.turn += 1;
  if (run.stats) run.stats.turns += 1;
  if (combat.player.weak > 0) combat.player.weak -= 1;
  combat.player.block = 0;
  combat.player.reflect = 0;
  combat.energy = combat.maxEnergy;
  combat.chainType = null;
  combat.chainLevel = 0;

  drawCards(combat, PLAYER_BASE_DRAW, rng);
  events.push({ type: 'turn_start', turn: combat.turn });

  return { ok: true, events };
}
