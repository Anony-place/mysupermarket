import { ColliderBox } from '../game/types';

export interface Waypoint2D {
  x: number;
  z: number;
}

/**
 * Smooth circle-vs-AABB pushout so players, shoppers, thieves, and staff glide cleanly around
 * shelving gondolas, bakery ovens, checkout counters, and store walls.
 */
export function resolveCircleAABB(
  cx: number,
  cz: number,
  radius: number,
  box: ColliderBox,
): { x: number; z: number } {
  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x: cx, z: cz };
  }

  if (distSq < 1e-8) {
    const leftPen = cx - box.minX;
    const rightPen = box.maxX - cx;
    const topPen = cz - box.minZ;
    const bottomPen = box.maxZ - cz;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) return { x: box.minX - radius, z: cz };
    if (minPen === rightPen) return { x: box.maxX + radius, z: cz };
    if (minPen === topPen) return { x: cx, z: box.minZ - radius };
    return { x: cx, z: box.maxZ + radius };
  }

  const dist = Math.sqrt(distSq);
  const push = radius - dist;
  return {
    x: cx + (dx / dist) * push,
    z: cz + (dz / dist) * push,
  };
}

/**
 * Multi-Wing Mega-Plaza Waypoint Router:
 * - Automatic sliding glass storefront doors: x = -1.8, z = 9.2
 * - Wide West Artisan Wing Archway: x = -11.0, z = 2.0 / 6.2 / -8.4
 * - Far-West Mega Food Court Archway: x = -22.2, z = 2.0 / 6.2 / -8.4
 * - East Luxury Galleria Archway: x = 12.0, z = -7.0
 * - North Warehouse Double Doors: x = -5.4, z = -9.8
 * - Wide horizontal concourses: front z = 6.2, back z = -8.4
 */
export function buildMarketPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): Waypoint2D[] {
  const pts: Waypoint2D[] = [];

  const fromOutside = fromZ > 9.4;
  const toOutside = toZ > 9.4;
  const fromElectronics = fromX > 27.6 && fromZ < -2.6;
  const toElectronics = toX > 27.6 && toZ < -2.6;
  const fromGalleria = fromX > 12.1 && fromX <= 27.6 && fromZ < -2.6;
  const toGalleria = toX > 12.1 && toX <= 27.6 && toZ < -2.6;
  const fromColdStorage = fromX < -26.5 && fromZ < -9.8;
  const toColdStorage = toX < -26.5 && toZ < -9.8;
  const fromWarehouse = fromZ < -10.0 && !fromGalleria && !fromElectronics && !fromColdStorage;
  const toWarehouse = toZ < -10.0 && !toGalleria && !toElectronics && !toColdStorage;

  // 1. Entering from South Outdoor Plaza through automatic glass sliding doors
  if (fromOutside && !toOutside) {
    pts.push({ x: -1.8, z: 10.6 });
    pts.push({ x: -1.8, z: 7.4 });
  }

  // 1b. Exiting NW Cold Storage through insulated West Warehouse curtain (x = -26.5, z = -13.0)
  if (fromColdStorage && !toColdStorage) {
    pts.push({ x: -27.8, z: -13.0 });
    pts.push({ x: -24.8, z: -13.0 });
    if (!toWarehouse) {
      pts.push({ x: -5.4, z: -10.6 });
      pts.push({ x: -5.4, z: -8.4 });
    }
  }

  // 2. Exiting North Warehouse through double swinging stock doors
  if (fromWarehouse && !toWarehouse && !toColdStorage) {
    pts.push({ x: -5.4, z: -10.6 });
    pts.push({ x: -5.4, z: -8.4 });
  }

  // 2a. Exiting Far-East Electronics Wing through neon archway (x = 27.6, z = -9.7)
  if (fromElectronics && !toElectronics) {
    pts.push({ x: 29.0, z: -9.7 });
    pts.push({ x: 25.8, z: -9.7 });
    if (!toGalleria) {
      pts.push({ x: 13.6, z: -7.0 });
      pts.push({ x: 10.2, z: -7.0 });
    }
  }

  // 2b. Exiting NE Luxury Galleria through gold East Archway (x = 12.0, z = -7.0)
  if (fromGalleria && !toGalleria && !toElectronics) {
    pts.push({ x: 13.6, z: -7.0 });
    pts.push({ x: 10.2, z: -7.0 });
  }

  const startX = pts.length > 0 ? pts[pts.length - 1].x : fromX;
  const startZ = pts.length > 0 ? pts[pts.length - 1].z : fromZ;

  // 3a. Heading into Far-East Electronics Wing via Galleria -> Neon Archway (27.6, -9.7)
  if (toElectronics && !fromElectronics) {
    if (!fromGalleria) {
      if (startZ > -5.5 && startX < 9.0) {
        pts.push({ x: startX, z: -8.2 });
      }
      pts.push({ x: 10.2, z: -7.0 });
      pts.push({ x: 13.8, z: -7.0 });
    }
    pts.push({ x: 25.8, z: -9.7 });
    pts.push({ x: 29.2, z: -9.7 });
    pts.push({ x: toX, z: toZ });
    return compactPoints(pts);
  }

  // 3b. Heading into NE Luxury Galleria through gold East Archway
  if (toGalleria && !fromGalleria && !fromElectronics) {
    if (startZ > -5.5 && startX < 9.0) {
      pts.push({ x: startX, z: -8.2 });
    }
    pts.push({ x: 10.2, z: -7.0 });
    pts.push({ x: 13.8, z: -7.0 });
    pts.push({ x: toX, z: toZ });
    return compactPoints(pts);
  }

  // 4a. Heading into NW Cold Storage Wing via North Warehouse -> Freezer Curtain (-26.5, -13.0)
  if (toColdStorage && !fromColdStorage) {
    if (!fromWarehouse) {
      if (startZ > -8.2) {
        const safeLaneX = startX < -9.5 ? -10.4 : startX < -3.0 ? -4.4 : 3.6;
        pts.push({ x: safeLaneX, z: -8.4 });
      }
      pts.push({ x: -5.4, z: -8.4 });
      pts.push({ x: -5.4, z: -10.6 });
    }
    pts.push({ x: -24.8, z: -13.0 });
    pts.push({ x: -28.0, z: -13.0 });
    pts.push({ x: toX, z: toZ });
    return compactPoints(pts);
  }

  // 4b. Heading into North Warehouse
  if (toWarehouse && !fromWarehouse && !fromColdStorage) {
    if (startZ > -8.2) {
      const safeLaneX = startX < -9.5 ? -10.4 : startX < -3.0 ? -4.4 : 3.6;
      pts.push({ x: safeLaneX, z: -8.4 });
    }
    pts.push({ x: -5.4, z: -8.4 });
    pts.push({ x: -5.4, z: -10.6 });
    pts.push({ x: toX, z: toZ });
    return compactPoints(pts);
  }

  // 5. Heading out to South Farmers Market Plaza / Cafe / SW Garden / Exit
  if (toOutside && !fromOutside) {
    if (startZ < 6.0) {
      const safeLaneX = startX < -9.5 ? -11.4 : startX < -3.0 ? -4.4 : 3.6;
      pts.push({ x: safeLaneX, z: 6.2 });
    }
    pts.push({ x: -1.8, z: 7.4 });
    pts.push({ x: -1.8, z: 10.8 });
    pts.push({ x: toX, z: toZ });
    return compactPoints(pts);
  }

  // 6. Indoor cross-aisle, West Artisan Wing & Food Court routing via clean horizontal concourses
  if (!toOutside && !fromOutside && !toGalleria && !fromGalleria) {
    const crossingFoodCourt = (startX < -22.0 && toX > -19.5) || (startX > -19.5 && toX < -22.0);
    const crossingWestArch = (startX < -10.2 && toX > -8.2) || (startX > -8.2 && toX < -10.2);
    const crossingCenter = (startX < -2.4 && toX > 1.2) || (startX > 1.2 && toX < -2.4);
    const crossingEast = (startX < 4.5 && toX > 7.5) || (startX > 7.5 && toX < 4.5);

    if (crossingFoodCourt || crossingWestArch || crossingCenter || crossingEast) {
      const viaFront = Math.abs(startZ - 6.2) + Math.abs(toZ - 6.2);
      const viaBack = Math.abs(startZ - -8.4) + Math.abs(toZ - -8.4);
      const corridorZ = viaFront <= viaBack ? 6.2 : -8.4;
      pts.push({ x: startX, z: corridorZ });
      pts.push({ x: toX, z: corridorZ });
    }
  }

  pts.push({ x: toX, z: toZ });
  return compactPoints(pts);
}

function compactPoints(points: Waypoint2D[]): Waypoint2D[] {
  const result: Waypoint2D[] = [];
  for (const p of points) {
    const prev = result[result.length - 1];
    if (prev && Math.hypot(prev.x - p.x, prev.z - p.z) < 0.35) {
      continue;
    }
    result.push(p);
  }
  return result;
}
