// AABB-Kollision gegen die Voxel-Welt, Achse für Achse aufgelöst.
// Der Spieler ist eine Box: 0.6 breit, 1.8 hoch, position = Fußpunkt.

export const PLAYER_HALF_WIDTH = 0.3;
export const PLAYER_HEIGHT = 1.8;
const EPS = 0.001;

/**
 * Bewegt `position` um `velocity * dt` und löst Kollisionen auf.
 * Reihenfolge X → Z → Y; bei Kollision wird die jeweilige
 * Geschwindigkeitskomponente genullt.
 * @returns {boolean} true, wenn der Spieler auf dem Boden steht
 */
export function moveWithCollisions(world, position, velocity, dt) {
  let onGround = false;

  position.x += velocity.x * dt;
  if (collideAxis(world, position, 'x', velocity.x)) velocity.x = 0;

  position.z += velocity.z * dt;
  if (collideAxis(world, position, 'z', velocity.z)) velocity.z = 0;

  const dy = velocity.y * dt;
  position.y += dy;
  if (collideAxis(world, position, 'y', velocity.y)) {
    if (dy < 0) onGround = true;
    velocity.y = 0;
  }

  return onGround;
}

function collideAxis(world, position, axis, delta) {
  if (delta === 0) return false;
  let hit = false;

  const x0 = Math.floor(position.x - PLAYER_HALF_WIDTH);
  const x1 = Math.floor(position.x + PLAYER_HALF_WIDTH);
  const y0 = Math.floor(position.y);
  const y1 = Math.floor(position.y + PLAYER_HEIGHT);
  const z0 = Math.floor(position.z - PLAYER_HALF_WIDTH);
  const z1 = Math.floor(position.z + PLAYER_HALF_WIDTH);

  for (let by = y0; by <= y1; by++) {
    for (let bz = z0; bz <= z1; bz++) {
      for (let bx = x0; bx <= x1; bx++) {
        if (!world.isSolid(bx, by, bz)) continue;
        // Überlappung mit dem (evtl. schon korrigierten) Spieler-Quader prüfen
        if (
          bx + 1 <= position.x - PLAYER_HALF_WIDTH + EPS ||
          bx >= position.x + PLAYER_HALF_WIDTH - EPS ||
          by + 1 <= position.y + EPS ||
          by >= position.y + PLAYER_HEIGHT - EPS ||
          bz + 1 <= position.z - PLAYER_HALF_WIDTH + EPS ||
          bz >= position.z + PLAYER_HALF_WIDTH - EPS
        ) {
          continue;
        }
        hit = true;
        if (axis === 'x') {
          position.x =
            delta > 0
              ? bx - PLAYER_HALF_WIDTH - EPS
              : bx + 1 + PLAYER_HALF_WIDTH + EPS;
        } else if (axis === 'y') {
          position.y = delta > 0 ? by - PLAYER_HEIGHT - EPS : by + 1 + EPS;
        } else {
          position.z =
            delta > 0
              ? bz - PLAYER_HALF_WIDTH - EPS
              : bz + 1 + PLAYER_HALF_WIDTH + EPS;
        }
      }
    }
  }
  return hit;
}
