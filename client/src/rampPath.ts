// The shape of one car-ramp run: a straight road slanting
// across the row, high at the right and low at the left —
// SimTower style. Between runs the car crosses the floor
// flat. The road model and the cars both follow this one
// path, so riders stay on the slope the model draws.
// Progress t runs 0..1 from the run's top edge to its bottom.

import { CELL_H, CELL_W, FLOOR_T } from "./dims";
import type { RampView } from "./protocol";

export const RAMP_ROAD_D = 2; // road depth, front to back
const ROAD_Z = 0.5; // where the floor roads run

export type PathPoint = { x: number; y: number; z: number };
export type RampPose = PathPoint & { yaw: number; pitch: number };

// Columns where a run starts and ends, at the top and bottom
// of its row. Mirrors the server's Ramp.
export function topCol(r: RampView) {
  return r.col + r.width - 1;
}
export function botCol(r: RampView) {
  return r.col;
}

// Half the span between the end cell centres.
export function rampHalf(width: number): number {
  return (width / CELL_W / 2 - 0.5) * CELL_W;
}

// The road surface at progress t, in the run's local frame:
// x across the row, y from the slab above to the slab below.
export function rampPoint(width: number, t: number): PathPoint {
  const c = Math.min(Math.max(t, 0), 1);
  const half = rampHalf(width);
  return {
    x: half * (1 - 2 * c),
    y: FLOOR_T + CELL_H / 2 - CELL_H * c,
    z: ROAD_Z,
  };
}

// How a car sits on the road at progress t: position plus the
// heading there. dir is the car's facing (+1 right, -1 left);
// leaving cars walk the same path backwards.
export function rampLocal(
  width: number,
  t: number,
  dir: number,
): RampPose {
  const c = Math.min(Math.max(t, 0), 1);
  const e = 0.002;
  const p = rampPoint(width, c);
  const q = rampPoint(width, c + e);
  const r = rampPoint(width, c - e);
  let tx = q.x - r.x,
    ty = q.y - r.y,
    tz = q.z - r.z;
  const l = Math.hypot(tx, ty, tz) || 1;
  // The tangent climbs with t, toward the low left end; a
  // car facing right walks the path backwards.
  const m = -dir;
  tx = (tx / l) * m;
  ty = (ty / l) * m;
  tz = (tz / l) * m;
  return {
    ...p,
    // A mirrored car (scale.x = -1) faces -x before rotating,
    // so its yaw and pitch read off the reversed heading.
    yaw: dir > 0 ? Math.atan2(-tz, tx) : Math.atan2(tz, -tx),
    pitch:
      dir > 0
        ? Math.atan2(ty, Math.hypot(tx, tz))
        : Math.atan2(-ty, Math.hypot(tx, tz)),
  };
}

// The same pose in world space, for a car on this run.
export function rampPose(
  run: RampView,
  t: number,
  dir: number,
  gridWidth: number,
): RampPose {
  const p = rampLocal(run.width * CELL_W, t, dir);
  return {
    x: (run.col + run.width / 2 - gridWidth / 2) * CELL_W + p.x,
    y: (run.floor + 0.5) * CELL_H + p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
  };
}
