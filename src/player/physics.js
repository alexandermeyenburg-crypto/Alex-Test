// AABB-Kollision gegen die Voxel-Welt, Achse für Achse aufgelöst.
// Entities sind Boxen mit Fußpunkt-Position; Maße per Parameter
// (Standard: Spieler 0.6 breit, 1.8 hoch).

export const PLAYER_HALF_WIDTH = 0.3;
export const PLAYER_HEIGHT = 1.8;
const EPS = 0.001;

/**
 * Bewegt `position` um `velocity * dt` und löst Kollisionen auf.
 * Reihenfolge X → Z → Y; bei Kollision wird die jeweilige
 * Geschwindigkeitskomponente genullt.
 * @returns {{onGround:boolean, blockedX:boolean, blockedZ:boolean}}
 */
export function moveWithCollisions(
  world,
  position,
  velocity,
  dt,
  halfWidth = PLAYER_HALF_WIDTH,
  height = PLAYER_HEIGHT
) {
  const result = { onGround: false, blockedX: false, blockedZ: false };

  position.x += velocity.x * dt;
  if (collideAxis(world, position, 'x', velocity.x, halfWidth, height)) {
    velocity.x = 0;
    result.blockedX = true;
  }

  position.z += velocity.z * dt;
  if (collideAxis(world, position, 'z', velocity.z, halfWidth, height)) {
    velocity.z = 0;
    result.blockedZ = true;
  }

  const dy = velocity.y * dt;
  position.y += dy;
  if (collideAxis(world, position, 'y', velocity.y, halfWidth, height)) {
    if (dy < 0) result.onGround = true;
    velocity.y = 0;
  }

  return result;
}

function collideAxis(world, position, axis, delta, halfWidth, height) {
  if (delta === 0) return false;
  let hit = false;

  const x0 = Math.floor(position.x - halfWidth);
  const x1 = Math.floor(position.x + halfWidth);
  const y0 = Math.floor(position.y);
  const y1 = Math.floor(position.y + height);
  const z0 = Math.floor(position.z - halfWidth);
  const z1 = Math.floor(position.z + halfWidth);

  for (let by = y0; by <= y1; by++) {
    for (let bz = z0; bz <= z1; bz++) {
      for (let bx = x0; bx <= x1; bx++) {
        if (!world.isSolid(bx, by, bz)) continue;
        // Überlappung mit dem (evtl. schon korrigierten) Quader prüfen
        if (
          bx + 1 <= position.x - halfWidth + EPS ||
          bx >= position.x + halfWidth - EPS ||
          by + 1 <= position.y + EPS ||
          by >= position.y + height - EPS ||
          bz + 1 <= position.z - halfWidth + EPS ||
          bz >= position.z + halfWidth - EPS
        ) {
          continue;
        }
        hit = true;
        if (axis === 'x') {
          position.x =
            delta > 0 ? bx - halfWidth - EPS : bx + 1 + halfWidth + EPS;
        } else if (axis === 'y') {
          position.y = delta > 0 ? by - height - EPS : by + 1 + EPS;
        } else {
          position.z =
            delta > 0 ? bz - halfWidth - EPS : bz + 1 + halfWidth + EPS;
        }
      }
    }
  }
  return hit;
}
