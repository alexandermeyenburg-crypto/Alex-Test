import { BLOCK, BLOCK_DEFS } from '../world/blocks.js';

// Item-Registry. Platzierbare Block-Items teilen sich die ID mit dem Block
// (1–99), reine Items beginnen bei 101. `icon` ist die Anzeigefarbe im UI.

export const ITEM = {
  GRASS: BLOCK.GRASS,
  DIRT: BLOCK.DIRT,
  STONE: BLOCK.STONE,
  STONE_BRICKS: BLOCK.STONE_BRICKS,
  IRON_ORE: BLOCK.IRON_ORE,
  IRON_INGOT: 101,
  PISTOL: 102,
  BULLET: 103,
};

function blockItem(blockId, icon) {
  return {
    name: BLOCK_DEFS[blockId].name,
    maxStack: 64,
    blockId,
    icon,
  };
}

export const ITEM_DEFS = {
  [ITEM.GRASS]: blockItem(BLOCK.GRASS, '#69ae4a'),
  [ITEM.DIRT]: blockItem(BLOCK.DIRT, '#856142'),
  [ITEM.STONE]: blockItem(BLOCK.STONE, '#8c8c91'),
  [ITEM.STONE_BRICKS]: blockItem(BLOCK.STONE_BRICKS, '#a3a6b3'),
  [ITEM.IRON_ORE]: blockItem(BLOCK.IRON_ORE, '#ad9980'),
  [ITEM.IRON_INGOT]: { name: 'Eisenbarren', maxStack: 64, icon: '#d8d8e0' },
  [ITEM.PISTOL]: { name: 'Pistole', maxStack: 1, icon: '#3a3a44' },
  [ITEM.BULLET]: { name: 'Patrone', maxStack: 64, icon: '#c9a227' },
};

export function itemDef(id) {
  return ITEM_DEFS[id];
}

// Welches Item lässt ein abgebauter Block fallen? (Blöcke droppen sich selbst)
export function dropForBlock(blockId) {
  return ITEM_DEFS[blockId] ? blockId : null;
}
