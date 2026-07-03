import { Enemy } from './enemy.js';
import { CHUNK_Y } from '../world/chunk.js';
import { BLOCK } from '../world/blocks.js';

// Spawner: hält bis zu MAX_ENEMIES Gegner um den Spieler am Leben.
// Spawnt in Distanz (nie direkt vor der Nase), entfernt zu weit entfernte.

const MAX_ENEMIES = 8;
const SPAWN_INTERVAL = 4; // Sekunden zwischen Spawn-Versuchen
const SPAWN_MIN_DIST = 20;
const SPAWN_MAX_DIST = 38;
const DESPAWN_DIST = 80;

export class EnemySpawner {
  constructor(world, scene, player, rng = Math.random) {
    this.world = world;
    this.scene = scene;
    this.player = player;
    this.rng = rng;
    this.enemies = new Set();
    this.timer = SPAWN_INTERVAL;
    this.kills = 0;
    this.enabled = true;
  }

  spawnAt(x, z) {
    // Oberfläche suchen; nur auf geladenen Chunks spawnen
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    let surface = -1;
    for (let y = CHUNK_Y - 1; y >= 0; y--) {
      if (this.world.getBlock(bx, y, bz) !== BLOCK.AIR) {
        surface = y;
        break;
      }
    }
    if (surface < 0) return null;
    const enemy = new Enemy(this.world, this.scene, x, surface + 1.01, z);
    enemy.onDeath = (e) => {
      this.enemies.delete(e);
      if (e.hp <= 0) this.kills++;
    };
    this.enemies.add(enemy);
    return enemy;
  }

  trySpawn() {
    const angle = this.rng() * Math.PI * 2;
    const dist = SPAWN_MIN_DIST + this.rng() * (SPAWN_MAX_DIST - SPAWN_MIN_DIST);
    const x = this.player.position.x + Math.cos(angle) * dist;
    const z = this.player.position.z + Math.sin(angle) * dist;
    this.spawnAt(x, z);
  }

  update(dt) {
    if (this.enabled) {
      this.timer -= dt;
      if (this.timer <= 0 && this.enemies.size < MAX_ENEMIES) {
        this.timer = SPAWN_INTERVAL;
        this.trySpawn();
      }
    }

    for (const enemy of [...this.enemies]) {
      const d = Math.hypot(
        enemy.position.x - this.player.position.x,
        enemy.position.z - this.player.position.z
      );
      if (d > DESPAWN_DIST) {
        enemy.die(); // zählt nicht als Kill (hp > 0)
        continue;
      }
      enemy.update(dt, this.player);
    }
  }

  despawnAll() {
    for (const enemy of [...this.enemies]) enemy.die();
    this.enemies.clear();
  }
}
