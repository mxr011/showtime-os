/**
 * Pure geometry for window gestures (unit-tested). The Window component applies the
 * result straight to the element's style during a gesture and commits on release,
 * so React never re-renders per pointer move.
 */
import type { Bounds, Size } from "../store/windows.ts";

export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export const EDGES: Edge[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

/** New bounds while resizing from `edge` by (dx, dy), honouring minimum size and the work area. */
export function resizeBounds(start: Bounds, edge: Edge, dx: number, dy: number, min: Size, area: Bounds): Bounds {
  let { x, y, w, h } = start;
  const right = start.x + start.w;
  const bottom = start.y + start.h;
  if (edge.includes("e")) w = Math.min(Math.max(min.w, start.w + dx), area.x + area.w - start.x);
  if (edge.includes("s")) h = Math.min(Math.max(min.h, start.h + dy), area.y + area.h - start.y);
  if (edge.includes("w")) {
    x = Math.min(Math.max(area.x, start.x + dx), right - min.w);
    w = right - x;
  }
  if (edge.includes("n")) {
    y = Math.min(Math.max(area.y, start.y + dy), bottom - min.h);
    h = bottom - y;
  }
  return { x, y, w, h };
}

/**
 * Dragging a maximised window restores it under the pointer: the pointer keeps the same
 * relative position across the title bar.
 */
export function unmaximizeUnderPointer(restore: Bounds, area: Bounds, px: number, py: number): Bounds {
  const ratio = (px - area.x) / area.w;
  return { ...restore, x: Math.round(px - restore.w * ratio), y: Math.max(area.y, py - 14) };
}
