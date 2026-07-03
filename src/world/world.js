import * as THREE from 'three';
import { Chunk, chunkKey, CHUNK_X, CHUNK_Y, CHUNK_Z } from './chunk.js';
import { TerrainGenerator } from './terrain.js';
import { buildChunkGeometry } from './mesher.js';
import { BLOCK, isSolidId } from './blocks.js';

// Welt: verwaltet Chunks (Daten + Meshes), lädt/entlädt abhängig von der
// Spielerposition und meshed mit Frame-Budget, um Ruckler zu vermeiden.

export const RENDER_DISTANCE = 6; // Chunks Radius (Chebyshev)
const UNLOAD_DISTANCE = RENDER_DISTANCE + 2;
const MESH_BUDGET_PER_FRAME = 2;

export { CHUNK_X, CHUNK_Y, CHUNK_Z };

const chunkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

export class World {
  constructor(scene, seed) {
    this.scene = scene;
    this.seed = seed;
    this.terrain = new TerrainGenerator(seed);
    this.chunks = new Map(); // key -> Chunk (Daten bleiben erhalten, auch entladen)
    this.meshQueue = []; // Chunks, die noch Geometrie brauchen
    this.lastPlayerChunk = null;
    this.meshBuilds = 0; // Zähler für Tests/Debug: wie oft wurde gemesht?

    // Gebundener Block-Lookup für den Mesher
    this.getBlock = this.getBlock.bind(this);
  }

  // --- Daten-Zugriff (Weltkoordinaten) ---

  getBlock(wx, wy, wz) {
    if (wy < 0) return BLOCK.STONE; // unter der Welt: solide (kein Weltboden-Loch)
    if (wy >= CHUNK_Y) return BLOCK.AIR;
    const cx = Math.floor(wx / CHUNK_X);
    const cz = Math.floor(wz / CHUNK_Z);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return BLOCK.AIR;
    return chunk.get(wx - cx * CHUNK_X, wy, wz - cz * CHUNK_Z);
  }

  // Für Kollision: fehlende Chunks gelten als solide, damit niemand
  // in ungenerierte Welt fällt.
  isSolid(wx, wy, wz) {
    if (wy < 0) return true;
    if (wy >= CHUNK_Y) return false;
    const cx = Math.floor(wx / CHUNK_X);
    const cz = Math.floor(wz / CHUNK_Z);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return true;
    return isSolidId(chunk.get(wx - cx * CHUNK_X, wy, wz - cz * CHUNK_Z));
  }

  setBlock(wx, wy, wz, id) {
    if (wy < 0 || wy >= CHUNK_Y) return;
    const cx = Math.floor(wx / CHUNK_X);
    const cz = Math.floor(wz / CHUNK_Z);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return;
    const lx = wx - cx * CHUNK_X;
    const lz = wz - cz * CHUNK_Z;
    chunk.set(lx, wy, lz, id);
    this.markDirty(chunk);
    // Grenzt der Block an einen Nachbar-Chunk, muss auch der neu meshen,
    // sonst bleiben verwaiste Flächen stehen.
    if (lx === 0) this.markDirtyAt(cx - 1, cz);
    if (lx === CHUNK_X - 1) this.markDirtyAt(cx + 1, cz);
    if (lz === 0) this.markDirtyAt(cx, cz - 1);
    if (lz === CHUNK_Z - 1) this.markDirtyAt(cx, cz + 1);
  }

  markDirty(chunk) {
    if (!chunk.dirty) {
      chunk.dirty = true;
      // Dirty Chunks kommen nach vorn: Änderungen sollen sofort sichtbar sein
      this.meshQueue.unshift(chunk);
    }
  }

  markDirtyAt(cx, cz) {
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (chunk && chunk.mesh) this.markDirty(chunk);
  }

  // Höchster solider Block bei (wx, wz) — für Spawn-Position
  surfaceHeight(wx, wz) {
    for (let y = CHUNK_Y - 1; y >= 0; y--) {
      if (this.getBlock(wx, y, wz) !== BLOCK.AIR) return y;
    }
    return 0;
  }

  // --- Chunk-Verwaltung ---

  ensureData(cx, cz) {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = new Chunk(cx, cz);
      this.terrain.fillChunk(chunk);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  // Generiert Daten + Meshes für den Startbereich synchron (vor dem ersten Frame)
  pregenerate(wx, wz) {
    const cx = Math.floor(wx / CHUNK_X);
    const cz = Math.floor(wz / CHUNK_Z);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.ensureData(cx + dx, cz + dz);
      }
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.buildMesh(this.chunks.get(chunkKey(cx + dx, cz + dz)));
      }
    }
  }

  buildMesh(chunk) {
    this.meshBuilds++;
    // Nachbar-Daten müssen existieren, damit Ränder korrekt gecullt werden
    this.ensureData(chunk.cx - 1, chunk.cz);
    this.ensureData(chunk.cx + 1, chunk.cz);
    this.ensureData(chunk.cx, chunk.cz - 1);
    this.ensureData(chunk.cx, chunk.cz + 1);

    if (chunk.mesh) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      chunk.mesh = null;
    }

    const geometry = buildChunkGeometry(chunk, this.getBlock);
    chunk.dirty = false;
    if (!geometry) return;

    const mesh = new THREE.Mesh(geometry, chunkMaterial);
    mesh.position.set(chunk.cx * CHUNK_X, 0, chunk.cz * CHUNK_Z);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    chunk.mesh = mesh;
    this.scene.add(mesh);
  }

  unloadMesh(chunk) {
    if (chunk.mesh) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      chunk.mesh = null;
    }
  }

  // Jeden Frame aufrufen: streamt Chunks rund um den Spieler
  update(playerPos) {
    const pcx = Math.floor(playerPos.x / CHUNK_X);
    const pcz = Math.floor(playerPos.z / CHUNK_Z);
    const playerChunk = chunkKey(pcx, pcz);

    if (playerChunk !== this.lastPlayerChunk) {
      this.lastPlayerChunk = playerChunk;
      this.refreshQueue(pcx, pcz);
    }

    let budget = MESH_BUDGET_PER_FRAME;
    while (budget > 0 && this.meshQueue.length > 0) {
      const chunk = this.meshQueue.shift();
      const dist = Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz));
      if (!chunk.dirty && (chunk.mesh || dist > RENDER_DISTANCE)) continue;
      this.buildMesh(chunk);
      budget--;
    }
  }

  refreshQueue(pcx, pcz) {
    // Entladen, was zu weit weg ist
    for (const chunk of this.chunks.values()) {
      const dist = Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz));
      if (dist > UNLOAD_DISTANCE) this.unloadMesh(chunk);
    }

    // Fehlende Meshes im Radius einsammeln, nächste zuerst
    const wanted = [];
    for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
      for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
        const chunk = this.ensureData(pcx + dx, pcz + dz);
        if (!chunk.mesh || chunk.dirty) wanted.push(chunk);
      }
    }
    wanted.sort((a, b) => {
      const da = Math.max(Math.abs(a.cx - pcx), Math.abs(a.cz - pcz));
      const db = Math.max(Math.abs(b.cx - pcx), Math.abs(b.cz - pcz));
      return da - db;
    });
    // Dirty Chunks (Blockänderungen) behalten Priorität am Queue-Anfang
    const dirtyFirst = this.meshQueue.filter((c) => c.dirty);
    this.meshQueue = [...dirtyFirst, ...wanted.filter((c) => !c.dirty)];
  }

  stats() {
    let meshed = 0;
    for (const chunk of this.chunks.values()) if (chunk.mesh) meshed++;
    return { total: this.chunks.size, meshed, queued: this.meshQueue.length };
  }
}
