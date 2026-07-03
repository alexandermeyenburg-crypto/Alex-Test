import { itemDef } from './items.js';

// Inventar: 36 Slots (0–8 Hotbar, 9–35 Hauptinventar).
// Ein Slot ist null oder { id, count }. Alle Mutationen laufen über diese
// Klasse, damit kein Item verloren geht oder dupliziert wird.

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 36;

export class Inventory {
  constructor() {
    this.slots = new Array(INVENTORY_SIZE).fill(null);
    this.selected = 0; // Hotbar-Index 0–8
    this.onChange = () => {};
  }

  slot(i) {
    return this.slots[i];
  }

  selectedSlot() {
    return this.slots[this.selected];
  }

  select(i) {
    if (i >= 0 && i < HOTBAR_SIZE && i !== this.selected) {
      this.selected = i;
      this.onChange();
    }
  }

  /**
   * Fügt Items hinzu: erst vorhandene Stapel auffüllen, dann leere Slots
   * (Hotbar zuerst). @returns nicht unterbringbare Restmenge.
   */
  add(id, count = 1) {
    const def = itemDef(id);
    if (!def || count <= 0) return count;
    let left = count;

    for (let i = 0; i < INVENTORY_SIZE && left > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id && s.count < def.maxStack) {
        const take = Math.min(def.maxStack - s.count, left);
        s.count += take;
        left -= take;
      }
    }
    for (let i = 0; i < INVENTORY_SIZE && left > 0; i++) {
      if (this.slots[i] === null) {
        const take = Math.min(def.maxStack, left);
        this.slots[i] = { id, count: take };
        left -= take;
      }
    }
    if (left !== count) this.onChange();
    return left;
  }

  /** Entfernt `count` Stück aus einem konkreten Slot. @returns wirklich entfernt */
  takeFromSlot(i, count = 1) {
    const s = this.slots[i];
    if (!s) return 0;
    const take = Math.min(s.count, count);
    s.count -= take;
    if (s.count === 0) this.slots[i] = null;
    if (take > 0) this.onChange();
    return take;
  }

  /** Gesamtanzahl eines Items über alle Slots */
  countOf(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.count;
    return n;
  }

  /** Entfernt `count` Stück von `id`, egal aus welchen Slots. @returns Erfolg */
  consume(id, count) {
    if (this.countOf(id) < count) return false;
    let left = count;
    for (let i = 0; i < INVENTORY_SIZE && left > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const take = Math.min(s.count, left);
        s.count -= take;
        left -= take;
        if (s.count === 0) this.slots[i] = null;
      }
    }
    this.onChange();
    return true;
  }

  /** Summe aller Items (für Zustands-Checks in Tests) */
  totalItems() {
    let n = 0;
    for (const s of this.slots) if (s) n += s.count;
    return n;
  }
}
