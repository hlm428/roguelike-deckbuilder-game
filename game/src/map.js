import { MAP_LAYERS } from './config.js';

const LAYER_TEMPLATES = [
  ['combat', 'combat', 'combat'],
  ['combat', 'shop', 'combat', 'rest'],
  ['combat', 'elite', 'combat', 'rest'],
  ['shop', 'combat', 'elite', 'combat'],
  ['rest', 'combat', 'combat', 'shop'],
  ['elite', 'combat', 'rest', 'combat'],
  ['rest', 'shop', 'rest'],
  ['boss'],
];

/**
 * Generates a 1-floor, 8-layer branching DAG map ending in the Layer 7 Boss Crown.
 */
export function generateMap(rng) {
  const layers = [];
  const nodes = [];
  const nodeMap = {};

  for (let layerIdx = 0; layerIdx < MAP_LAYERS; layerIdx++) {
    const template = LAYER_TEMPLATES[layerIdx].slice();
    const types = layerIdx === 0 || layerIdx === MAP_LAYERS - 1
      ? template
      : rng.shuffle(template);

    const count = types.length;
    const layerNodes = [];
    for (let col = 0; col < count; col++) {
      const id = `L${layerIdx}C${col}`;
      const x = count === 1
        ? 0.5
        : 0.14 + (col / (count - 1)) * 0.72;
      const y = 1 - (layerIdx / (MAP_LAYERS - 1));
      const node = {
        id,
        layer: layerIdx,
        col,
        type: types[col],
        x,
        y,
        next: [],
        prev: [],
      };
      layerNodes.push(node);
      nodes.push(node);
      nodeMap[id] = node;
    }
    layers.push(layerNodes);
  }

  // Connect layer L -> layer L+1 without ugly crossings, ensuring full reachability
  for (let l = 0; l < MAP_LAYERS - 1; l++) {
    const cur = layers[l];
    const nxt = layers[l + 1];

    if (nxt.length === 1) {
      for (const n of cur) {
        linkNodes(n, nxt[0]);
      }
      continue;
    }

    for (let i = 0; i < cur.length; i++) {
      const src = cur[i];
      const scaled = (i / Math.max(1, cur.length - 1)) * (nxt.length - 1);
      const primaryIdx = Math.round(scaled);
      linkNodes(src, nxt[primaryIdx]);

      // Add a branching edge to an adjacent column for tactical pathing
      const candidates = [];
      if (primaryIdx - 1 >= 0) candidates.push(primaryIdx - 1);
      if (primaryIdx + 1 < nxt.length) candidates.push(primaryIdx + 1);
      if (candidates.length > 0 && rng.next() < 0.72) {
        const branchIdx = rng.pick(candidates);
        linkNodes(src, nxt[branchIdx]);
      }
    }

    // Guarantee every node in next layer has at least one incoming connection
    for (let j = 0; j < nxt.length; j++) {
      const dst = nxt[j];
      if (dst.prev.length === 0) {
        const nearestIdx = Math.round((j / Math.max(1, nxt.length - 1)) * (cur.length - 1));
        linkNodes(cur[nearestIdx], dst);
      }
    }
  }

  const edges = [];
  for (const n of nodes) {
    for (const targetId of n.next) {
      edges.push({ from: n.id, to: targetId });
    }
  }

  return {
    layerCount: MAP_LAYERS,
    layers,
    nodes,
    nodeMap,
    edges,
  };
}

function linkNodes(a, b) {
  if (!a.next.includes(b.id)) a.next.push(b.id);
  if (!b.prev.includes(a.id)) b.prev.push(a.id);
}

export function getNodeById(map, id) {
  return (map && map.nodeMap && map.nodeMap[id]) || null;
}

export function getAvailableNodeIds(map, visitedIds, currentNodeId) {
  if (!map) return [];
  if (!currentNodeId) {
    return map.layers[0].map((n) => n.id);
  }
  const current = getNodeById(map, currentNodeId);
  if (!current) return [];
  return current.next.filter((id) => !visitedIds.includes(id));
}
