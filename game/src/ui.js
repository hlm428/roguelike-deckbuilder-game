import {
  ARCHETYPES,
  GAME_TITLE,
  NODE_META,
  REST_HEAL_AMOUNT,
  SHOP_PRICES,
  UPGRADE_BONUS,
} from './config.js';
import {
  getCardBaseValues,
  getCardDef,
  getCardPrimaryDisplay,
} from './cards.js';
import { resolveIntentDisplay } from './enemies.js';
import { getAvailableNodeIds } from './map.js';
import { RELIC_DEFS } from './relics.js';
import {
  renderEnemySvg,
  renderIcon,
  renderMapSvg,
} from './render.js';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCardHtml(card, options = {}) {
  const {
    combat = null,
    hotkey = null,
    playable = true,
    selected = false,
    actionAttr = '',
    footerText = '',
    extraClass = '',
    showUpgradePreview = false,
  } = options;

  const def = getCardDef(card);
  const arch = ARCHETYPES[def.archetype];
  const disp = getCardPrimaryDisplay(card, combat);
  const base = getCardBaseValues(card);

  let statText = String(disp.value);
  let numClass = 'card-num';
  if (disp.boosted) numClass += ' num-boosted';
  if (disp.weakened) numClass += ' num-weakened';

  if (showUpgradePreview && !card.upgraded) {
    statText = `${disp.value}→${disp.value + UPGRADE_BONUS}`;
    numClass += ' num-upgrade-preview';
  }

  const classes = [
    'sig-card',
    `arch-${def.archetype}`,
    playable ? 'is-playable' : 'is-unplayable',
    selected ? 'is-selected' : '',
    card.upgraded ? 'is-upgraded' : '',
    extraClass,
  ].filter(Boolean).join(' ');

  const targetTag = def.target === 'enemy' ? 'TGT' : def.target === 'all' ? 'ALL' : 'SELF';
  const subTag = base.weak > 0
    ? '+WEAK'
    : base.energy > 0
      ? '+1 EN'
      : base.draw > 0
        ? `+${base.draw} DRW`
        : base.reflect > 0
          ? `${base.reflect} THRN`
          : base.chain2BonusDmg > 0
            ? 'CH2 +3'
            : targetTag;

  return `<button type="button" class="${classes}" ${actionAttr} data-arch="${def.archetype}">
    <span class="card-cost" aria-label="Cost ${def.cost}">${def.cost}</span>
    ${hotkey != null ? `<span class="card-key">${hotkey}</span>` : ''}
    <span class="card-arch-band" style="--arch-color:${arch.color}">${arch.short}</span>
    <span class="card-name">${esc(def.name)}${card.upgraded ? '<em class="plus-mark">+</em>' : ''}</span>
    <span class="card-metric">
      <strong class="${numClass}">${esc(statText)}</strong>
      <small class="card-metric-lbl">${esc(disp.label)}</small>
    </span>
    <span class="card-tag">${esc(subTag)}</span>
    <span class="card-desc">${esc(disp.summary)}</span>
    ${footerText ? `<span class="card-footer">${esc(footerText)}</span>` : ''}
  </button>`;
}

export function renderTopBar(run, uiState) {
  const combat = run.combat;
  const currentLayer = combat
    ? combat.layer + 1
    : run.currentNodeId && run.map.nodeMap[run.currentNodeId]
      ? run.map.nodeMap[run.currentNodeId].layer + 1
      : 0;
  const hpPct = Math.max(0, Math.min(100, Math.round((run.hp / run.maxHp) * 100)));

  const relicsHtml = run.relics.map((rid) => {
    const r = RELIC_DEFS[rid];
    if (!r) return '';
    const counter = rid === 'glass_capacitor' && combat
      ? `<span class="relic-count">${combat.capacitorCount}/3</span>`
      : '';
    return `<div class="relic-chip" style="--relic-accent:${r.accent}" title="${esc(r.name)}: ${esc(r.desc)}">
      ${renderIcon(rid, 16)}
      <span class="relic-name">${esc(r.short)}</span>
      ${counter}
    </div>`;
  }).join('');

  return `<header class="topbar">
    <div class="topbar-brand">
      <span class="brand-dot"></span>
      <span class="brand-title">${GAME_TITLE}</span>
      <span class="layer-pill">L${Math.max(1, currentLayer)}/${run.map.layerCount}</span>
    </div>

    <div class="topbar-stats">
      <div class="stat-pill stat-hp" title="Hull Integrity">
        ${renderIcon('heart', 17)}
        <span class="stat-val">${run.hp}/${run.maxHp}</span>
        <span class="mini-hp-track"><span class="mini-hp-fill" style="width:${hpPct}%"></span></span>
      </div>

      <div class="stat-pill stat-shards" title="Signal Shards">
        ${renderIcon('shard', 17)}
        <span class="stat-val">${run.shards}</span>
      </div>

      ${combat ? `<div class="stat-pill stat-turn">TURN <strong>${combat.turn}</strong></div>` : ''}
    </div>

    <div class="topbar-relics">${relicsHtml}</div>

    <div class="topbar-actions">
      <button type="button" class="hdr-btn" data-action="open-deck" title="Inspect Deck">
        ${renderIcon('deck', 15)} <span>${run.deck.length}</span>
      </button>
      <button type="button" class="hdr-btn" data-action="toggle-map" title="Relay Map (M)">
        ${renderIcon('crown', 15)} <span>MAP</span>
      </button>
      <button type="button" class="hdr-btn hdr-btn-sfx" data-action="toggle-mute" title="Toggle Audio">
        ${uiState.muted ? 'MUTE' : 'SFX'}
      </button>
    </div>
  </header>`;
}

export function renderCombatScreen(run) {
  const combat = run.combat;
  const selectedCard = combat.selectedCardUid
    ? combat.hand.find((c) => c.uid === combat.selectedCardUid)
    : null;
  const targetingActive = Boolean(selectedCard && getCardDef(selectedCard).target === 'enemy');

  // Enemies
  const enemiesHtml = combat.enemies.map((enemy) => {
    const dead = enemy.hp <= 0;
    const intent = resolveIntentDisplay(enemy);
    const hpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / enemy.maxHp) * 100)));
    const intentClass = `intent-${intent.type}`;

    return `<div class="enemy-unit ${dead ? 'is-dead' : ''} ${targetingActive && !dead ? 'is-targetable' : ''} ${enemy.role === 'boss' ? 'is-boss' : ''}"
      data-enemy-uid="${enemy.uid}"
      ${!dead ? `role="button" tabindex="0"` : ''}>
      ${!dead ? `<div class="intent-badge ${intentClass}" title="Next enemy action: ${esc(intent.text)}">
        ${renderIcon(intent.type, 20)}
        <span class="intent-word">${esc(intent.word)}</span>
        <span class="intent-num">${esc(intent.numText)}</span>
      </div>` : `<div class="intent-badge intent-dead">OFFLINE</div>`}

      <div class="enemy-figure">
        ${renderEnemySvg(enemy)}
        ${enemy.phase === 2 && !dead ? `<span class="phase-tag">PHASE 2</span>` : ''}
      </div>

      <div class="enemy-info">
        <div class="enemy-name">${esc(enemy.name)}</div>
        <div class="enemy-hp-bar">
          <div class="enemy-hp-fill" style="width:${hpPct}%"></div>
          <span class="enemy-hp-text">${enemy.hp}/${enemy.maxHp}</span>
        </div>
        <div class="enemy-statuses">
          ${enemy.block > 0 ? `<span class="status-tag status-blk">${renderIcon('def', 13)} ${enemy.block}</span>` : ''}
          ${enemy.weak > 0 ? `<span class="status-tag status-weak">${renderIcon('weak', 13)} WK ${enemy.weak}</span>` : ''}
        </div>
      </div>
    </div>`;
  }).join('');

  // Chain pips beside Energy
  const chainArch = combat.chainType ? ARCHETYPES[combat.chainType] : null;
  const chainColor = chainArch ? chainArch.color : '#6d8aa3';
  const chainLabel = chainArch ? `${chainArch.short} +${combat.chainLevel}` : 'CHAIN 0';
  const pipsHtml = [1, 2, 3].map((lvl) => {
    const lit = combat.chainLevel >= lvl;
    return `<span class="chain-pip ${lit ? 'is-lit' : ''}" style="--pip-color:${chainColor}"></span>`;
  }).join('');

  // Hand cards
  const handHtml = combat.hand.map((card, idx) => {
    const def = getCardDef(card);
    const playable = combat.status === 'active' && combat.energy >= def.cost;
    const selected = combat.selectedCardUid === card.uid;
    const hotkey = idx < 7 ? idx + 1 : null;
    return renderCardHtml(card, {
      combat,
      hotkey,
      playable,
      selected,
      actionAttr: `data-card-uid="${card.uid}"`,
    });
  }).join('');

  // Mini-map right column
  const availableIds = getAvailableNodeIds(run.map, run.visitedNodeIds, run.currentNodeId);
  const miniMapSvg = renderMapSvg(run.map, {
    visitedIds: run.visitedNodeIds,
    currentNodeId: run.currentNodeId,
    availableIds,
    compact: true,
    interactive: false,
  });

  // Compact mobile progress strip (shown only on mobile <= 640px)
  const mobileLayerDots = Array.from({ length: run.map.layerCount }, (_, idx) => {
    const isBoss = idx === run.map.layerCount - 1;
    const isCur = idx === combat.layer;
    const isDone = idx < combat.layer;
    return `<span class="m-dot ${isDone ? 'is-done' : ''} ${isCur ? 'is-cur' : ''} ${isBoss ? 'is-boss' : ''}">${isBoss ? renderIcon('crown', 12) : ''}</span>`;
  }).join('');

  return `<main class="combat-layout">
    <section class="combat-stage">
      <div class="mobile-route-bar" data-action="toggle-map" role="button" tabindex="0">
        <span class="m-route-lbl">RELAY L${combat.layer + 1}/8</span>
        <span class="m-route-dots">${mobileLayerDots}</span>
      </div>

      <div class="player-ribbon">
        <div class="player-badges">
          <span class="p-badge p-badge-blk ${combat.player.block > 0 ? 'has-val' : ''}">
            ${renderIcon('def', 18)}
            <strong>BLK ${combat.player.block}</strong>
          </span>
          ${combat.player.reflect > 0 ? `<span class="p-badge p-badge-ref">THORNS ${combat.player.reflect}</span>` : ''}
          ${combat.player.weak > 0 ? `<span class="p-badge p-badge-weak">${renderIcon('weak', 15)} WEAK ${combat.player.weak}</span>` : ''}
        </div>
        <div class="stage-prompt ${targetingActive ? 'is-targeting' : ''}">
          ${targetingActive
            ? `TARGET ENEMY FOR ${esc(getCardDef(selectedCard).name.toUpperCase())} (ESC CANCEL)`
            : combat.phase2Announced
              ? 'CHOIR ENGINE OVERDRIVE — PHASE 2 ACTIVE'
              : 'KEYS 1-7 PLAY • E END TURN • M MAP'}
        </div>
      </div>

      <div class="enemy-arena count-${combat.enemies.length}">
        ${enemiesHtml}
      </div>

      <div class="deck-console">
        <div class="console-left">
          <button type="button" class="pile-box pile-draw" data-action="open-draw" title="Inspect Draw Pile">
            <span class="pile-lbl">DRAW</span>
            <strong class="pile-num">${combat.drawPile.length}</strong>
          </button>

          <div class="energy-chain-group">
            <div class="energy-orb ${combat.energy === 0 ? 'is-empty' : ''}" aria-label="Energy ${combat.energy} of ${combat.maxEnergy}">
              <span class="energy-lbl">ENERGY</span>
              <strong class="energy-val">${combat.energy}<span>/${combat.maxEnergy}</span></strong>
            </div>

            <div class="chain-box" style="--chain-color:${chainColor}" title="Consecutive same-archetype bonus (+1/lvl, cap 3; Static L2 Draw 1, L3 Weak 1)">
              <span class="chain-lbl">${esc(chainLabel)}</span>
              <div class="chain-pips">${pipsHtml}</div>
            </div>
          </div>
        </div>

        <div class="hand-tray count-${combat.hand.length}">
          ${handHtml || '<div class="empty-hand">HAND EMPTY — PRESS E TO END TURN</div>'}
        </div>

        <div class="console-right">
          <button type="button" class="end-turn-btn" data-action="end-turn" ${combat.status !== 'active' ? 'disabled' : ''}>
            <span class="end-turn-main">END TURN</span>
            <span class="end-turn-key">[E]</span>
          </button>

          <button type="button" class="pile-box pile-discard" data-action="open-discard" title="Inspect Discard Pile">
            <span class="pile-lbl">DISC</span>
            <strong class="pile-num">${combat.discardPile.length}</strong>
          </button>
        </div>
      </div>
    </section>

    <aside class="minimap-col" data-action="toggle-map" title="Open Full Relay Map (M)">
      <div class="minimap-hdr">
        <span class="minimap-title">RELAY MAP</span>
        <span class="minimap-crown">${renderIcon('crown', 16)} BOSS</span>
      </div>
      <div class="minimap-canvas">
        ${miniMapSvg}
      </div>
      <div class="minimap-legend">
        <span class="lg-item"><i style="background:#2ee6ff"></i>CMB</span>
        <span class="lg-item"><i style="background:#ffb43b"></i>ELT</span>
        <span class="lg-item"><i style="background:#3ef2a8"></i>SHP</span>
        <span class="lg-item"><i style="background:#7ef9ff"></i>RST</span>
      </div>
    </aside>
  </main>`;
}

export function renderMapScreen(run, isOverlay = false) {
  const availableIds = isOverlay
    ? []
    : getAvailableNodeIds(run.map, run.visitedNodeIds, run.currentNodeId);

  const fullMapSvg = renderMapSvg(run.map, {
    visitedIds: run.visitedNodeIds,
    currentNodeId: run.currentNodeId,
    availableIds,
    compact: false,
    interactive: !isOverlay,
  });

  const legendHtml = Object.values(NODE_META).map((m) => `
    <div class="legend-row">
      <span class="legend-ico" style="color:${m.color}">${renderIcon(m.id, 18)}</span>
      <div class="legend-text">
        <strong>${esc(m.label)}</strong>
        <small>${esc(m.desc)}</small>
      </div>
    </div>
  `).join('');

  return `<main class="map-screen">
    <div class="map-panel-main">
      <div class="map-screen-hdr">
        <div>
          <h1 class="screen-title">SIGNAL RELAY NETWORK</h1>
          <p class="screen-sub">${isOverlay
            ? 'Current route overview — return to combat when ready.'
            : 'Select a highlighted amber node to push the broadcast toward the Choir Engine.'}</p>
        </div>
        ${isOverlay ? `<button type="button" class="primary-btn" data-action="close-map-overlay">RETURN TO COMBAT [M]</button>` : ''}
      </div>
      <div class="full-map-wrap">
        ${fullMapSvg}
      </div>
    </div>

    <aside class="map-sidebar">
      <div class="side-card">
        <h2 class="side-title">NODE LEGEND</h2>
        <div class="legend-list">${legendHtml}</div>
      </div>

      <div class="side-card">
        <h2 class="side-title">RUN TELEMETRY</h2>
        <div class="tele-grid">
          <div class="tele-item"><span>CLEARED</span><strong>${run.visitedNodeIds.length}/${run.map.layerCount}</strong></div>
          <div class="tele-item"><span>DECK</span><strong>${run.deck.length} CARDS</strong></div>
          <div class="tele-item"><span>RELICS</span><strong>${run.relics.length}/3</strong></div>
          <div class="tele-item"><span>SEED</span><strong>#${run.seed}</strong></div>
        </div>
      </div>

      <div class="side-card side-tip">
        <strong>CHAIN RULE</strong>
        <p>Consecutive same-archetype cards add <b>+1/+2/+3</b> DMG or BLK. Static Chain 2 draws 1; Chain 3 applies Weak.</p>
      </div>
    </aside>
  </main>`;
}

export function renderRewardScreen(run) {
  const reward = run.reward;
  if (!reward) return '';
  const relicDef = reward.relicEarned ? RELIC_DEFS[reward.relicEarned] : null;
  const cardsHtml = reward.cards.map((card, idx) => renderCardHtml(card, {
    playable: true,
    hotkey: idx + 1,
    actionAttr: `data-reward-card="${card.uid}"`,
    footerText: 'ADD TO DECK',
    extraClass: 'reward-card-lg',
  })).join('');

  return `<main class="center-screen reward-screen">
    <div class="reward-hero">
      <span class="hero-kicker">${reward.nodeType === 'elite' ? 'ELITE RELAY CAPTURED' : 'HOSTILE RELAY CLEARED'}</span>
      <h1 class="screen-title-lg">SELECT SIGNAL MODULE</h1>
      <div class="reward-gains">
        <span class="gain-pill gain-shards">${renderIcon('shard', 20)} +${reward.shardsEarned} SHARDS</span>
        ${relicDef ? `<span class="gain-pill gain-relic" style="--relic-accent:${relicDef.accent}">
          ${renderIcon(relicDef.id, 20)} RELIC UNLOCKED: <strong>${esc(relicDef.name)}</strong> — ${esc(relicDef.desc)}
        </span>` : ''}
      </div>
    </div>

    <div class="reward-cards-row">
      ${cardsHtml}
    </div>

    <div class="reward-footer">
      <button type="button" class="secondary-btn" data-action="skip-reward">SKIP CARD REWARD</button>
      <span class="footer-note">Current deck: ${run.deck.length} modules • Press 1-3 to draft</span>
    </div>
  </main>`;
}

export function renderShopScreen(run) {
  const shop = run.shop;
  if (!shop) return '';
  const cardsHtml = shop.cards.map((entry) => {
    const canAfford = !entry.sold && run.shards >= entry.price;
    return `<div class="shop-slot ${entry.sold ? 'is-sold' : ''}">
      ${renderCardHtml(entry.card, {
        playable: canAfford,
        actionAttr: canAfford ? `data-shop-buy="${entry.card.uid}"` : 'disabled',
        footerText: entry.sold ? 'PURCHASED' : `${entry.price} SHARDS`,
        extraClass: 'shop-card-lg',
      })}
    </div>`;
  }).join('');

  const canHeal = !shop.healed && run.shards >= SHOP_PRICES.heal && run.hp < run.maxHp;
  const canDelete = !shop.deleted && run.shards >= SHOP_PRICES.deleteCard && run.deck.length > 5;

  return `<main class="center-screen shop-screen">
    <div class="shop-hdr">
      <div>
        <span class="hero-kicker">SIGNAL DEPOT</span>
        <h1 class="screen-title-lg">ACQUIRE OR PURGE MODULES</h1>
      </div>
      <div class="shop-balance">
        ${renderIcon('shard', 24)}
        <strong>${run.shards}</strong>
        <span>SHARDS</span>
      </div>
    </div>

    <div class="shop-cards-row">
      ${cardsHtml}
    </div>

    <div class="shop-services">
      <button type="button" class="service-card" data-action="shop-heal" ${canHeal ? '' : 'disabled'}>
        <div class="service-ico" style="color:#3ef2a8">${renderIcon('rest', 26)}</div>
        <div class="service-body">
          <strong>REPAIR HULL (+${SHOP_PRICES.healAmount} HP)</strong>
          <span>${shop.healed ? 'Completed' : run.hp >= run.maxHp ? 'Already at full HP' : `Cost: ${SHOP_PRICES.heal} Shards`}</span>
        </div>
      </button>

      <button type="button" class="service-card" data-action="shop-delete" ${canDelete ? '' : 'disabled'}>
        <div class="service-ico" style="color:#ff5a5f">${renderIcon('weak', 26)}</div>
        <div class="service-body">
          <strong>PURGE MODULE (DELETE 1 CARD)</strong>
          <span>${shop.deleted ? 'Completed' : run.deck.length <= 5 ? 'Minimum deck size reached' : `Cost: ${SHOP_PRICES.deleteCard} Shards`}</span>
        </div>
      </button>

      <button type="button" class="primary-btn leave-btn" data-action="leave-shop">
        LEAVE DEPOT →
      </button>
    </div>
  </main>`;
}

export function renderRestScreen(run) {
  const rest = run.rest || { used: false };
  const hasUpgradeable = run.deck.some((c) => !c.upgraded);

  return `<main class="center-screen rest-screen">
    <span class="hero-kicker">RECHARGE NODE</span>
    <h1 class="screen-title-lg">STABILIZE THE BROADCAST</h1>
    <p class="screen-sub">Choose one relay calibration before continuing up the network.</p>

    <div class="rest-grid">
      <button type="button" class="rest-choice" data-action="rest-heal" ${rest.used || run.hp >= run.maxHp ? 'disabled' : ''}>
        <div class="rest-ico" style="color:#3ef2a8">${renderIcon('rest', 42)}</div>
        <h2>RECHARGE HULL</h2>
        <p>Restore <strong>+${REST_HEAL_AMOUNT} HP</strong> (${run.hp}/${run.maxHp} → ${Math.min(run.maxHp, run.hp + REST_HEAL_AMOUNT)}/${run.maxHp})</p>
      </button>

      <button type="button" class="rest-choice" data-action="rest-upgrade" ${rest.used || !hasUpgradeable ? 'disabled' : ''}>
        <div class="rest-ico" style="color:#ffb43b">${renderIcon('atk', 42)}</div>
        <h2>AMPLIFY MODULE</h2>
        <p>Upgrade any card in your deck with <strong>+${UPGRADE_BONUS}</strong> DMG or BLK.</p>
      </button>
    </div>

    <div class="reward-footer">
      <button type="button" class="secondary-btn" data-action="leave-rest">${rest.used ? 'CONTINUE TO MAP →' : 'SKIP & CONTINUE →'}</button>
    </div>
  </main>`;
}

export function renderEndScreen(run, won) {
  return `<main class="center-screen end-screen ${won ? 'is-win' : 'is-lose'}">
    <div class="end-badge">${won ? renderIcon('crown', 56) : renderIcon('weak', 56)}</div>
    <span class="hero-kicker">${won ? 'BROADCAST COMPLETE — CHOIR ENGINE SILENCED' : 'BROADCAST TERMINATED'}</span>
    <h1 class="end-title">${won ? 'SIGNAL LOCKED' : 'SIGNAL LOST'}</h1>
    <p class="screen-sub">${won
      ? 'Your frequency pierced all 8 relay layers and stabilized the final beacon.'
      : 'Hull integrity failed before the final Choir Engine relay could be locked.'}</p>

    <div class="end-stats-grid">
      <div class="end-stat"><span>LAYERS</span><strong>${Math.min(run.map.layerCount, run.visitedNodeIds.length + (won ? 1 : 0))}/${run.map.layerCount}</strong></div>
      <div class="end-stat"><span>TURNS</span><strong>${run.stats.turns}</strong></div>
      <div class="end-stat"><span>CARDS PLAYED</span><strong>${run.stats.cardsPlayed}</strong></div>
      <div class="end-stat"><span>DECK SIZE</span><strong>${run.deck.length}</strong></div>
      <div class="end-stat"><span>SHARDS</span><strong>${run.shards}</strong></div>
      <div class="end-stat"><span>RELICS</span><strong>${run.relics.length}/3</strong></div>
    </div>

    <button type="button" class="primary-btn end-retry-btn" data-action="new-run">
      ${won ? 'TRANSMIT NEW RUN' : 'RETRY BROADCAST'}
    </button>
  </main>`;
}

export function renderModal(run, uiState) {
  if (!uiState.modal) return '';
  const { mode, title, cards } = uiState.modal;
  const isPicker = mode === 'upgrade' || mode === 'delete';

  const cardsHtml = cards.map((card) => renderCardHtml(card, {
    playable: true,
    showUpgradePreview: mode === 'upgrade',
    actionAttr: isPicker ? `data-modal-card="${card.uid}"` : 'disabled',
    footerText: mode === 'upgrade' ? '+3 UPGRADE' : mode === 'delete' ? 'PURGE CARD' : '',
    extraClass: 'modal-card',
  })).join('');

  return `<div class="modal-backdrop" data-action="close-modal">
    <div class="modal-box" data-stop-prop="1">
      <div class="modal-hdr">
        <h2>${esc(title)}</h2>
        <button type="button" class="hdr-btn" data-action="close-modal">CLOSE [ESC]</button>
      </div>
      <div class="modal-cards-grid">
        ${cardsHtml || '<p class="empty-note">No cards in this pile.</p>'}
      </div>
    </div>
  </div>`;
}

export function spawnFloatText(container, text, kind = 'dmg') {
  if (!container || typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.className = `float-text float-${kind}`;
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 850);
}

export function pulseElementClass(el, className, ms = 360) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  setTimeout(() => el.classList.remove(className), ms);
}
