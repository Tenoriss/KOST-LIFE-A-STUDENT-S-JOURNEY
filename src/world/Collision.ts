export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y0: number;
  y1: number;
  kind?: string;
}

/**
 * 2D circle-vs-AABB collision used for all gameplay movement. The world keeps
 * its colliders in metres; the player is modelled as a small capsule footprint.
 */
export class CollisionWorld {
  readonly boxes: BoxCollider[] = [];

  addBox(minX: number, maxX: number, minZ: number, maxZ: number, y0 = 0, y1 = Infinity, kind = '') {
    if (maxX - minX <= 0.001 || maxZ - minZ <= 0.001) return;
    this.boxes.push({ minX, maxX, minZ, maxZ, y0, y1, kind });
  }

  addCircle(x: number, z: number, radius: number, kind = 'circle') {
    this.addBox(x - radius, x + radius, z - radius, z + radius, 0, Infinity, kind);
  }

  clear() {
    this.boxes.length = 0;
  }

  count(): number {
    return this.boxes.length;
  }

  moveCircle(x: number, z: number, radius: number, dx: number, dz: number) {
    let nx = x + dx;
    let nz = z + dz;
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const box of this.boxes) {
        const closestX = THREE_CLAMP(nx, box.minX, box.maxX);
        const closestZ = THREE_CLAMP(nz, box.minZ, box.maxZ);
        let ddx = nx - closestX;
        let ddz = nz - closestZ;
        const distSq = ddx * ddx + ddz * ddz;
        if (distSq >= radius * radius) continue;
        if (distSq < 1e-8) {
          const left = nx - box.minX;
          const right = box.maxX - nx;
          const top = nz - box.minZ;
          const bottom = box.maxZ - nz;
          const min = Math.min(left, right, top, bottom);
          if (min === left) nx = box.minX - radius;
          else if (min === right) nx = box.maxX + radius;
          else if (min === top) nz = box.minZ - radius;
          else nz = box.maxZ + radius;
        } else {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          nx += (ddx / dist) * push;
          nz += (ddz / dist) * push;
        }
        moved = true;
      }
      if (!moved) break;
    }
    return { x: nx, z: nz };
  }

  /** Returns true when a circle at the given position overlaps any collider. */
  overlaps(x: number, z: number, radius: number) {
    for (const box of this.boxes) {
      const closestX = THREE_CLAMP(x, box.minX, box.maxX);
      const closestZ = THREE_CLAMP(z, box.minZ, box.maxZ);
      const ddx = x - closestX;
      const ddz = z - closestZ;
      if (ddx * ddx + ddz * ddz < radius * radius) return true;
    }
    return false;
  }

  /** Sample a point along a ray to find free floor space (used for respawns). */
  findFreeSpotNear(x: number, z: number, radius: number, maxDistance = 6): { x: number; z: number } | null {
    for (let ring = 0; ring < maxDistance; ring += 0.5) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const px = x + Math.cos(angle) * ring;
        const pz = z + Math.sin(angle) * ring;
        if (!this.overlaps(px, pz, radius)) return { x: px, z: pz };
      }
    }
    return null;
  }
}

function THREE_CLAMP(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}
