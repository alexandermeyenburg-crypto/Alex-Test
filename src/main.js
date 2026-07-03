import { createRenderer, createScene, createCamera, handleResize } from './core/scene.js';
import { Controls } from './player/controls.js';
import { Player } from './player/player.js';
import { DebugOverlay } from './ui/debug.js';
import { World, RENDER_DISTANCE, CHUNK_X } from './world/world.js';
import { BlockInteraction } from './player/interaction.js';

const container = document.getElementById('app');
const lockOverlay = document.getElementById('lock-overlay');
const debugElement = document.getElementById('debug-overlay');

const renderer = createRenderer(container);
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

// Test-Hooks (für automatisierte Verifikation; im Spiel ohne Wirkung)
window.__game = { world, player, camera, controls, interaction };

// Nebel passend zur Render-Distanz, damit die Weltkante nicht sichtbar ist
const viewRange = RENDER_DISTANCE * CHUNK_X;
scene.fog.near = viewRange * 0.55;
scene.fog.far = viewRange * 0.95;

// Startbereich synchron generieren, dann Spieler auf der Oberfläche spawnen
world.pregenerate(0, 0);
player.spawnAt(0.5, 0.5);

debug.extra = () => {
  const s = world.stats();
  return `\nSeed: ${seed}\nChunks: ${s.meshed} gemesht / ${s.total} geladen / ${s.queued} in Queue`;
};

const MAX_DT = 0.05; // verhindert Physik-Sprünge nach Tab-Wechsel

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  if (controls.isLocked) {
    player.update(dt);
  }
  player.applyToCamera(camera);
  interaction.update();
  world.update(player.position);

  debug.update(dt, player);
  controls.endFrame();

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
