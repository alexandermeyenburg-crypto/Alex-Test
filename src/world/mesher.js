import * as THREE from 'three';
import { CHUNK_X, CHUNK_Y, CHUNK_Z } from './chunk.js';
import { isSolidId, faceColor } from './blocks.js';

// Greedy Meshing (nach Mikola Lysenko):
// Pro Achse wird Ebene für Ebene eine 2D-Maske sichtbarer Flächen aufgebaut
// und benachbarte gleiche Flächen werden zu großen Quads zusammengefasst.
// - Innenflächen zwischen zwei soliden Blöcken entstehen nie (Maske = 0).
// - An Chunk-Grenzen wird der Nachbar-Chunk über `getWorldBlock` befragt,
//   damit keine Löcher und keine überflüssigen Wände entstehen.

const DIMS = [CHUNK_X, CHUNK_Y, CHUNK_Z];

// Leichte Flächen-Tönung je Richtung für den typischen Voxel-Look
// (zusätzlich zum Szenenlicht): oben am hellsten, unten am dunkelsten.
const FACE_SHADE = {
  '0,1': 0.95, '0,-1': 0.95, // ±x
  '1,1': 1.0, '1,-1': 0.6, // ±y
  '2,1': 0.85, '2,-1': 0.85, // ±z
};

/**
 * Baut die Geometrie eines Chunks.
 * @param {Chunk} chunk
 * @param {(wx:number, wy:number, wz:number) => number} getWorldBlock -
 *   Block-Lookup in Weltkoordinaten (für Nachbar-Chunks an den Rändern).
 *   Muss für y < 0 "solide" (≠0) und für y ≥ CHUNK_Y Luft (0) liefern.
 * @returns {THREE.BufferGeometry | null} null, wenn der Chunk leer ist.
 */
export function buildChunkGeometry(chunk, getWorldBlock) {
  const baseX = chunk.cx * CHUNK_X;
  const baseZ = chunk.cz * CHUNK_Z;

  // Block-Lookup in Chunk-lokalen Koordinaten, ggf. über Chunk-Grenzen hinaus
  const blockAt = (x, y, z) => {
    if (x >= 0 && x < CHUNK_X && y >= 0 && y < CHUNK_Y && z >= 0 && z < CHUNK_Z) {
      return chunk.get(x, y, z);
    }
    return getWorldBlock(baseX + x, y, baseZ + z);
  };

  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const pos = [0, 0, 0]; // Laufkoordinate
  const q = [0, 0, 0]; // Einheitsvektor entlang der Sweep-Achse
  const mask = new Int16Array(CHUNK_Y * Math.max(CHUNK_X, CHUNK_Z));

  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3;
    const v = (d + 2) % 3;
    q[0] = 0; q[1] = 0; q[2] = 0;
    q[d] = 1;

    for (pos[d] = -1; pos[d] < DIMS[d]; pos[d]++) {
      // 1) Maske der sichtbaren Flächen in dieser Ebene aufbauen.
      // Wichtig gegen Z-Fighting: Jeder Chunk emittiert nur Flächen seiner
      // EIGENEN Blöcke. Liegt der solide Block im Nachbar-Chunk (Randebene),
      // wird die Fläche dort erzeugt — nie doppelt.
      const aInChunk = pos[d] >= 0;
      const bInChunk = pos[d] < DIMS[d] - 1;
      let n = 0;
      for (pos[v] = 0; pos[v] < DIMS[v]; pos[v]++) {
        for (pos[u] = 0; pos[u] < DIMS[u]; pos[u]++, n++) {
          const a = blockAt(pos[0], pos[1], pos[2]);
          const b = blockAt(pos[0] + q[0], pos[1] + q[1], pos[2] + q[2]);
          const aSolid = isSolidId(a);
          const bSolid = isSolidId(b);
          if (aSolid === bSolid) {
            mask[n] = 0; // beide solide (Innenfläche) oder beide Luft
          } else if (aSolid) {
            mask[n] = aInChunk ? a : 0; // Fläche zeigt in +d-Richtung
          } else {
            mask[n] = bInChunk ? -b : 0; // Fläche zeigt in -d-Richtung
          }
        }
      }

      // 2) Maske greedy in Rechtecke zerlegen
      n = 0;
      for (let j = 0; j < DIMS[v]; j++) {
        for (let i = 0; i < DIMS[u]; ) {
          const c = mask[n];
          if (c === 0) {
            i++;
            n++;
            continue;
          }

          // Breite: gleiche Werte entlang u
          let w = 1;
          while (i + w < DIMS[u] && mask[n + w] === c) w++;

          // Höhe: alle Zeilen darunter müssen über die volle Breite passen
          let h = 1;
          outer: while (j + h < DIMS[v]) {
            for (let k = 0; k < w; k++) {
              if (mask[n + k + h * DIMS[u]] !== c) break outer;
            }
            h++;
          }

          // 3) Quad erzeugen
          const blockId = Math.abs(c);
          const dir = c > 0 ? 1 : -1;

          pos[u] = i;
          pos[v] = j;
          const x0 = [pos[0], pos[1], pos[2]];
          x0[d] += 1; // Flächenebene liegt bei pos[d] + 1

          const du = [0, 0, 0];
          du[u] = w;
          const dv = [0, 0, 0];
          dv[v] = h;

          const vertexBase = positions.length / 3;
          positions.push(
            x0[0], x0[1], x0[2],
            x0[0] + du[0], x0[1] + du[1], x0[2] + du[2],
            x0[0] + du[0] + dv[0], x0[1] + du[1] + dv[1], x0[2] + du[2] + dv[2],
            x0[0] + dv[0], x0[1] + dv[1], x0[2] + dv[2]
          );

          const nx = d === 0 ? dir : 0;
          const ny = d === 1 ? dir : 0;
          const nz = d === 2 ? dir : 0;
          for (let k = 0; k < 4; k++) normals.push(nx, ny, nz);

          const shade = FACE_SHADE[d + ',' + dir];
          const [r, g, bcol] = faceColor(blockId, dir, d);
          for (let k = 0; k < 4; k++) {
            colors.push(r * shade, g * shade, bcol * shade);
          }

          if (dir > 0) {
            indices.push(vertexBase, vertexBase + 1, vertexBase + 2);
            indices.push(vertexBase, vertexBase + 2, vertexBase + 3);
          } else {
            indices.push(vertexBase, vertexBase + 2, vertexBase + 1);
            indices.push(vertexBase, vertexBase + 3, vertexBase + 2);
          }

          // Maske für das verbrauchte Rechteck löschen
          for (let l = 0; l < h; l++) {
            for (let k = 0; k < w; k++) {
              mask[n + k + l * DIMS[u]] = 0;
            }
          }
          i += w;
          n += w;
        }
      }
    }
  }

  if (indices.length === 0) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
