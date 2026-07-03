import { ITEM } from './items.js';

// Crafting: 2×2-Grid, formlos (shapeless). Ein Rezept beschreibt, wie viele
// Grid-Slots mit welchem Item belegt sein müssen; pro Craft wird aus jedem
// belegten Slot genau 1 Stück verbraucht.

export const RECIPES = [
  {
    name: '4 Stein → 4 Steinziegel',
    inputs: { [ITEM.STONE]: 4 },
    output: { id: ITEM.STONE_BRICKS, count: 4 },
  },
  {
    name: '2 Eisenerz → 1 Eisenbarren',
    inputs: { [ITEM.IRON_ORE]: 2 },
    output: { id: ITEM.IRON_INGOT, count: 1 },
  },
  {
    name: '3 Eisenbarren + 1 Stein → Pistole',
    inputs: { [ITEM.IRON_INGOT]: 3, [ITEM.STONE]: 1 },
    output: { id: ITEM.PISTOL, count: 1 },
  },
  {
    name: '1 Eisenbarren → 8 Patronen',
    inputs: { [ITEM.IRON_INGOT]: 1 },
    output: { id: ITEM.BULLET, count: 8 },
  },
  {
    name: '1 Gras → 1 Erde',
    inputs: { [ITEM.GRASS]: 1 },
    output: { id: ITEM.DIRT, count: 1 },
  },
];

export class CraftingGrid {
  constructor(size = 4) {
    this.slots = new Array(size).fill(null);
    this.onChange = () => {};
  }

  /** Belegungs-Zählung: itemId → Anzahl belegter Slots */
  occupancy() {
    const counts = {};
    for (const s of this.slots) {
      if (s) counts[s.id] = (counts[s.id] || 0) + 1;
    }
    return counts;
  }

  /** Passendes Rezept für die aktuelle Belegung (exakte Übereinstimmung) */
  match() {
    const occ = this.occupancy();
    const keys = Object.keys(occ);
    if (keys.length === 0) return null;
    for (const recipe of RECIPES) {
      const rKeys = Object.keys(recipe.inputs);
      if (rKeys.length !== keys.length) continue;
      if (rKeys.every((k) => occ[k] === recipe.inputs[k])) return recipe;
    }
    return null;
  }

  /**
   * Führt das aktuell passende Rezept einmal aus: verbraucht 1 Stück aus
   * jedem belegten Slot. @returns Output {id, count} oder null.
   */
  craft() {
    const recipe = this.match();
    if (!recipe) return null;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s) {
        s.count -= 1;
        if (s.count === 0) this.slots[i] = null;
      }
    }
    this.onChange();
    return { ...recipe.output };
  }

  totalItems() {
    let n = 0;
    for (const s of this.slots) if (s) n += s.count;
    return n;
  }
}
