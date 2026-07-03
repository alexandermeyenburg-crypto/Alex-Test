// Registry für beschießbare Ziele (Phase 6: Gegner registrieren sich hier).
// Ein Damageable braucht: getAABB() → {min:{x,y,z}, max:{x,y,z}} und
// takeDamage(amount, point).

export const damageables = new Set();

export function registerDamageable(d) {
  damageables.add(d);
}

export function unregisterDamageable(d) {
  damageables.delete(d);
}

// Slab-Test Strahl gegen AABB. @returns Distanz t ≥ 0 oder null
export function rayAABB(origin, dir, min, max) {
  let tmin = 0;
  let tmax = Infinity;
  for (const a of ['x', 'y', 'z']) {
    const inv = 1 / dir[a];
    let t1 = (min[a] - origin[a]) * inv;
    let t2 = (max[a] - origin[a]) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

/** Nächstes getroffenes Ziel entlang des Strahls oder null */
export function raycastDamageables(origin, dir, maxDist) {
  let best = null;
  for (const d of damageables) {
    const box = d.getAABB();
    const t = rayAABB(origin, dir, box.min, box.max);
    if (t !== null && t <= maxDist && (!best || t < best.dist)) {
      best = { target: d, dist: t };
    }
  }
  if (best) {
    best.point = {
      x: origin.x + dir.x * best.dist,
      y: origin.y + dir.y * best.dist,
      z: origin.z + dir.z * best.dist,
    };
  }
  return best;
}
