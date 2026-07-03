import * as THREE from 'three';
import { raycastVoxel } from './raycast.js';
import { BLOCK } from '../world/blocks.js';
import { PLAYER_HALF_WIDTH, PLAYER_HEIGHT } from './physics.js';
import { raycastDamageables, damageables } from '../combat/damageable.js';

// Interaktion mit der Welt:
// - Linksklick: Nahkampf-Schlag, wenn ein Gegner näher ist als der Zielblock,
//   sonst Block abbauen. Gedrückt halten wiederholt die Aktion.
// - Rechtsklick: Block setzen (an der getroffenen Fläche), halten wiederholt.
// - Geist-Vorschau zeigt an, WO der Block landet (rot = ungültig).

export const REACH = 5;
const MELEE_REACH = 3.2;
const MELEE_DAMAGE = 15;
const MELEE_COOLDOWN = 0.4;
const REPEAT_FIRST = 0.3; // Verzögerung vor der ersten Wiederholung
const REPEAT_INTERVAL = 0.22;

export class BlockInteraction {
  constructor(world, camera, player, controls, scene) {
    this.world = world;
    this.camera = camera;
    this.player = player;
    this.controls = controls;
    this.target = null; // aktuelles Raycast-Ergebnis
    this.enabled = true; // Waffe/UI kann Interaktion pausieren
    this.meleeCooldown = 0;
    this.holdButton = -1; // gedrückte Maustaste für Wiederholung
    this.repeatTimer = 0;

    // Hooks für Inventar/Spielmodus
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

    // Geist-Vorschau: halbtransparenter Block an der Setz-Position.
    // Leicht verkleinert, damit er nicht mit Nachbarflächen flimmert.
    this.ghostValidMat = new THREE.MeshBasicMaterial({
      color: 0xbfffbf,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.ghostInvalidMat = new THREE.MeshBasicMaterial({
      color: 0xff5544,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.96, 0.96),
      this.ghostValidMat
    );
    this.ghost.visible = false;
    scene.add(this.ghost);

    this.direction = new THREE.Vector3();

    document.addEventListener('mousedown', (e) => {
      if (!this.controls.isActive() || !this.enabled) return;
      if (e.button !== 0 && e.button !== 2) return;
      this.holdButton = e.button;
      this.repeatTimer = REPEAT_FIRST;
      if (e.button === 0) this.primaryAction();
      else this.placeBlock();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === this.holdButton) this.holdButton = -1;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  update(dt) {
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    if (!this.controls.isActive() || !this.enabled) {
      this.target = null;
      this.highlight.visible = false;
      this.ghost.visible = false;
      this.holdButton = -1;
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

    this.updateGhost();

    // Gedrückt halten: Aktion wiederholen
    if (this.holdButton >= 0) {
      this.repeatTimer -= dt;
      if (this.repeatTimer <= 0) {
        this.repeatTimer = REPEAT_INTERVAL;
        if (this.holdButton === 0) this.primaryAction();
        else this.placeBlock();
      }
    }
  }

  // Vorschau der Setz-Position (nur mit platzierbarem Item in der Hand)
  updateGhost() {
    const id = this.getPlaceBlock();
    const t = this.target;
    if (
      id == null ||
      id === BLOCK.AIR ||
      !t ||
      (t.nx === 0 && t.ny === 0 && t.nz === 0)
    ) {
      this.ghost.visible = false;
      return;
    }
    const x = t.x + t.nx;
    const y = t.y + t.ny;
    const z = t.z + t.nz;
    const valid =
      this.world.getBlock(x, y, z) === BLOCK.AIR &&
      !this.intersectsPlayer(x, y, z) &&
      !this.intersectsDamageable(x, y, z);
    this.ghost.material = valid ? this.ghostValidMat : this.ghostInvalidMat;
    this.ghost.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.ghost.visible = true;
  }

  // Linksklick: Gegner schlagen, wenn er näher ist als der Zielblock
  primaryAction() {
    if (this.meleeCooldown <= 0) {
      this.camera.getWorldDirection(this.direction);
      const hit = raycastDamageables(
        this.camera.position,
        this.direction,
        MELEE_REACH
      );
      if (hit && (!this.target || hit.dist < this.target.dist)) {
        this.meleeCooldown = MELEE_COOLDOWN;
        hit.target.takeDamage(MELEE_DAMAGE, hit.point);
        if (typeof hit.target.applyKnockback === 'function') {
          hit.target.applyKnockback(this.direction.x, this.direction.z);
        }
        return;
      }
    }
    this.breakBlock();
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
    if (this.intersectsDamageable(x, y, z)) return; // nicht IN Gegner bauen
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

  // Verhindert, dass man einen Block in einen Gegner setzt
  intersectsDamageable(bx, by, bz) {
    for (const d of damageables) {
      const a = d.getAABB();
      if (
        bx + 1 > a.min.x &&
        bx < a.max.x &&
        by + 1 > a.min.y &&
        by < a.max.y &&
        bz + 1 > a.min.z &&
        bz < a.max.z
      ) {
        return true;
      }
    }
    return false;
  }
}
