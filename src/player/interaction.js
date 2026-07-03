import * as THREE from 'three';
import { raycastVoxel } from './raycast.js';
import { BLOCK } from '../world/blocks.js';
import { PLAYER_HALF_WIDTH, PLAYER_HEIGHT } from './physics.js';

// Bauen & Abbauen: Raycast von der Kameramitte, Block-Highlight,
// Linksklick = abbauen, Rechtsklick = setzen (an der getroffenen Fläche).

export const REACH = 5;

export class BlockInteraction {
  constructor(world, camera, player, controls, scene) {
    this.world = world;
    this.camera = camera;
    this.player = player;
    this.controls = controls;
    this.target = null; // aktuelles Raycast-Ergebnis
    this.enabled = true; // UI (Inventar) kann Interaktion pausieren

    // Hooks für spätere Phasen (Inventar bestimmt Block, sammelt Abgebautes)
    this.getPlaceBlock = () => BLOCK.DIRT;
    this.onBreak = () => {};
    this.onPlace = () => true; // false → Setzen abgelehnt (z. B. kein Material)

    // Highlight: Kanten-Box, minimal größer als der Block gegen Z-Fighting
    const box = new THREE.BoxGeometry(1.002, 1.002, 1.002);
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0x111111 })
    );
    box.dispose();
    this.highlight.visible = false;
    scene.add(this.highlight);

    this.direction = new THREE.Vector3();

    document.addEventListener('mousedown', (e) => {
      if (!this.controls.isActive() || !this.enabled) return;
      if (e.button === 0) this.breakBlock();
      else if (e.button === 2) this.placeBlock();
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  update() {
    if (!this.controls.isActive() || !this.enabled) {
      this.target = null;
      this.highlight.visible = false;
      return;
    }
    this.camera.getWorldDirection(this.direction);
    this.target = raycastVoxel(
      this.world,
      this.camera.position,
      this.direction,
      REACH
    );
    if (this.target) {
      this.highlight.position.set(
        this.target.x + 0.5,
        this.target.y + 0.5,
        this.target.z + 0.5
      );
      this.highlight.visible = true;
    } else {
      this.highlight.visible = false;
    }
  }

  breakBlock() {
    if (!this.target) return;
    const { x, y, z } = this.target;
    const id = this.world.getBlock(x, y, z);
    if (id === BLOCK.AIR) return;
    this.world.setBlock(x, y, z, BLOCK.AIR);
    this.onBreak(id);
  }

  placeBlock() {
    if (!this.target) return;
    const id = this.getPlaceBlock();
    if (id === BLOCK.AIR || id == null) return;
    // Zielzelle: Nachbar der getroffenen Fläche
    const x = this.target.x + this.target.nx;
    const y = this.target.y + this.target.ny;
    const z = this.target.z + this.target.nz;
    if (this.target.nx === 0 && this.target.ny === 0 && this.target.nz === 0) {
      return; // Kamera steckt im Block — keine sinnvolle Fläche
    }
    if (this.world.getBlock(x, y, z) !== BLOCK.AIR) return;
    if (this.intersectsPlayer(x, y, z)) return;
    if (this.onPlace(id) === false) return;
    this.world.setBlock(x, y, z, id);
  }

  // Verhindert, dass man einen Block in den eigenen Körper setzt
  intersectsPlayer(bx, by, bz) {
    const p = this.player.position;
    return (
      bx + 1 > p.x - PLAYER_HALF_WIDTH &&
      bx < p.x + PLAYER_HALF_WIDTH &&
      by + 1 > p.y &&
      by < p.y + PLAYER_HEIGHT &&
      bz + 1 > p.z - PLAYER_HALF_WIDTH &&
      bz < p.z + PLAYER_HALF_WIDTH
    );
  }
}
