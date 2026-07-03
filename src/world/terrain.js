import { SimplexNoise2D } from './noise.js';
import { BLOCK } from './blocks.js';
import { CHUNK_X, CHUNK_Y, CHUNK_Z } from './chunk.js';

// Deterministischer 3D-Hash → [0, 1) für Erz-Verteilung
function hash3(x, y, z, seed) {
  let h = seed | 0;
  h = Math.imul(h ^ Math.imul(x, 374761393), 668265263);
  h = Math.imul(h ^ Math.imul(y, 1274126177), 461845907);
  h = Math.imul(h ^ Math.imul(z, 951274213), 2246822519);
  h ^= h >>> 15;
  h = Math.imul(h, 2654435761);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// Prozedurale Terrain-Generierung: Heightmap aus fBm-Simplex-Noise.
// Hügel und Ebenen; oberste Schicht Gras, darunter Erde, darunter Stein.

const BASE_HEIGHT = 24;
const HILL_AMPLITUDE = 14;
const HILL_SCALE = 1 / 90; // größere Werte → kleinere Hügel
const DETAIL_AMPLITUDE = 2.5;
const DETAIL_SCALE = 1 / 18;
const DIRT_DEPTH = 3;
const IRON_ORE_CHANCE = 0.06;

export class TerrainGenerator {
  constructor(seed) {
    this.seed = seed;
    this.hillNoise = new SimplexNoise2D(seed);
    this.detailNoise = new SimplexNoise2D(seed ^ 0x9e3779b9);
  }

  // Höhe der obersten soliden Schicht (Weltkoordinaten)
  surfaceHeight(wx, wz) {
    const hills =
      this.hillNoise.fbm(wx * HILL_SCALE, wz * HILL_SCALE, 4) * HILL_AMPLITUDE;
    const detail =
      this.detailNoise.noise(wx * DETAIL_SCALE, wz * DETAIL_SCALE) *
      DETAIL_AMPLITUDE;
    const h = Math.floor(BASE_HEIGHT + hills + detail);
    return Math.max(1, Math.min(CHUNK_Y - 2, h));
  }

  fillChunk(chunk) {
    const baseX = chunk.cx * CHUNK_X;
    const baseZ = chunk.cz * CHUNK_Z;
    for (let z = 0; z < CHUNK_Z; z++) {
      for (let x = 0; x < CHUNK_X; x++) {
        const surface = this.surfaceHeight(baseX + x, baseZ + z);
        for (let y = 0; y <= surface; y++) {
          let id;
          if (y === surface) id = BLOCK.GRASS;
          else if (y >= surface - DIRT_DEPTH) id = BLOCK.DIRT;
          else {
            // Eisenerz eingestreut im Stein (deterministisch aus dem Seed)
            id =
              hash3(baseX + x, y, baseZ + z, this.seed) < IRON_ORE_CHANCE
                ? BLOCK.IRON_ORE
                : BLOCK.STONE;
          }
          chunk.set(x, y, z, id);
        }
      }
    }
  }
}
