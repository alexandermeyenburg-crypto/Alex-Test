// Voxel-Raycast nach Amanatides & Woo (DDA über das Block-Grid).
// Liefert exakt den ersten soliden Block entlang des Strahls plus die
// getroffene Flächennormale — kein Off-by-one durch Float-Sampling.

/**
 * @param {World} world
 * @param {THREE.Vector3} origin Strahlursprung (Weltkoordinaten)
 * @param {THREE.Vector3} direction normalisierte Blickrichtung
 * @param {number} maxDist maximale Reichweite in Blöcken
 * @returns {{x:number,y:number,z:number,nx:number,ny:number,nz:number,dist:number}|null}
 *   Getroffener Block + Normale der getroffenen Fläche, oder null.
 */
export function raycastVoxel(world, origin, direction, maxDist) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = direction.x > 0 ? 1 : -1;
  const stepY = direction.y > 0 ? 1 : -1;
  const stepZ = direction.z > 0 ? 1 : -1;

  const tDeltaX = direction.x !== 0 ? Math.abs(1 / direction.x) : Infinity;
  const tDeltaY = direction.y !== 0 ? Math.abs(1 / direction.y) : Infinity;
  const tDeltaZ = direction.z !== 0 ? Math.abs(1 / direction.z) : Infinity;

  const distToBoundary = (o, cell, step) =>
    step > 0 ? cell + 1 - o : o - cell;

  let tMaxX = direction.x !== 0 ? distToBoundary(origin.x, x, stepX) * tDeltaX : Infinity;
  let tMaxY = direction.y !== 0 ? distToBoundary(origin.y, y, stepY) * tDeltaY : Infinity;
  let tMaxZ = direction.z !== 0 ? distToBoundary(origin.z, z, stepZ) * tDeltaZ : Infinity;

  let nx = 0, ny = 0, nz = 0;
  let dist = 0;

  // Startzelle prüfen (falls Kamera in einem Block steckt)
  if (world.isSolid(x, y, z)) {
    return { x, y, z, nx: 0, ny: 0, nz: 0, dist: 0 };
  }

  while (dist <= maxDist) {
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      dist = tMaxX;
      tMaxX += tDeltaX;
      nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      dist = tMaxY;
      tMaxY += tDeltaY;
      nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ;
      dist = tMaxZ;
      tMaxZ += tDeltaZ;
      nx = 0; ny = 0; nz = -stepZ;
    }
    if (dist > maxDist) return null;
    if (world.isSolid(x, y, z)) {
      return { x, y, z, nx, ny, nz, dist };
    }
  }
  return null;
}
