import * as THREE from 'three';
import { createRenderer, createScene, createCamera, handleResize } from './core/scene.js';
import { Controls } from './player/controls.js';
import { Player } from './player/player.js';
import { DebugOverlay } from './ui/debug.js';

const container = document.getElementById('app');
const lockOverlay = document.getElementById('lock-overlay');
const debugElement = document.getElementById('debug-overlay');

const renderer = createRenderer(container);
const scene = createScene();
const camera = createCamera();
handleResize(renderer, camera);

const controls = new Controls(renderer.domElement, lockOverlay);
const player = new Player(controls);
const debug = new DebugOverlay(debugElement);

// --- Phase-1-Testszene: Boden + ein Test-Würfel ---

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshLambertMaterial({ color: 0x567d46 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const grid = new THREE.GridHelper(200, 200, 0x000000, 0x33502c);
grid.position.y = 0.01;
scene.add(grid);

const testCube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshLambertMaterial({ color: 0xb5651d })
);
testCube.position.set(0, 0.5, 0);
scene.add(testCube);

// --- Render-Loop mit festem Physik-Schritt-Limit ---

const MAX_DT = 0.05; // verhindert Physik-Sprünge nach Tab-Wechsel

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  if (controls.isLocked) {
    player.update(dt);
  }
  player.applyToCamera(camera);

  debug.update(dt, player);
  controls.endFrame();

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
