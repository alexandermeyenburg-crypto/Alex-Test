import * as THREE from 'three';
import { ITEM } from '../items/items.js';
import { raycastVoxel } from '../player/raycast.js';
import { raycastDamageables } from './damageable.js';

// Pistole: Hitscan-Schuss entlang des Fadenkreuzes, Magazin + Nachladen (R),
// Feuerrate-Cooldown, Mündungsfeuer, Tracer und Treffer-Effekt.
// Das Waffenmodell hängt an der Kamera und wird in einem zweiten Render-Pass
// (Layer 1, Tiefenpuffer geleert) gezeichnet → kein Clipping in Wände.

export const GUN_LAYER = 1;

const MAGAZINE_SIZE = 8;
const FIRE_COOLDOWN = 0.35; // Sekunden zwischen Schüssen
const RELOAD_TIME = 1.2;
const DAMAGE = 34;
const RANGE = 40;

export class WeaponController {
  constructor(camera, scene, world, inventory, controls, hudElement) {
    this.camera = camera;
    this.scene = scene;
    this.world = world;
    this.inventory = inventory;
    this.controls = controls;
    this.hud = hudElement;

    this.magazine = MAGAZINE_SIZE;
    this.cooldown = 0;
    this.reloadTimer = 0; // > 0 → lädt gerade nach
    this.recoil = 0;

    this.buildModel();
    this.buildEffects();

    document.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.controls.isActive() && this.isEquipped()) {
        this.shoot();
      }
    });
  }

  isEquipped() {
    const s = this.inventory.selectedSlot();
    return !!s && s.id === ITEM.PISTOL;
  }

  buildModel() {
    const dark = new THREE.MeshLambertMaterial({ color: 0x4a4a56, fog: false });
    const darker = new THREE.MeshLambertMaterial({ color: 0x36363f, fog: false });

    this.gun = new THREE.Group();
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.26), dark);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), darker);
    barrel.position.set(0, -0.005, -0.18);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), darker);
    grip.position.set(0, -0.11, 0.08);
    grip.rotation.x = 0.25;
    this.gun.add(slide, barrel, grip);

    // Ruheposition rechts unten im Blickfeld
    this.gun.position.set(0.22, -0.18, -0.45);
    this.gun.rotation.y = 0.06;
    this.gun.traverse((o) => o.layers.set(GUN_LAYER));
    this.gun.visible = false;
    this.camera.add(this.gun);

    // Mündungsfeuer (kurz sichtbares helles Quad an der Laufmündung)
    this.muzzleFlash = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.14),
      new THREE.MeshBasicMaterial({
        color: 0xffdd66,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        fog: false,
      })
    );
    this.muzzleFlash.position.set(0, -0.005, -0.27);
    this.muzzleFlash.visible = false;
    this.muzzleFlash.layers.set(GUN_LAYER);
    this.gun.add(this.muzzleFlash);
    this.muzzleTimer = 0;
  }

  buildEffects() {
    // Tracer-Linie (Welt-Layer)
    this.tracerGeo = new THREE.BufferGeometry();
    this.tracerGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(new Float32Array(6), 3)
    );
    this.tracer = new THREE.Line(
      this.tracerGeo,
      new THREE.LineBasicMaterial({
        color: 0xffe9a0,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.tracer.visible = false;
    this.tracer.frustumCulled = false;
    this.scene.add(this.tracer);
    this.tracerTimer = 0;

    // Einschlag-Punkt
    this.impact = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffcc55,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.impact.visible = false;
    this.scene.add(this.impact);
    this.impactTimer = 0;
  }

  reserveAmmo() {
    return this.inventory.countOf(ITEM.BULLET);
  }

  startReload() {
    if (this.reloadTimer > 0) return;
    if (this.magazine >= MAGAZINE_SIZE) return;
    if (this.reserveAmmo() === 0) return;
    this.reloadTimer = RELOAD_TIME;
  }

  finishReload() {
    // Munition erst am Ende entnehmen → kein Verlust bei Abbruch
    const need = MAGAZINE_SIZE - this.magazine;
    const available = this.reserveAmmo();
    const take = Math.min(need, available);
    if (take > 0 && this.inventory.consume(ITEM.BULLET, take)) {
      this.magazine += take;
    }
  }

  shoot() {
    if (this.cooldown > 0 || this.reloadTimer > 0) return;
    if (this.magazine <= 0) {
      this.startReload(); // leeres Magazin: Klick → automatischer Nachladeversuch
      return;
    }
    this.cooldown = FIRE_COOLDOWN;
    this.magazine -= 1;
    this.recoil = 1;

    // Hitscan von der Kameramitte
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);

    const enemyHit = raycastDamageables(origin, dir, RANGE);
    const worldHit = raycastVoxel(this.world, origin, dir, RANGE);

    let end = null;
    if (enemyHit && (!worldHit || enemyHit.dist < worldHit.dist)) {
      enemyHit.target.takeDamage(DAMAGE, enemyHit.point);
      end = enemyHit.point;
    } else if (worldHit) {
      end = {
        x: origin.x + dir.x * worldHit.dist,
        y: origin.y + dir.y * worldHit.dist,
        z: origin.z + dir.z * worldHit.dist,
      };
    } else {
      end = {
        x: origin.x + dir.x * RANGE,
        y: origin.y + dir.y * RANGE,
        z: origin.z + dir.z * RANGE,
      };
    }

    this.showEffects(origin, dir, end);
  }

  showEffects(origin, dir, end) {
    // Mündungsfeuer
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI;
    this.muzzleTimer = 0.06;

    // Tracer: von knapp unter der Kamera Richtung Trefferpunkt
    this.camera.updateMatrixWorld();
    const muzzleWorld = new THREE.Vector3(0, -0.02, -0.3)
      .add(this.gun.position)
      .applyMatrix4(this.camera.matrixWorld);
    const pos = this.tracerGeo.getAttribute('position');
    pos.setXYZ(0, muzzleWorld.x, muzzleWorld.y, muzzleWorld.z);
    pos.setXYZ(1, end.x, end.y, end.z);
    pos.needsUpdate = true;
    this.tracer.visible = true;
    this.tracerTimer = 0.08;

    // Einschlag
    this.impact.position.set(end.x, end.y, end.z);
    this.impact.visible = true;
    this.impactTimer = 0.15;
  }

  update(dt) {
    this.gun.visible = this.isEquipped();

    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloadTimer > 0) {
      if (!this.isEquipped()) {
        this.reloadTimer = 0; // Waffe weggelegt → Nachladen abbrechen
      } else {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) {
          this.reloadTimer = 0;
          this.finishReload();
        }
      }
    }

    if (this.isEquipped() && this.controls.wasPressed('KeyR')) {
      this.startReload();
    }

    // Rückstoß-Animation (zurück und wieder nach vorn)
    this.recoil = Math.max(0, this.recoil - dt * 8);
    const kick = this.recoil * 0.06;
    this.gun.position.z = -0.45 + kick;
    this.gun.rotation.x = this.recoil * 0.12;

    // Effekt-Timer
    this.muzzleTimer -= dt;
    if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    this.tracerTimer -= dt;
    if (this.tracerTimer <= 0) this.tracer.visible = false;
    this.impactTimer -= dt;
    if (this.impactTimer <= 0) this.impact.visible = false;

    this.updateHud();
  }

  updateHud() {
    if (!this.isEquipped()) {
      this.hud.classList.add('hidden');
      return;
    }
    this.hud.classList.remove('hidden');
    if (this.reloadTimer > 0) {
      this.hud.textContent = 'Nachladen…';
    } else {
      this.hud.textContent = `${this.magazine} / ${this.reserveAmmo()}`;
    }
  }
}
