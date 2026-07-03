import * as THREE from 'three';

// Spieler: Position, Bewegung, Sprung-Physik.
// Phase 1: Kollision nur mit flachem Boden (y = 0).
// Ab Phase 2/3 wird die Kollision gegen die Voxel-Welt ersetzt.

export const EYE_HEIGHT = 1.7;

const MOVE_SPEED = 5.5;
const GRAVITY = -24;
const JUMP_VELOCITY = 8.5;
const GROUND_Y = 0;

export class Player {
  constructor(controls) {
    this.controls = controls;
    // position = Fußpunkt des Spielers
    this.position = new THREE.Vector3(0, GROUND_Y, 5);
    this.velocity = new THREE.Vector3();
    this.onGround = true;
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

    this.velocity.x = move.x * MOVE_SPEED;
    this.velocity.z = move.z * MOVE_SPEED;

    if (c.wasPressed('Space') && this.onGround) {
      this.velocity.y = JUMP_VELOCITY;
      this.onGround = false;
    }

    this.velocity.y += GRAVITY * dt;

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Flacher Boden (Phase 1)
    if (this.position.y <= GROUND_Y) {
      this.position.y = GROUND_Y;
      this.velocity.y = 0;
      this.onGround = true;
    }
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
