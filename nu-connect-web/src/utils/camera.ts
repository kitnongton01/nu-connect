import type { Point2D } from '../types';

type Size = { width: number; height: number };

function center(position: number, visible: number, world: number): number {
  if (visible >= world) return (world - visible) / 2;
  return Math.max(0, Math.min(world - visible, position - visible / 2));
}

export function computeCameraTarget(world: Size, view: Size, player: Point2D) {
  const zoom = view.width < 640
    ? Math.max(0.74, view.height / world.height)
    : Math.max(view.width / world.width, view.height / world.height, 0.84);
  return {
    x: center(player.x, view.width / zoom, world.width),
    y: center(player.y, view.height / zoom, world.height),
    zoom,
  };
}
