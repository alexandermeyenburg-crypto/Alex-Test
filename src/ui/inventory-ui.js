import { itemDef } from '../items/items.js';
import { HOTBAR_SIZE, INVENTORY_SIZE } from '../items/inventory.js';
import { RECIPES } from '../items/crafting.js';

// Inventar-UI: Hotbar (immer sichtbar), Inventar-Panel mit 2×2-Crafting.
// Klick-Logik wie im Vorbild: Linksklick nimmt/legt ganze Stapel,
// Rechtsklick legt einzeln ab bzw. nimmt den halben Stapel.

export class InventoryUI {
  constructor(inventory, craftGrid, controls, canvas) {
    this.inventory = inventory;
    this.craft = craftGrid;
    this.controls = controls;
    this.canvas = canvas;
    this.isOpen = false;
    this.cursor = null; // { id, count } — Stapel „in der Hand"

    this.el = {
      screen: document.getElementById('inventory-screen'),
      hotbar: document.getElementById('hotbar'),
      hotbarLabel: document.getElementById('hotbar-label'),
      invMain: document.getElementById('inv-main'),
      invHotbar: document.getElementById('inv-hotbar'),
      craftGrid: document.getElementById('craft-grid'),
      craftResult: document.getElementById('craft-result'),
      recipeHint: document.getElementById('recipe-hint'),
      cursorStack: document.getElementById('cursor-stack'),
    };

    this.buildSlots();
    inventory.onChange = () => this.render();
    craftGrid.onChange = () => this.render();

    document.addEventListener('keydown', (e) => {
      if (this.isOpen && (e.code === 'KeyE' || e.code === 'Escape')) {
        e.preventDefault();
        this.close();
      }
    });
    document.addEventListener('mousemove', (e) => {
      if (this.isOpen) {
        this.el.cursorStack.style.left = e.clientX + 8 + 'px';
        this.el.cursorStack.style.top = e.clientY + 8 + 'px';
      }
    });

    this.el.craftResult.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (e.button === 0) this.clickResult();
    });

    this.render();
  }

  buildSlots() {
    const mkSlot = (parent, container, index) => {
      const div = document.createElement('div');
      div.className = 'slot';
      div.dataset.container = container;
      div.dataset.index = index;
      div.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (this.isOpen) this.clickSlot(container, index, e.button);
      });
      parent.appendChild(div);
      return div;
    };

    this.hotbarSlots = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const div = document.createElement('div');
      div.className = 'slot';
      this.el.hotbar.appendChild(div);
      this.hotbarSlots.push(div);
    }
    this.invHotbarSlots = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      this.invHotbarSlots.push(mkSlot(this.el.invHotbar, 'inv', i));
    }
    this.invMainSlots = [];
    for (let i = HOTBAR_SIZE; i < INVENTORY_SIZE; i++) {
      this.invMainSlots.push(mkSlot(this.el.invMain, 'inv', i));
    }
    this.craftSlots = [];
    for (let i = 0; i < 4; i++) {
      this.craftSlots.push(mkSlot(this.el.craftGrid, 'craft', i));
    }

    this.el.recipeHint.innerHTML =
      '<b>Rezepte (2×2, Anzahl = belegte Felder):</b><br>' +
      RECIPES.map((r) => '· ' + r.name).join('<br>');
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.controls.overlaySuppressed = true;
    document.exitPointerLock();
    this.controls.refreshOverlay();
    this.el.screen.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    // Items „in der Hand" zurück ins Inventar (kein Verlust)
    if (this.cursor) {
      const left = this.inventory.add(this.cursor.id, this.cursor.count);
      this.cursor = left > 0 ? { id: this.cursor.id, count: left } : null;
    }
    this.el.screen.classList.add('hidden');
    this.controls.overlaySuppressed = false;
    const p = this.canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => this.controls.refreshOverlay());
    this.controls.refreshOverlay();
  }

  // --- Klick-Logik ---

  slotArray(container) {
    return container === 'inv' ? this.inventory.slots : this.craft.slots;
  }

  notifyChanged(container) {
    if (container === 'inv') this.inventory.onChange();
    else this.craft.onChange();
  }

  clickSlot(container, index, button) {
    const slots = this.slotArray(container);
    const s = slots[index];

    if (button === 0) {
      if (!this.cursor && s) {
        this.cursor = s;
        slots[index] = null;
      } else if (this.cursor && !s) {
        slots[index] = this.cursor;
        this.cursor = null;
      } else if (this.cursor && s) {
        if (s.id === this.cursor.id) {
          const max = itemDef(s.id).maxStack;
          const move = Math.min(this.cursor.count, max - s.count);
          s.count += move;
          this.cursor.count -= move;
          if (this.cursor.count === 0) this.cursor = null;
        } else {
          const tmp = slots[index];
          slots[index] = this.cursor;
          this.cursor = tmp;
        }
      }
    } else if (button === 2) {
      if (this.cursor) {
        const max = itemDef(this.cursor.id).maxStack;
        if (!s) {
          slots[index] = { id: this.cursor.id, count: 1 };
          this.cursor.count -= 1;
        } else if (s.id === this.cursor.id && s.count < max) {
          s.count += 1;
          this.cursor.count -= 1;
        }
        if (this.cursor.count === 0) this.cursor = null;
      } else if (s) {
        const half = Math.ceil(s.count / 2);
        this.cursor = { id: s.id, count: half };
        s.count -= half;
        if (s.count === 0) slots[index] = null;
      }
    }
    this.notifyChanged(container);
  }

  clickResult() {
    const recipe = this.craft.match();
    if (!recipe) return;
    const out = recipe.output;
    if (this.cursor) {
      if (this.cursor.id !== out.id) return;
      if (this.cursor.count + out.count > itemDef(out.id).maxStack) return;
    }
    const crafted = this.craft.craft();
    if (!crafted) return;
    if (this.cursor) this.cursor.count += crafted.count;
    else this.cursor = crafted;
    this.render();
  }

  // --- Rendering ---

  renderSlot(div, stack, selected = false) {
    div.classList.toggle('selected', selected);
    div.innerHTML = '';
    if (!stack) {
      div.title = '';
      return;
    }
    const def = itemDef(stack.id);
    const chip = document.createElement('div');
    chip.className = 'item-chip';
    chip.style.background = def.icon;
    div.appendChild(chip);
    if (stack.count > 1) {
      const count = document.createElement('span');
      count.className = 'item-count';
      count.textContent = stack.count;
      div.appendChild(count);
    }
    div.title = def.name;
  }

  render() {
    const inv = this.inventory;
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      this.renderSlot(this.hotbarSlots[i], inv.slots[i], i === inv.selected);
      this.renderSlot(this.invHotbarSlots[i], inv.slots[i], i === inv.selected);
    }
    for (let i = HOTBAR_SIZE; i < INVENTORY_SIZE; i++) {
      this.renderSlot(this.invMainSlots[i - HOTBAR_SIZE], inv.slots[i]);
    }
    for (let i = 0; i < 4; i++) {
      this.renderSlot(this.craftSlots[i], this.craft.slots[i]);
    }

    const recipe = this.craft.match();
    this.renderSlot(
      this.el.craftResult,
      recipe ? { id: recipe.output.id, count: recipe.output.count } : null
    );
    this.el.craftResult.classList.toggle('craftable', !!recipe);

    const sel = inv.selectedSlot();
    this.el.hotbarLabel.textContent = sel ? itemDef(sel.id).name : '';

    // Cursor-Stapel
    this.renderSlot(this.el.cursorStack, this.cursor);
    this.el.cursorStack.style.display = this.cursor ? 'block' : 'none';
  }
}
