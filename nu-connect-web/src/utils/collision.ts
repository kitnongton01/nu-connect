import type { MapPortalSpec, MapPropSpec, MapZonesConfig, Point2D } from '../types';

const PLAYER_PADDING_X = 18;
const PLAYER_PADDING_Y = 10;

export function clampToWalkBounds(
  point: Point2D,
  bounds: MapZonesConfig['walkBounds']
): Point2D {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, point.x)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, point.y)),
  };
}

/**
 * Resolves ellipse collisions smoothly so the avatar slides around props instead of getting stuck.
 */
export function resolveWorldCollisions(
  candidate: Point2D,
  config: MapZonesConfig
): Point2D {
  let { x, y } = clampToWalkBounds(candidate, config.walkBounds);

  // Two passes stabilize corner cases near overlapping bounds
  for (let pass = 0; pass < 2; pass += 1) {
    for (const prop of config.props) {
      const rx = prop.collision.rx + PLAYER_PADDING_X;
      const ry = prop.collision.ry + PLAYER_PADDING_Y;
      const dx = x - prop.x;
      const dy = y - prop.y;
      const norm = Math.hypot(dx / rx, dy / ry);

      if (norm < 1) {
        if (norm < 0.0001) {
          y = prop.y + ry + 1;
        } else {
          const push = 1.005 / norm;
          x = prop.x + dx * push;
          y = prop.y + dy * push;
        }
      }
    }
    const clamped = clampToWalkBounds({ x, y }, config.walkBounds);
    x = clamped.x;
    y = clamped.y;
  }

  return { x, y };
}

export function findNearestInteractableProp(
  playerPos: Point2D,
  props: MapPropSpec[]
): MapPropSpec | null {
  let closest: MapPropSpec | null = null;
  let closestDist = Number.POSITIVE_INFINITY;

  for (const prop of props) {
    if (!prop.interaction) continue;
    const dist = Math.hypot(playerPos.x - prop.x, playerPos.y - prop.y);
    if (dist <= prop.interaction.radius && dist < closestDist) {
      closest = prop;
      closestDist = dist;
    }
  }

  return closest;
}

export function findPropInteractionStandPoint(
  prop: MapPropSpec,
  config: MapZonesConfig
): Point2D {
  const standY = prop.y + prop.collision.ry + 32;
  return resolveWorldCollisions({ x: prop.x, y: standY }, config);
}

export function findNearestPortal(
  playerPos: Point2D,
  portals: MapPortalSpec[]
): MapPortalSpec | null {
  let closest: MapPortalSpec | null = null;
  let closestDist = Number.POSITIVE_INFINITY;

  for (const portal of portals) {
    const dist = Math.hypot(playerPos.x - portal.x, playerPos.y - portal.y);
    if (dist <= portal.radius && dist < closestDist) {
      closest = portal;
      closestDist = dist;
    }
  }

  return closest;
}
