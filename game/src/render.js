import { ARCHETYPES, NODE_META } from './config.js';

/**
 * Faint animated oscilloscope waveform backdrop on <canvas>.
 */
export function initWaveformCanvas(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    return { pulse: () => {}, setChain: () => {}, stop: () => {} };
  }
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let rafId = null;
  let phase = 0;
  let pulseAmp = 0;
  let pulseColor = '#2ee6ff';
  let chainLevel = 0;
  let chainColor = '#2ee6ff';

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // Subtle oscilloscope grid
    ctx.strokeStyle = 'rgba(46, 230, 255, 0.04)';
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Three faint harmonic waves
    const waves = [
      { yFrac: 0.32, freq: 0.011, amp: 14 + chainLevel * 5 + pulseAmp * 18, speed: 0.018, color: chainLevel > 0 ? chainColor : '#2ee6ff', alpha: 0.13 + pulseAmp * 0.12 },
      { yFrac: 0.52, freq: 0.017, amp: 10 + pulseAmp * 12, speed: -0.013, color: '#ffb43b', alpha: 0.075 },
      { yFrac: 0.72, freq: 0.009, amp: 12 + pulseAmp * 10, speed: 0.011, color: '#ff5a5f', alpha: 0.07 },
    ];

    for (const w of waves) {
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = w.alpha;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const baseY = height * w.yFrac;
      for (let x = 0; x <= width; x += 8) {
        const y = baseY
          + Math.sin(x * w.freq + phase * (w.speed * 60)) * w.amp
          + Math.cos(x * w.freq * 2.1 - phase * 0.8) * (w.amp * 0.25);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (pulseAmp > 0.005) {
      ctx.save();
      ctx.strokeStyle = pulseColor;
      ctx.globalAlpha = pulseAmp * 0.22;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.44);
      for (let x = 0; x <= width; x += 6) {
        const spike = Math.sin(x * 0.06 + phase * 8) * Math.exp(-Math.pow((x / width - 0.5) * 3, 2));
        ctx.lineTo(x, height * 0.44 + spike * 42 * pulseAmp);
      }
      ctx.stroke();
      ctx.restore();
      pulseAmp *= 0.91;
    } else {
      pulseAmp = 0;
    }

    phase += 0.016;
    rafId = window.requestAnimationFrame(draw);
  }

  rafId = window.requestAnimationFrame(draw);

  return {
    pulse(color = '#2ee6ff', intensity = 1) {
      pulseColor = color;
      pulseAmp = Math.min(1.5, Math.max(pulseAmp, intensity));
    },
    setChain(archId, level) {
      chainLevel = level || 0;
      chainColor = (archId && ARCHETYPES[archId]) ? ARCHETYPES[archId].color : '#2ee6ff';
    },
    stop() {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    },
  };
}

/**
 * Crisp inline SVG icons for intents, stats, relics, and map nodes.
 */
export function renderIcon(type, size = 18) {
  const s = size;
  switch (type) {
    case 'atk':
      return `<svg class="ico ico-atk" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="13,2 4,14 11,14 9,22 20,10 13,10" fill="currentColor"/>
      </svg>`;
    case 'charge':
      return `<svg class="ico ico-charge" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,1 3,13 10,13 7,23 21,10 13,10" fill="currentColor"/>
        <circle cx="19" cy="5" r="2.6" fill="#fff"/>
      </svg>`;
    case 'def':
      return `<svg class="ico ico-def" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 21,6 21,13 12,22 3,13 3,6" fill="currentColor"/>
        <polygon points="12,5.5 17.5,8 17.5,12.5 12,18 6.5,12.5 6.5,8" fill="#071018"/>
      </svg>`;
    case 'weak':
      return `<svg class="ico ico-weak" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 12h4l2-6 4 12 2-6h6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="12,22 8,17 16,17" fill="currentColor"/>
      </svg>`;
    case 'summon':
      return `<svg class="ico ico-summon" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="6" r="3.2" fill="currentColor"/>
        <circle cx="6" cy="18" r="3" fill="currentColor"/>
        <circle cx="18" cy="18" r="3" fill="currentColor"/>
        <path d="M12 9v4M12 13L6 15M12 13l6 2" stroke="currentColor" stroke-width="2.2"/>
      </svg>`;
    case 'crown':
    case 'boss':
      return `<svg class="ico ico-crown" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="2,18 4,7 9,12 12,4 15,12 20,7 22,18" fill="currentColor"/>
        <rect x="3" y="19" width="18" height="2.6" rx="1" fill="currentColor"/>
      </svg>`;
    case 'combat':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 22,12 12,22 2,12" fill="none" stroke="currentColor" stroke-width="2.6"/>
        <circle cx="12" cy="12" r="3.6" fill="currentColor"/>
      </svg>`;
    case 'elite':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 15,8 22,9 17,14 18,21 12,18 6,21 7,14 2,9 9,8" fill="currentColor"/>
      </svg>`;
    case 'shop':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 21,9 17,21 7,21 3,9" fill="none" stroke="currentColor" stroke-width="2.4"/>
        <polygon points="12,7 16,12 12,17 8,12" fill="currentColor"/>
      </svg>`;
    case 'rest':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="9.5" y="3" width="5" height="18" rx="1.2" fill="currentColor"/>
        <rect x="3" y="9.5" width="18" height="5" rx="1.2" fill="currentColor"/>
      </svg>`;
    case 'heart':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,21 3,11 6,5 12,8 18,5 21,11" fill="currentColor"/>
      </svg>`;
    case 'shard':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 20,12 12,22 4,12" fill="currentColor"/>
        <polygon points="12,6 16,12 12,18 8,12" fill="#071018"/>
      </svg>`;
    case 'deck':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="5" width="12" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/>
        <rect x="8" y="3" width="12" height="16" rx="2" fill="#071018" stroke="currentColor" stroke-width="2.2"/>
      </svg>`;
    case 'copper_antenna':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <line x1="12" y1="21" x2="12" y2="7" stroke="currentColor" stroke-width="2.6"/>
        <circle cx="12" cy="6" r="2.6" fill="currentColor"/>
        <path d="M7 10a7 7 0 0 1 10 0M4 7a11 11 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="2"/>
      </svg>`;
    case 'glass_capacitor':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="4" width="14" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/>
        <line x1="9" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="2.4"/>
        <line x1="9" y1="15" x2="15" y2="15" stroke="currentColor" stroke-width="2.4"/>
        <circle cx="12" cy="12" r="1.8" fill="#fff"/>
      </svg>`;
    case 'signal_compass':
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/>
        <polygon points="12,5 15,12 12,19 9,12" fill="currentColor"/>
      </svg>`;
    default:
      return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>`;
  }
}

/**
 * Geometric machine enemy SVGs — zero fantasy, high silhouette contrast.
 */
export function renderEnemySvg(enemy) {
  const id = enemy.defId;
  const isPhase2 = enemy.phase === 2;

  if (id === 'mite') {
    return `<svg class="enemy-svg enemy-svg-mite" viewBox="0 0 120 110" aria-hidden="true">
      <line x1="38" y1="26" x2="26" y2="10" stroke="#2ee6ff" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="82" y1="26" x2="94" y2="10" stroke="#2ee6ff" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="26" cy="10" r="4" fill="#ff5a5f"/>
      <circle cx="94" cy="10" r="4" fill="#ff5a5f"/>
      <polygon points="60,18 98,42 88,84 32,84 22,42" fill="#102538" stroke="#2ee6ff" stroke-width="3.5"/>
      <polygon points="22,48 6,62 24,72" fill="#17344d" stroke="#2ee6ff" stroke-width="2.5"/>
      <polygon points="98,48 114,62 96,72" fill="#17344d" stroke="#2ee6ff" stroke-width="2.5"/>
      <polygon points="60,34 80,54 60,72 40,54" fill="#071018" stroke="#ff5a5f" stroke-width="3"/>
      <circle cx="60" cy="54" r="9" fill="#ff5a5f"/>
      <circle cx="60" cy="54" r="3.5" fill="#fff"/>
      <path d="M40 84 L32 100 M60 84 L60 102 M80 84 L88 100" stroke="#2ee6ff" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`;
  }

  if (id === 'warden') {
    return `<svg class="enemy-svg enemy-svg-warden" viewBox="0 0 130 120" aria-hidden="true">
      <polygon points="35,14 95,14 114,38 114,86 95,106 35,106 16,86 16,38" fill="#112436" stroke="#ffb43b" stroke-width="4"/>
      <rect x="8" y="36" width="14" height="50" rx="3" fill="#ffb43b" opacity="0.9"/>
      <rect x="108" y="36" width="14" height="50" rx="3" fill="#ffb43b" opacity="0.9"/>
      <polygon points="65,26 94,42 94,78 65,94 36,78 36,42" fill="#071018" stroke="#2ee6ff" stroke-width="3"/>
      <rect x="48" y="44" width="34" height="10" rx="2" fill="#ffb43b"/>
      <rect x="44" y="60" width="42" height="14" rx="2" fill="#2ee6ff"/>
      <line x1="65" y1="6" x2="65" y2="14" stroke="#ffb43b" stroke-width="4"/>
      <circle cx="65" cy="6" r="4" fill="#2ee6ff"/>
    </svg>`;
  }

  if (id === 'weaver') {
    return `<svg class="enemy-svg enemy-svg-weaver" viewBox="0 0 130 120" aria-hidden="true">
      <polygon points="65,8 108,60 65,112 22,60" fill="#102538" stroke="#2ee6ff" stroke-width="3.5"/>
      <polygon points="65,24 92,60 65,96 38,60" fill="#071018" stroke="#ffb43b" stroke-width="2.6"/>
      <polyline points="16,36 32,48 20,60 36,74 18,86" fill="none" stroke="#ff5a5f" stroke-width="3.2" stroke-linecap="round"/>
      <polyline points="114,36 98,48 110,60 94,74 112,86" fill="none" stroke="#ff5a5f" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="65" cy="60" r="14" fill="#2ee6ff"/>
      <polygon points="65,48 75,60 65,72 55,60" fill="#071018"/>
      <circle cx="65" cy="60" r="4" fill="#ffb43b"/>
    </svg>`;
  }

  if (id === 'sentinel') {
    return `<svg class="enemy-svg enemy-svg-sentinel" viewBox="0 0 130 124" aria-hidden="true">
      <polygon points="24,18 106,18 86,114 44,114" fill="#122133" stroke="#ff5a5f" stroke-width="4"/>
      <polygon points="10,30 22,22 22,66 10,58" fill="#2ee6ff" opacity="0.85"/>
      <polygon points="120,30 108,22 108,66 120,58" fill="#2ee6ff" opacity="0.85"/>
      <polygon points="65,28 94,56 65,84 36,56" fill="#071018" stroke="#ffb43b" stroke-width="3"/>
      <circle cx="65" cy="56" r="14" fill="none" stroke="#ff5a5f" stroke-width="3.5"/>
      <circle cx="65" cy="56" r="7" fill="#ff5a5f"/>
      <circle cx="65" cy="56" r="2.8" fill="#fff"/>
      <line x1="48" y1="96" x2="82" y2="96" stroke="#2ee6ff" stroke-width="3.5"/>
      <line x1="54" y1="104" x2="76" y2="104" stroke="#ffb43b" stroke-width="3"/>
    </svg>`;
  }

  // Choir Engine Boss
  const coreColor = isPhase2 ? '#ff5a5f' : '#2ee6ff';
  const rimColor = isPhase2 ? '#ff5a5f' : '#ffb43b';
  return `<svg class="enemy-svg enemy-svg-boss ${isPhase2 ? 'boss-phase2' : ''}" viewBox="0 0 160 140" aria-hidden="true">
    <polygon points="50,24 58,6 70,18 80,2 90,18 102,6 110,24" fill="#ffb43b" stroke="#071018" stroke-width="2"/>
    <polygon points="12,48 34,36 34,112 12,100" fill="#13293d" stroke="${rimColor}" stroke-width="3.5"/>
    <polygon points="148,48 126,36 126,112 148,100" fill="#13293d" stroke="${rimColor}" stroke-width="3.5"/>
    <polygon points="80,22 126,46 126,102 80,128 34,102 34,46" fill="#0e1f30" stroke="${rimColor}" stroke-width="4.2"/>
    <circle cx="80" cy="74" r="34" fill="#071018" stroke="${coreColor}" stroke-width="3.5" stroke-dasharray="10 5"/>
    <circle cx="80" cy="74" r="22" fill="none" stroke="${rimColor}" stroke-width="3"/>
    <polygon points="80,54 98,74 80,94 62,74" fill="${coreColor}"/>
    <circle cx="80" cy="74" r="7" fill="#fff"/>
    <line x1="20" y1="60" x2="28" y2="60" stroke="#2ee6ff" stroke-width="3"/>
    <line x1="20" y1="74" x2="28" y2="74" stroke="#ffb43b" stroke-width="3"/>
    <line x1="20" y1="88" x2="28" y2="88" stroke="#ff5a5f" stroke-width="3"/>
    <line x1="132" y1="60" x2="140" y2="60" stroke="#2ee6ff" stroke-width="3"/>
    <line x1="132" y1="74" x2="140" y2="74" stroke="#ffb43b" stroke-width="3"/>
    <line x1="132" y1="88" x2="140" y2="88" stroke="#ff5a5f" stroke-width="3"/>
  </svg>`;
}

/**
 * Renders the 8-layer branching map as crisp SVG.
 * Works both for the right-column Mini-Map (compact=true) and Full Map screen (compact=false).
 */
export function renderMapSvg(map, options = {}) {
  const {
    visitedIds = [],
    currentNodeId = null,
    availableIds = [],
    compact = false,
    interactive = false,
  } = options;

  const w = compact ? 220 : 760;
  const h = compact ? 480 : 520;
  const padX = compact ? 26 : 86;
  const padTop = compact ? 42 : 52;
  const padBot = compact ? 28 : 42;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBot;

  const pos = (node) => ({
    cx: padX + node.x * innerW,
    cy: padTop + node.y * innerH,
  });

  const visitedSet = new Set(visitedIds);
  const availSet = new Set(availableIds);

  // Draw edges first
  const edgeSvg = map.edges.map((e) => {
    const fromNode = map.nodeMap[e.from];
    const toNode = map.nodeMap[e.to];
    const a = pos(fromNode);
    const b = pos(toNode);
    const isTraversed = visitedSet.has(e.from) && (visitedSet.has(e.to) || e.to === currentNodeId);
    const isNextPath = e.from === currentNodeId && availSet.has(e.to);

    let cls = 'map-edge';
    let stroke = '#23425c';
    let sw = compact ? 2.4 : 3;
    if (isTraversed) {
      cls += ' map-edge-done';
      stroke = '#2ee6ff';
      sw = compact ? 3.5 : 4.5;
    } else if (isNextPath) {
      cls += ' map-edge-next';
      stroke = '#ffb43b';
      sw = compact ? 3.2 : 4;
    }
    return `<line class="${cls}" x1="${a.cx.toFixed(1)}" y1="${a.cy.toFixed(1)}" x2="${b.cx.toFixed(1)}" y2="${b.cy.toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
  }).join('');

  // Layer numbers on left side for full map
  let layerLabels = '';
  if (!compact) {
    for (let l = 0; l < map.layerCount; l++) {
      const y = padTop + (1 - l / (map.layerCount - 1)) * innerH;
      const lbl = l === map.layerCount - 1 ? 'BOSS' : `L${l + 1}`;
      layerLabels += `<text x="26" y="${(y + 5).toFixed(1)}" class="map-layer-lbl">${lbl}</text>`;
    }
  }

  // Draw nodes
  const nodeSvg = map.nodes.map((node) => {
    const { cx, cy } = pos(node);
    const meta = NODE_META[node.type] || NODE_META.combat;
    const isCurrent = node.id === currentNodeId;
    const isVisited = visitedSet.has(node.id);
    const isAvail = availSet.has(node.id);
    const isBoss = node.type === 'boss';

    const baseR = compact
      ? (isBoss ? 17 : isCurrent ? 11 : 8.5)
      : (isBoss ? 26 : 19);

    let fill = '#0b1926';
    let stroke = meta.color;
    let opacity = 1;

    if (isVisited && !isCurrent) {
      fill = '#153449';
      stroke = '#2ee6ff';
      opacity = 0.72;
    } else if (isCurrent) {
      fill = '#2ee6ff';
      stroke = '#ffffff';
    } else if (isAvail) {
      fill = '#132d42';
      stroke = '#ffb43b';
    } else if (isBoss) {
      fill = '#28151d';
      stroke = '#ffb43b';
    }

    const attrs = interactive && isAvail
      ? `data-map-node="${node.id}" class="map-node map-node-avail" role="button" tabindex="0"`
      : `class="map-node ${isCurrent ? 'map-node-current' : ''} ${isBoss ? 'map-node-boss' : ''}"`;

    let innerGlyph = '';
    if (isBoss) {
      const cw = compact ? 18 : 26;
      const ox = cx - cw / 2;
      const oy = cy - cw / 2 - 1;
      innerGlyph = `<g transform="translate(${ox.toFixed(1)}, ${oy.toFixed(1)}) scale(${(cw / 24).toFixed(2)})">
        <polygon points="2,18 4,7 9,12 12,4 15,12 20,7 22,18" fill="#ffb43b"/>
        <rect x="3" y="19" width="18" height="2.6" rx="1" fill="#ffb43b"/>
      </g>`;
    } else if (!compact) {
      const letter = node.type === 'combat' ? 'C' : node.type === 'elite' ? 'E' : node.type === 'shop' ? 'S' : 'R';
      innerGlyph = `<text x="${cx.toFixed(1)}" y="${(cy + 5.5).toFixed(1)}" text-anchor="middle" class="map-node-letter" fill="${isCurrent ? '#071018' : meta.color}">${letter}</text>`;
    } else if (isCurrent) {
      innerGlyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#071018"/>`;
    } else if (node.type === 'elite') {
      innerGlyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.2" fill="#ffb43b"/>`;
    } else if (node.type === 'shop') {
      innerGlyph = `<rect x="${(cx - 2.6).toFixed(1)}" y="${(cy - 2.6).toFixed(1)}" width="5.2" height="5.2" fill="#3ef2a8"/>`;
    } else if (node.type === 'rest') {
      innerGlyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.8" fill="#7ef9ff"/>`;
    }

    const pulseRing = (isCurrent || (interactive && isAvail))
      ? `<circle class="map-pulse-ring" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(baseR + (compact ? 6 : 7)).toFixed(1)}" fill="none" stroke="${isCurrent ? '#2ee6ff' : '#ffb43b'}" stroke-width="${compact ? 2.8 : 3}"/>`
      : '';

    const labelUnder = !compact
      ? `<text x="${cx.toFixed(1)}" y="${(cy + baseR + 15).toFixed(1)}" text-anchor="middle" class="map-node-sub">${isBoss ? 'CHOIR ENGINE' : meta.short}</text>`
      : '';

    return `<g ${attrs} opacity="${opacity}">
      ${pulseRing}
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${baseR}" fill="${fill}" stroke="${stroke}" stroke-width="${isBoss || isCurrent ? 3.2 : 2.4}"/>
      ${innerGlyph}
      ${labelUnder}
    </g>`;
  }).join('');

  return `<svg class="map-svg ${compact ? 'map-svg-compact' : 'map-svg-full'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-label="Signal Relay Map">
    ${layerLabels}
    ${edgeSvg}
    ${nodeSvg}
  </svg>`;
}
