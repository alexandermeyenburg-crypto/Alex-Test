import * as THREE from 'three';
import { moveWithCollisions } from '../player/physics.js';
import { registerDamageable, unregisterDamageable } from '../combat/damageable.js';

// Gegner („Kriecher"): blockiges Monster mit Zustandsmaschine
// IDLE → CHASE → ATTACK. Bewegung mit derselben AABB-Voxel-Kollision wie
// der Spieler; 1-Block-Stufen werden per Auto-Sprung überwunden.

export const ENEMY_MAX_HP = 100;
const HALF_WIDTH = 0.35;
const HEIGHT = 1.6;
const SPEED = 3.1;
const GRAVITY = -24;
const JUMP_VELOCITY = 8.5;
const DETECT_RANGE = 22;
const LOSE_RANGE = 30;
const ATTACK_RANGE = 1.8;
const ATTACK_COOLDOWN = 1.0;
const ATTACK_DAMAGE = 10;
const FLASH_TIME = 0.12;

let nextId = 1;

export class Enemy {
  constructor(world, scene, x, y, z) {
    this.id = nextId++;
    this.world = world;
    this.scene = scene;
    this.position = new THREE.Vector3(x, y, z);
    this.velocity = new THREE.Vector3();
    this.hp = ENEMY_MAX_HP;
    this.state = 'IDLE';
    this.attackTimer = 0;
    this.flashTimer = 0;
    this.knockbackTimer = 0; // während des Rückstoßes keine eigene Steuerung
    this.onGround = false;
    this.dead = false;
    this.onDeath = () => {};

    this.buildModel();
    registerDamageable(this);
  }

  buildModel() {
    // Eigene Material-Instanzen pro Gegner (für den Treffer-Blitz)
    this.materials = [];
    const mat = (color) => {
      const m = new THREE.MeshLambertMaterial({ color });
      this.materials.push(m);
      return m;
    };

    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.75, 0.32), mat(0x3f6b4f));
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.45), mat(0x35543f));
    head.position.y = 1.45;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.02), eyeMat);
    eyeL.position.set(-0.11, 1.5, -0.23);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.11;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), mat(0x35543f));
    armL.position.set(-0.38, 0.95, 0);
    const armR = armL.clone();
    armR.position.x = 0.38;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.28), mat(0x2c3e33));
    legs.position.y = 0.25;

    this.mesh.add(body, head, eyeL, eyeR, armL, armR, legs);
    this.scene.add(this.mesh);
    this.syncMesh();
  }

  syncMesh() {
    this.mesh.position.copy(this.position);
  }

  getAABB() {
    const p = this.position;
    return {
      min: { x: p.x - HALF_WIDTH, y: p.y, z: p.z - HALF_WIDTH },
      max: { x: p.x + HALF_WIDTH, y: p.y + HEIGHT, z: p.z + HALF_WIDTH },
    };
  }

  takeDamage(amount) {
    if (this.dead) return;
    this.hp -= amount;
    this.flashTimer = FLASH_TIME;
    for (const m of this.materials) m.emissive.setHex(0xaa2222);
    // Getroffen → sofort verfolgen, auch außerhalb der Sichtweite
    if (this.state === 'IDLE') this.state = 'CHASE';
    if (this.hp <= 0) this.die();
  }

  // Rückstoß (z. B. Nahkampf-Schlag): kurzer Impuls weg vom Angreifer
  applyKnockback(dx, dz) {
    const len = Math.hypot(dx, dz) || 1;
    this.velocity.x = (dx / len) * 6;
    this.velocity.z = (dz / len) * 6;
    this.velocity.y = Math.max(this.velocity.y, 3.5);
    this.knockbackTimer = 0.25;
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    unregisterDamageable(this);
    this.scene.remove(this.mesh);
    for (const child of this.mesh.children) child.geometry.dispose();
    for (const m of this.materials) m.dispose();
    this.onDeath(this);
  }

  update(dt, player) {
    if (this.dead) return;

    const dx = player.position.x - this.position.x;
    const dz = player.position.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    // Tote oder Kreativmodus-Spieler werden ignoriert
    const ignorePlayer = player.isDead || player.creative;

    // --- Zustandsmaschine (pausiert während des Rückstoßes) ---
    if (this.knockbackTimer > 0) {
      this.knockbackTimer -= dt;
    } else if (this.state === 'IDLE') {
      if (dist < DETECT_RANGE && !ignorePlayer) this.state = 'CHASE';
      this.velocity.x = 0;
      this.velocity.z = 0;
    } else if (this.state === 'CHASE') {
      if (dist > LOSE_RANGE || ignorePlayer) {
        this.state = 'IDLE';
      } else if (dist < ATTACK_RANGE) {
        this.state = 'ATTACK';
        this.attackTimer = 0.3; // kleine Vorlaufzeit vor dem ersten Schlag
      } else {
        const inv = 1 / (dist || 1);
        this.velocity.x = dx * inv * SPEED;
        this.velocity.z = dz * inv * SPEED;
      }
    } else if (this.state === 'ATTACK') {
      this.velocity.x = 0;
      this.velocity.z = 0;
      if (ignorePlayer) {
        this.state = 'IDLE';
      } else if (dist > ATTACK_RANGE + 0.4) {
        this.state = 'CHASE';
      } else {
        this.attackTimer -= dt;
        if (this.attackTimer <= 0) {
          player.takeDamage(ATTACK_DAMAGE);
          this.attackTimer = ATTACK_COOLDOWN;
        }
      }
    }

    // Blickrichtung zum Spieler (nur wenn aktiv)
    if (this.state !== 'IDLE' && dist > 0.01) {
      this.mesh.rotation.y = Math.atan2(dx, dz) + Math.PI;
    }

    // --- Physik ---
    this.velocity.y += GRAVITY * dt;
    const res = moveWithCollisions(
      this.world,
      this.position,
      this.velocity,
      dt,
      HALF_WIDTH,
      HEIGHT
    );
    this.onGround = res.onGround;

    // Auto-Sprung: horizontal blockiert und am Boden → über die Stufe
    if (
      this.state === 'CHASE' &&
      this.knockbackTimer <= 0 &&
      (res.blockedX || res.blockedZ) &&
      res.onGround
    ) {
      this.velocity.y = JUMP_VELOCITY;
    }

    // Treffer-Blitz zurücksetzen
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        for (const m of this.materials) m.emissive.setHex(0x000000);
      }
    }

    // Aus der Welt gefallen → aufräumen
    if (this.position.y < -20) this.die();

    this.syncMesh();
  }
}
