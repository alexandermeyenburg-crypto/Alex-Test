import * as THREE from 'three';

// Erstellt Renderer, Szene, Kamera und Beleuchtung.
// Alle Rendering-Grundlagen leben hier, damit main.js schlank bleibt.

export const SKY_COLOR = 0x87ceeb;
export const FOG_NEAR = 60;
export const FOG_FAR = 140;

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);
  return renderer;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);

  const ambient = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff4e0, 1.2);
  sun.position.set(0.5, 1, 0.3).normalize();
  scene.add(sun);

  // Gegenlicht, damit sonnenabgewandte Flächen nicht absaufen
  const fill = new THREE.DirectionalLight(0xdde8ff, 0.35);
  fill.position.set(-0.5, 0.4, -0.4).normalize();
  scene.add(fill);

  // Lichter auch auf Layer 1 (Waffen-Render-Pass) aktiv
  for (const light of [ambient, sun, fill]) light.layers.enable(1);

  return scene;
}

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    600
  );
  return camera;
}

export function handleResize(renderer, camera) {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}
