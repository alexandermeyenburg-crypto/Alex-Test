import { createRenderer, createScene, createCamera, handleResize } from './core/scene.js';
import { Controls } from './player/controls.js';
import { Player, PLAYER_MAX_HP } from './player/player.js';
import { DebugOverlay } from './ui/debug.js';
import { World, RENDER_DISTANCE, CHUNK_X } from './world/world.js';
import { BlockInteraction } from './player/interaction.js';
import { Inventory, HOTBAR_SIZE } from './items/inventory.js';
import { CraftingGrid } from './items/crafting.js';
import { ITEM, ITEM_DEFS, itemDef, dropForBlock } from './items/items.js';
import { InventoryUI } from './ui/inventory-ui.js';
import { WeaponController, GUN_LAYER } from './combat/weapon.js';
import { registerDamageable, unregisterDamageable } from './combat/damageable.js';
import { EnemySpawner } from './enemies/spawner.js';

const container = document.getElementById('app');
const lockOverlay = document.getElementById('lock-overlay');
const debugElement = document.getElementById('debug-overlay');

const renderer = createRenderer(container);
renderer.autoClear = false; // manuelles Clearing für den Waffen-Render-Pass
const scene = createScene();
const camera = createCamera();
handleResize(renderer, camera);

// Seed aus URL (?seed=123), sonst fester Standard-Seed → reproduzierbare Welt
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '1337', 10) || 1337;

const world = new World(scene, seed);
const controls = new Controls(renderer.domElement, lockOverlay);
const player = new Player(controls, world);
const interaction = new BlockInteraction(world, camera, player, controls, scene);
const debug = new DebugOverlay(debugElement);

// --- Inventar & Crafting ---
const inventory = new Inventory();
const craftGrid = new CraftingGrid();
const inventoryUI = new InventoryUI(
  inventory,
  craftGrid,
  controls,
  renderer.domElement
);

// --- Statistiken für die Sterbeanzeige ---
const stats = { mined: 0, placed: 0, start: performance.now() };

function resetStats() {
  stats.mined = 0;
  stats.placed = 0;
  stats.start = performance.now();
  spawner.kills = 0;
}

// Abgebaute Blöcke landen im Inventar; gesetzt wird das gewählte Hotbar-Item.
// Im Kreativmodus: kein Drop, kein Verbrauch.
interaction.onBreak = (blockId) => {
  stats.mined++;
  if (player.creative) return;
  const drop = dropForBlock(blockId);
  if (drop !== null) inventory.add(drop, 1);
};
interaction.getPlaceBlock = () => {
  const s = inventory.selectedSlot();
  if (!s) return null;
  return itemDef(s.id).blockId ?? null;
};
interaction.onPlace = () => {
  if (player.creative) {
    stats.placed++;
    return true;
  }
  const ok = inventory.takeFromSlot(inventory.selected, 1) === 1;
  if (ok) stats.placed++;
  return ok;
};

// --- Kreativmodus (Taste C): alle Blöcke, kein Verbrauch, Fliegen ---
const modeBadge = document.getElementById('mode-badge');
let survivalSlots = null; // Überlebens-Inventar bleibt beim Wechsel erhalten

function setCreative(on) {
  if (on === player.creative) return;
  player.creative = on;
  if (on) {
    survivalSlots = inventory.slots.map((s) => (s ? { ...s } : null));
    inventory.slots.fill(null);
    const blockItems = Object.keys(ITEM_DEFS)
      .map(Number)
      .filter((id) => ITEM_DEFS[id].blockId !== undefined);
    blockItems.forEach((id, i) => {
      inventory.slots[i] = { id, count: 64 };
    });
    inventory.slots[blockItems.length] = { id: ITEM.PISTOL, count: 1 };
    inventory.slots[blockItems.length + 1] = { id: ITEM.BULLET, count: 64 };
  } else {
    inventory.slots = survivalSlots ?? new Array(inventory.slots.length).fill(null);
    survivalSlots = null;
  }
  modeBadge.classList.toggle('hidden', !on);
  inventory.onChange();
}

// --- Waffe (Pistole aus dem Crafting) ---
scene.add(camera); // Kamera muss in der Szene sein, damit das Waffenmodell rendert
const weapon = new WeaponController(
  camera,
  scene,
  world,
  inventory,
  controls,
  document.getElementById('ammo-display')
);

// --- Gegner, Lebensanzeige, Game-Over ---
const spawner = new EnemySpawner(world, scene, player);

const healthFill = document.getElementById('health-fill');
const healthText = document.getElementById('health-text');
const damageFlash = document.getElementById('damage-flash');
const gameoverScreen = document.getElementById('gameover-screen');

function updateHealthUI() {
  healthFill.style.width = (player.hp / PLAYER_MAX_HP) * 100 + '%';
  healthText.textContent = `${player.hp} HP`;
}
updateHealthUI();

player.onDamage = (amount) => {
  updateHealthUI();
  if (amount > 0) {
    damageFlash.classList.add('active');
    setTimeout(() => damageFlash.classList.remove('active'), 120);
  }
};

player.onDeath = () => {
  const secs = Math.floor((performance.now() - stats.start) / 1000);
  document.getElementById('stat-time').textContent =
    `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  document.getElementById('stat-kills').textContent = spawner.kills;
  document.getElementById('stat-mined').textContent = stats.mined;
  document.getElementById('stat-placed').textContent = stats.placed;
  gameoverScreen.classList.remove('hidden');
  controls.overlaySuppressed = true;
  controls.deactivate();
  controls.refreshOverlay();
};

document.getElementById('respawn-button').addEventListener('click', () => {
  spawner.despawnAll(); // fairer Neustart: keine Gegner am Spawn
  player.respawn();
  resetStats();
  gameoverScreen.classList.add('hidden');
  controls.overlaySuppressed = false;
  controls.activate();
  controls.refreshOverlay();
});

// Mausrad wechselt den Hotbar-Slot
document.addEventListener('wheel', (e) => {
  if (!controls.isActive()) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  inventory.select(
    (inventory.selected + dir + HOTBAR_SIZE) % HOTBAR_SIZE
  );
});

// Test-Hooks (für automatisierte Verifikation; im Spiel ohne Wirkung)
window.__game = {
  world, player, camera, controls, interaction,
  inventory, craftGrid, inventoryUI, weapon, spawner,
  combat: { registerDamageable, unregisterDamageable },
};

// Nebel passend zur Render-Distanz, damit die Weltkante nicht sichtbar ist
const viewRange = RENDER_DISTANCE * CHUNK_X;
scene.fog.near = viewRange * 0.55;
scene.fog.far = viewRange * 0.95;

// Startbereich synchron generieren, dann Spieler auf der Oberfläche spawnen
world.pregenerate(0, 0);
player.spawnAt(0.5, 0.5);

debug.extra = () => {
  const s = world.stats();
  return (
    `\nSeed: ${seed}\nChunks: ${s.meshed} gemesht / ${s.total} geladen / ${s.queued} in Queue` +
    `\nGegner: ${spawner.enemies.size} aktiv / ${spawner.kills} besiegt`
  );
};

const MAX_DT = 0.05; // verhindert Physik-Sprünge nach Tab-Wechsel

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  if (controls.isActive()) {
    if (controls.wasPressed('KeyE')) inventoryUI.open();
    if (controls.wasPressed('KeyC')) setCreative(!player.creative);
    for (let i = 1; i <= HOTBAR_SIZE; i++) {
      if (controls.wasPressed('Digit' + i)) inventory.select(i - 1);
    }
    player.update(dt);
  }
  player.applyToCamera(camera);

  // Mit Waffe in der Hand ist die Block-Interaktion aus (Linksklick schießt)
  interaction.enabled = !weapon.isEquipped();
  interaction.update(dt);
  weapon.update(dt);
  // Gegner pausieren, wenn das Spiel nicht aktiv ist (Menü/Inventar offen)
  if (controls.isActive()) spawner.update(dt);
  world.update(player.position);

  debug.update(dt, player);
  controls.endFrame();

  // Zwei Render-Pässe: Welt, dann Waffe mit frischem Tiefenpuffer
  // (Waffenmodell clippt dadurch nie in Wände). Im Waffen-Pass muss der
  // Himmel (scene.background) AUS sein, sonst übermalt er die ganze Welt.
  renderer.clear();
  camera.layers.set(0);
  renderer.render(scene, camera);
  renderer.clearDepth();
  const sky = scene.background;
  scene.background = null;
  camera.layers.set(GUN_LAYER);
  renderer.render(scene, camera);
  scene.background = sky;
  camera.layers.set(0);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
