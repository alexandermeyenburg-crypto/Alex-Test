// Chunk: 16×64×16 Blöcke als flaches Uint8Array.
// Index-Layout: x + z*SX + y*SX*SZ (y-major, damit Spalten-Operationen schnell sind).

export const CHUNK_X = 16;
export const CHUNK_Y = 64;
export const CHUNK_Z = 16;

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.data = new Uint8Array(CHUNK_X * CHUNK_Y * CHUNK_Z);
    this.mesh = null; // THREE.Mesh, solange der Chunk sichtbar ist
    this.dirty = false; // true → muss neu gemesht werden
  }

  static index(x, y, z) {
    return x + z * CHUNK_X + y * CHUNK_X * CHUNK_Z;
  }

  get(x, y, z) {
    return this.data[Chunk.index(x, y, z)];
  }

  set(x, y, z, id) {
    this.data[Chunk.index(x, y, z)] = id;
  }
}

export function chunkKey(cx, cz) {
  return cx + ',' + cz;
}
