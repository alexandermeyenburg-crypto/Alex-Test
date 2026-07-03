// Block-Registry: IDs, Namen und Farben (pro Seite: oben/seitlich/unten).
// ID 0 ist immer Luft. Farben als [r, g, b] in 0..1 für Vertex-Colors.

export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  STONE_BRICKS: 4,
  IRON_ORE: 5,
};

export const BLOCK_DEFS = {
  [BLOCK.AIR]: { name: 'Luft', solid: false },
  [BLOCK.GRASS]: {
    name: 'Gras',
    solid: true,
    colors: {
      top: [0.41, 0.68, 0.29],
      side: [0.47, 0.53, 0.29],
      bottom: [0.52, 0.38, 0.26],
    },
  },
  [BLOCK.DIRT]: {
    name: 'Erde',
    solid: true,
    colors: {
      top: [0.52, 0.38, 0.26],
      side: [0.5, 0.36, 0.25],
      bottom: [0.48, 0.34, 0.24],
    },
  },
  [BLOCK.STONE]: {
    name: 'Stein',
    solid: true,
    colors: {
      top: [0.58, 0.58, 0.6],
      side: [0.55, 0.55, 0.57],
      bottom: [0.52, 0.52, 0.54],
    },
  },
  [BLOCK.STONE_BRICKS]: {
    name: 'Steinziegel',
    solid: true,
    colors: {
      top: [0.64, 0.65, 0.7],
      side: [0.6, 0.61, 0.67],
      bottom: [0.56, 0.57, 0.62],
    },
  },
  [BLOCK.IRON_ORE]: {
    name: 'Eisenerz',
    solid: true,
    colors: {
      top: [0.68, 0.6, 0.5],
      side: [0.65, 0.57, 0.47],
      bottom: [0.6, 0.53, 0.44],
    },
  },
};

export function isSolidId(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.solid : false;
}

// Farbwahl je Flächennormale: dy > 0 → oben, dy < 0 → unten, sonst Seite
export function faceColor(id, dir, axis) {
  const c = BLOCK_DEFS[id].colors;
  if (axis === 1) return dir > 0 ? c.top : c.bottom;
  return c.side;
}
