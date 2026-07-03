import * as THREE from 'three';
import { moveWithCollisions } from './physics.js';

// Spieler: Position (Fußpunkt), Bewegung, Sprung — Kollision gegen die Voxel-Welt.

export const EYE_HEIGHT = 1.62;

const MOVE_SPEED = 5.5;
const GRAVITY = -24;
const JUMP_VELOCITY = 8.5;
const VOID_RESET_Y = -16;
const FLY_SPEED = 9; // Kreativmodus
const FLY_VERTICAL_SPEED = 7;

export const PLAYER_MAX_HP = 100;

export class Player {
  constructor(controls, world) {
    this.controls = controls;
    this.world = world;
    this.position = new THREE.Vector3(0.5, 40, 0.5);
    this.velocity = new THREE.Vector3();
    this.onGround = false;
    this.spawnPoint = this.position.clone();
    this.hp = PLAYER_MAX_HP;
    this.isDead = false;
    this.creative = false; // Kreativmodus: fliegen, unverwundbar, kein Verbrauch
    this.onDamage = () => {}; // UI-Feedback (roter Blitz, Lebensbalken)
    this.onDeath = () => {}; // Game-Over-Screen
  }

  takeDamage(amount) {
    if (this.isDead || this.creative) return;
    this.hp = Math.max(0, this.hp - amount);
    this.onDamage(amount);
    if (this.hp === 0) {
      this.isDead = true;
      this.onDeath();
    }
  }

  spawnAt(x, z) {
    const surface = this.world.surfaceHeight(Math.floor(x), Math.floor(z));
    this.position.set(x, surface + 1, z);
    this.velocity.set(0, 0, 0);
    this.spawnPoint = this.position.clone();
  }

  respawn() {
    this.position.copy(this.spawnPoint);
    this.velocity.set(0, 0, 0);
    this.hp = PLAYER_MAX_HP;
    this.isDead = false;
    this.onDamage(0); // UI aktualisieren
  }

  update(dt) {
    const c = this.controls;

    // Bewegungsrichtung relativ zur Blickrichtung (nur Yaw, nicht Pitch)
    const forward = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    const move = new THREE.Vector3();
    if (c.isDown('KeyW')) move.add(forward);
    if (c.isDown('KeyS')) move.sub(forward);
    if (c.isDown('KeyD')) move.add(right);
    if (c.isDown('KeyA')) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    if (this.creative) {
      // Fliegen: keine Gravitation, Leertaste hoch, Shift runter
      this.velocity.x = move.x * FLY_SPEED;
      this.velocity.z = move.z * FLY_SPEED;
      let vy = 0;
      if (c.isDown('Space')) vy += FLY_VERTICAL_SPEED;
      if (c.isDown('ShiftLeft')) vy -= FLY_VERTICAL_SPEED;
      this.velocity.y = vy;
    } else {
      this.velocity.x = move.x * MOVE_SPEED;
      this.velocity.z = move.z * MOVE_SPEED;

      if (c.wasPressed('Space') && this.onGround) {
        this.velocity.y = JUMP_VELOCITY;
        this.onGround = false;
      }

      this.velocity.y += GRAVITY * dt;
    }

    this.onGround = moveWithCollisions(
      this.world,
      this.position,
      this.velocity,
      dt
    ).onGround;

    // Sicherheitsnetz: aus der Welt gefallen → zurück zum Spawn
    if (this.position.y < VOID_RESET_Y) this.respawn();
  }

  applyToCamera(camera) {
    camera.position.set(
      this.position.x,
      this.position.y + EYE_HEIGHT,
      this.position.z
    );
    camera.rotation.set(this.controls.pitch, this.controls.yaw, 0, 'YXZ');
  }
}
