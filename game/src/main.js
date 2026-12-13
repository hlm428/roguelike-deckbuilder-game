import {
  PLAYER_MAX_HP,
  PLAYER_START_SHARDS,
  REST_HEAL_AMOUNT,
  REWARD_SHARDS,
  SHOP_PRICES,
} from './config.js';
import { createRng } from './random.js';
import {
  createStarterDeck,
  getCardDef,
  rollRewardCards,
  upgradeCard,
} from './cards.js';
import {
  createCombatState,
  endPlayerTurn,
  getLivingEnemies,
  playCard,
} from './combat.js';
import { generateMap, getAvailableNodeIds, getNodeById } from './map.js';
import { getNextUnownedRelic } from './relics.js';
import { initWaveformCanvas } from './render.js';
import { createAudio } from './audio.js';
import { buildShotState, getShotParam } from './shots.js';
import {
  pulseElementClass,
  renderCombatScreen,
  renderEndScreen,
  renderMapScreen,
  renderModal,
  renderRestScreen,
  renderRewardScreen,
  renderShopScreen,
  renderTopBar,
  spawnFloatText,
} from './ui.js';

function createFreshRun(seedInput = null) {
  const seed = seedInput != null ? Number(seedInput) : Math.floor(100000 + Math.random() * 899999);
  const rng = createRng(seed);
  const map = generateMap(rng);
  return {
    seed,
    shotMode: null,
    screen: 'map',
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    shards: PLAYER_START_SHARDS,
    relics: ['copper_antenna'],
    deck: createStarterDeck(),
    map,
    visitedNodeIds: [],
    currentNodeId: null,
    combat: null,
    reward: null,
    shop: null,
    rest: null,
    stats: {
      turns: 1,
      cardsPlayed: 0,
      combatsWon: 0,
    },
  };
}

export function bootGame() {
  const root = document.getElementById('app');
  const canvas = document.getElementById('wave-canvas');
  if (!root) return;

  const wave = initWaveformCanvas(canvas);
  const audio = createAudio();

  const shotParam = getShotParam();
  let run = shotParam ? buildShotState(shotParam) : createFreshRun();
  let rng = createRng((run.seed || 20261208) + 77);

  if (shotParam === 'phone') {
    document.body.classList.add('shot-phone');
  } else if (shotParam) {
    document.body.classList.add(`shot-${shotParam}`);
  }

  const uiState = {
    mapOverlay: false,
    modal: null, // { mode: 'view'|'upgrade'|'delete', title, cards }
    muted: false,
    busy: false,
  };

  function render() {
    if (run.combat) {
      wave.setChain(run.combat.chainType, run.combat.chainLevel);
    } else {
      wave.setChain(null, 0);
    }

    let bodyHtml = '';
    if (uiState.mapOverlay && run.screen === 'combat') {
      bodyHtml = renderMapScreen(run, true);
    } else if (run.screen === 'combat') {
      bodyHtml = renderCombatScreen(run);
    } else if (run.screen === 'map') {
      bodyHtml = renderMapScreen(run, false);
    } else if (run.screen === 'reward') {
      bodyHtml = renderRewardScreen(run);
    } else if (run.screen === 'shop') {
      bodyHtml = renderShopScreen(run);
    } else if (run.screen === 'rest') {
      bodyHtml = renderRestScreen(run);
    } else if (run.screen === 'win') {
      bodyHtml = renderEndScreen(run, true);
    } else if (run.screen === 'lose') {
      bodyHtml = renderEndScreen(run, false);
    }

    root.innerHTML = `
      ${renderTopBar(run, uiState)}
      ${bodyHtml}
      ${renderModal(run, uiState)}
    `;
  }

  function enterNode(nodeId) {
    const avail = getAvailableNodeIds(run.map, run.visitedNodeIds, run.currentNodeId);
    if (!avail.includes(nodeId)) return;
    const node = getNodeById(run.map, nodeId);
    if (!node) return;

    audio.playClick();
    if (run.currentNodeId && !run.visitedNodeIds.includes(run.currentNodeId)) {
      run.visitedNodeIds.push(run.currentNodeId);
    }
    run.currentNodeId = node.id;
    uiState.mapOverlay = false;

    if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
      run.combat = createCombatState(run, node, rng);
      run.screen = 'combat';
      wave.pulse('#2ee6ff', 0.9);
    } else if (node.type === 'shop') {
      run.shop = {
        cards: rollRewardCards(rng, 3).map((card) => ({
          card,
          price: SHOP_PRICES.card,
          sold: false,
        })),
        healed: false,
        deleted: false,
      };
      run.screen = 'shop';
    } else if (node.type === 'rest') {
      run.rest = { used: false };
      run.screen = 'rest';
    }

    render();
  }

  function finishCombatVictory() {
    const nodeType = run.combat.nodeType;
    run.stats.combatsWon += 1;
    if (!run.visitedNodeIds.includes(run.currentNodeId)) {
      run.visitedNodeIds.push(run.currentNodeId);
    }

    if (nodeType === 'boss') {
      run.combat = null;
      run.screen = 'win';
      audio.playVictory();
      wave.pulse('#3ef2a8', 1.4);
      render();
      return;
    }

    const [lo, hi] = REWARD_SHARDS[nodeType] || REWARD_SHARDS.combat;
    const shardsEarned = rng.int(lo, hi);
    run.shards += shardsEarned;

    let relicEarned = null;
    if (nodeType === 'elite') {
      relicEarned = getNextUnownedRelic(run);
      if (relicEarned) {
        run.relics.push(relicEarned);
      } else {
        run.shards += 25;
      }
    }

    run.reward = {
      nodeType,
      shardsEarned,
      relicEarned,
      cards: rollRewardCards(rng, 3),
      picked: false,
    };
    run.combat = null;
    run.screen = 'reward';
    audio.playVictory();
    wave.pulse('#3ef2a8', 1.1);
    render();
  }

  function applyCombatEventsFeedback(events) {
    for (const ev of events) {
      if (ev.type === 'card_played') {
        audio.playCard(ev.archetype, ev.chainLevel);
        wave.pulse(ev.archetype === 'amp' ? '#2ee6ff' : ev.archetype === 'ins' ? '#ffb43b' : '#ff5a5f', 0.8);
      } else if (ev.type === 'enemy_hit') {
        audio.playHit(ev.damage >= 10);
        const enemyEl = root.querySelector(`[data-enemy-uid="${ev.enemyUid}"]`);
        if (enemyEl) {
          pulseElementClass(enemyEl, 'anim-shake', 360);
          const txt = ev.damage > 0 ? `-${ev.damage}` : `BLK ${ev.blocked}`;
          spawnFloatText(enemyEl, txt, ev.damage > 0 ? 'dmg' : 'blk');
        }
      } else if (ev.type === 'enemy_weak') {
        audio.playWeak();
        const enemyEl = root.querySelector(`[data-enemy-uid="${ev.enemyUid}"]`);
        if (enemyEl) spawnFloatText(enemyEl, `WEAK +${ev.amount}`, 'weak');
      } else if (ev.type === 'enemy_block') {
        const enemyEl = root.querySelector(`[data-enemy-uid="${ev.enemyUid}"]`);
        if (enemyEl) spawnFloatText(enemyEl, `+${ev.amount} BLK`, 'blk');
      } else if (ev.type === 'boss_phase2') {
        audio.playBossPhase2();
        wave.pulse('#ff5a5f', 1.5);
        const enemyEl = root.querySelector(`[data-enemy-uid="${ev.enemyUid}"]`);
        if (enemyEl) spawnFloatText(enemyEl, 'PHASE 2!', 'dmg');
      } else if (ev.type === 'player_block') {
        audio.playBlock();
        const ribbon = root.querySelector('.p-badge-blk');
        if (ribbon) spawnFloatText(ribbon, `+${ev.amount} BLK`, 'blk');
      } else if (ev.type === 'player_hit') {
        audio.playHit(ev.isCharge || ev.damage >= 10);
        wave.pulse('#ff5a5f', 1.1);
        const hpEl = root.querySelector('.stat-hp');
        if (hpEl) {
          pulseElementClass(hpEl, 'anim-shake', 360);
          spawnFloatText(hpEl, ev.damage > 0 ? `-${ev.damage} HP` : 'BLOCKED', ev.damage > 0 ? 'dmg' : 'blk');
        }
      } else if (ev.type === 'relic') {
        const orb = root.querySelector('.energy-orb');
        if (orb) spawnFloatText(orb, '+1 EN!', 'en');
      }
    }
  }

  function handlePlayCard(cardUid, targetEnemyUid = null) {
    if (!run.combat || run.combat.status !== 'active') return;
    const card = run.combat.hand.find((c) => c.uid === cardUid);
    if (!card) return;
    const def = getCardDef(card);

    if (run.combat.energy < def.cost) {
      const orb = root.querySelector('.energy-orb');
      if (orb) pulseElementClass(orb, 'anim-shake', 320);
      return;
    }

    if (def.target === 'enemy' && !targetEnemyUid) {
      // Toggle target selection mode
      if (run.combat.selectedCardUid === cardUid) {
        run.combat.selectedCardUid = null;
      } else {
        run.combat.selectedCardUid = cardUid;
        audio.playClick();
      }
      render();
      return;
    }

    const res = playCard(run, run.combat, cardUid, targetEnemyUid, rng);
    if (!res.ok) return;

    render();
    applyCombatEventsFeedback(res.events);

    if (run.combat.status === 'victory') {
      uiState.busy = true;
      setTimeout(() => {
        uiState.busy = false;
        if (run.combat && run.combat.status === 'victory') {
          finishCombatVictory();
        }
      }, 420);
    }
  }

  function handleEndTurn() {
    if (!run.combat || run.combat.status !== 'active' || uiState.busy) return;
    audio.playEndTurn();
    const res = endPlayerTurn(run, run.combat, rng);
    if (!res.ok) return;

    render();
    applyCombatEventsFeedback(res.events);

    if (run.combat.status === 'defeat') {
      uiState.busy = true;
      setTimeout(() => {
        uiState.busy = false;
        run.combat = null;
        run.screen = 'lose';
        audio.playDefeat();
        render();
      }, 450);
    } else if (run.combat.status === 'victory') {
      uiState.busy = true;
      setTimeout(() => {
        uiState.busy = false;
        if (run.combat && run.combat.status === 'victory') {
          finishCombatVictory();
        }
      }, 420);
    }
  }

  function openCardModal(mode, title, cards) {
    uiState.modal = { mode, title, cards };
    render();
  }

  // Event delegation on #app
  root.addEventListener('click', (e) => {
    if (uiState.busy) return;

    const modalCardBtn = e.target.closest('[data-modal-card]');
    if (modalCardBtn && uiState.modal) {
      const uid = modalCardBtn.getAttribute('data-modal-card');
      if (uiState.modal.mode === 'upgrade') {
        const card = run.deck.find((c) => c.uid === uid);
        if (card && upgradeCard(card)) {
          audio.playVictory();
          if (run.rest) run.rest.used = true;
          uiState.modal = null;
          run.screen = 'map';
          if (!run.visitedNodeIds.includes(run.currentNodeId)) {
            run.visitedNodeIds.push(run.currentNodeId);
          }
          render();
        }
      } else if (uiState.modal.mode === 'delete') {
        const idx = run.deck.findIndex((c) => c.uid === uid);
        if (idx !== -1 && run.shards >= SHOP_PRICES.deleteCard) {
          run.deck.splice(idx, 1);
          run.shards -= SHOP_PRICES.deleteCard;
          if (run.shop) run.shop.deleted = true;
          audio.playWeak();
          uiState.modal = null;
          render();
        }
      }
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const act = actionEl.getAttribute('data-action');
      if (act === 'close-modal') {
        if (e.target.closest('[data-stop-prop]') && e.target !== actionEl) return;
        uiState.modal = null;
        render();
        return;
      }
      if (act === 'open-deck') {
        openCardModal('view', `FULL DECK (${run.deck.length})`, run.deck);
        return;
      }
      if (act === 'open-draw' && run.combat) {
        openCardModal('view', `DRAW PILE (${run.combat.drawPile.length})`, run.combat.drawPile);
        return;
      }
      if (act === 'open-discard' && run.combat) {
        openCardModal('view', `DISCARD PILE (${run.combat.discardPile.length})`, run.combat.discardPile);
        return;
      }
      if (act === 'toggle-map') {
        if (run.screen === 'combat') {
          uiState.mapOverlay = !uiState.mapOverlay;
          audio.playClick();
          render();
        }
        return;
      }
      if (act === 'close-map-overlay') {
        uiState.mapOverlay = false;
        audio.playClick();
        render();
        return;
      }
      if (act === 'toggle-mute') {
        uiState.muted = audio.toggleMute();
        render();
        return;
      }
      if (act === 'end-turn') {
        handleEndTurn();
        return;
      }
      if (act === 'skip-reward' && run.reward) {
        audio.playClick();
        run.reward = null;
        run.screen = 'map';
        render();
        return;
      }
      if (act === 'shop-heal' && run.shop) {
        if (!run.shop.healed && run.shards >= SHOP_PRICES.heal && run.hp < run.maxHp) {
          run.shards -= SHOP_PRICES.heal;
          run.hp = Math.min(run.maxHp, run.hp + SHOP_PRICES.healAmount);
          run.shop.healed = true;
          audio.playBlock();
          render();
        }
        return;
      }
      if (act === 'shop-delete' && run.shop) {
        if (!run.shop.deleted && run.shards >= SHOP_PRICES.deleteCard && run.deck.length > 5) {
          openCardModal('delete', `PURGE 1 MODULE (${SHOP_PRICES.deleteCard} SHARDS)`, run.deck);
        }
        return;
      }
      if (act === 'leave-shop') {
        audio.playClick();
        if (!run.visitedNodeIds.includes(run.currentNodeId)) {
          run.visitedNodeIds.push(run.currentNodeId);
        }
        run.shop = null;
        run.screen = 'map';
        render();
        return;
      }
      if (act === 'rest-heal' && run.rest && !run.rest.used) {
        run.hp = Math.min(run.maxHp, run.hp + REST_HEAL_AMOUNT);
        run.rest.used = true;
        if (!run.visitedNodeIds.includes(run.currentNodeId)) {
          run.visitedNodeIds.push(run.currentNodeId);
        }
        audio.playBlock();
        run.screen = 'map';
        render();
        return;
      }
      if (act === 'rest-upgrade' && run.rest && !run.rest.used) {
        const upgradeable = run.deck.filter((c) => !c.upgraded);
        if (upgradeable.length > 0) {
          openCardModal('upgrade', 'SELECT MODULE TO AMPLIFY (+3)', upgradeable);
        }
        return;
      }
      if (act === 'leave-rest') {
        audio.playClick();
        if (!run.visitedNodeIds.includes(run.currentNodeId)) {
          run.visitedNodeIds.push(run.currentNodeId);
        }
        run.rest = null;
        run.screen = 'map';
        render();
        return;
      }
      if (act === 'new-run') {
        audio.playClick();
        document.body.classList.remove('shot-cover', 'shot-map', 'shot-reward', 'shot-phone');
        run = createFreshRun();
        rng = createRng(run.seed + 77);
        uiState.mapOverlay = false;
        uiState.modal = null;
        render();
        return;
      }
    }

    // Map node selection
    const mapNodeEl = e.target.closest('[data-map-node]');
    if (mapNodeEl && run.screen === 'map') {
      enterNode(mapNodeEl.getAttribute('data-map-node'));
      return;
    }

    // Reward card selection
    const rewardCardEl = e.target.closest('[data-reward-card]');
    if (rewardCardEl && run.screen === 'reward' && run.reward) {
      const uid = rewardCardEl.getAttribute('data-reward-card');
      const picked = run.reward.cards.find((c) => c.uid === uid);
      if (picked) {
        run.deck.push(picked);
        audio.playClick();
        run.reward = null;
        run.screen = 'map';
        render();
      }
      return;
    }

    // Shop card buy
    const shopBuyEl = e.target.closest('[data-shop-buy]');
    if (shopBuyEl && run.screen === 'shop' && run.shop) {
      const uid = shopBuyEl.getAttribute('data-shop-buy');
      const entry = run.shop.cards.find((item) => item.card.uid === uid);
      if (entry && !entry.sold && run.shards >= entry.price) {
        run.shards -= entry.price;
        entry.sold = true;
        run.deck.push(entry.card);
        audio.playClick();
        render();
      }
      return;
    }

    // Combat hand card click
    const cardEl = e.target.closest('[data-card-uid]');
    if (cardEl && run.screen === 'combat' && !uiState.mapOverlay) {
      handlePlayCard(cardEl.getAttribute('data-card-uid'), null);
      return;
    }

    // Combat enemy click (when a targeted card is selected)
    const enemyEl = e.target.closest('[data-enemy-uid]');
    if (enemyEl && run.screen === 'combat' && run.combat && run.combat.selectedCardUid) {
      handlePlayCard(run.combat.selectedCardUid, enemyEl.getAttribute('data-enemy-uid'));
    }
  });

  // Keyboard shortcuts: 1-7 play card, E end turn, M toggle map, Escape cancel
  window.addEventListener('keydown', (e) => {
    if (uiState.busy) return;
    const key = e.key.toLowerCase();

    if (key === 'escape') {
      if (uiState.modal) {
        uiState.modal = null;
        render();
      } else if (uiState.mapOverlay) {
        uiState.mapOverlay = false;
        render();
      } else if (run.combat && run.combat.selectedCardUid) {
        run.combat.selectedCardUid = null;
        render();
      }
      return;
    }

    if (uiState.modal) return;

    if (key === 'm' && run.screen === 'combat') {
      uiState.mapOverlay = !uiState.mapOverlay;
      audio.playClick();
      render();
      return;
    }

    if (run.screen === 'reward' && run.reward && key >= '1' && key <= '3') {
      const idx = Number(key) - 1;
      const picked = run.reward.cards[idx];
      if (picked) {
        run.deck.push(picked);
        audio.playClick();
        run.reward = null;
        run.screen = 'map';
        render();
      }
      return;
    }

    if (run.screen !== 'combat' || !run.combat || uiState.mapOverlay) return;

    if (key === 'e') {
      handleEndTurn();
      return;
    }

    if (key >= '1' && key <= '7') {
      const idx = Number(key) - 1;
      const card = run.combat.hand[idx];
      if (!card) return;
      const def = getCardDef(card);
      if (def.target === 'enemy') {
        const alive = getLivingEnemies(run.combat);
        if (alive.length === 1) {
          handlePlayCard(card.uid, alive[0].uid);
        } else if (run.combat.selectedCardUid === card.uid && alive.length > 0) {
          // Pressing the same hotkey twice strikes the first living enemy
          handlePlayCard(card.uid, alive[0].uid);
        } else {
          handlePlayCard(card.uid, null);
        }
      } else {
        handlePlayCard(card.uid, null);
      }
    }
  });

  render();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGame);
  } else {
    bootGame();
  }
}
