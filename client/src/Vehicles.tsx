// Cars in the garage: they follow the server, wind around
// the ramp drums, and stand still when parked.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";

import { vehicleTargets, useVehicleIds } from "./simsFeed";
import { CELL_H, CELL_W, FLOOR_T, colToX } from "./dims";
import { botCol, rampPose, topCol } from "./rampPath";
import type { RampView } from "./protocol";

const COLOURS = [
  "#c0392b",
  "#2f6f9f",
  "#e0b23a",
  "#3f8f5f",
  "#8a8f99",
  "#e8e2d0",
];
const CAR_Z = 0.5; // depth, in front of the wall
const WHEEL_R = 0.16;

export default function Vehicles({
  gridWidth,
  ramps,
}: {
  gridWidth: number;
  ramps?: RampView[];
}) {
  const ids = useVehicleIds();
  return (
    <>
      {ids.map((id) => (
        <Vehicle key={id} id={id} gridWidth={gridWidth} ramps={ramps} />
      ))}
    </>
  );
}

// The run a car is winding around, if any: the server walks
// runs as straight lines, so a sloped car strictly between
// two floors is on one. Returns null on the flat.
function runUnder(
  c: { x: number; y: number },
  slope: number,
  ramps?: RampView[],
): RampView | null {
  if (!ramps || Math.abs(slope) < 1e-9) return null;
  const floor = Math.floor(c.y);
  const frac = c.y - floor;
  if (frac < 1e-4 || frac > 1 - 1e-4) return null; // on a slab
  return (
    ramps.find((r) => {
      if (r.floor !== floor) return false;
      return (
        c.x >= Math.min(topCol(r), botCol(r)) - 0.01 &&
        c.x <= Math.max(topCol(r), botCol(r)) + 0.01
      );
    }) ?? null
  );
}

function Vehicle({
  id,
  gridWidth,
  ramps,
}: {
  id: number;
  gridWidth: number;
  ramps?: RampView[];
}) {
  const group = useRef<THREE.Group>(null);
  const cur = useRef<
    { x: number; y: number; yaw: number; pitch: number } | null
  >(null);
  const colour = COLOURS[id % COLOURS.length];
  const wheels = [-0.38, 0.38];

  useFrame((_, dt) => {
    const t = vehicleTargets.get(id);
    const g = group.current;
    if (!t || !g) return;
    if (!cur.current) cur.current = { x: t.x, y: t.y, yaw: 0, pitch: 0 };
    const c = cur.current;
    const k = 1 - Math.pow(0.0001, Math.min(dt, 0.1));
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    // On a run the car rides the winding path; elsewhere the
    // road is the straight line the server walks.
    const run = runUnder(c, t.slope, ramps);
    let x: number, y: number, z: number, yaw: number, pitch: number;
    if (run) {
      const tt = Math.min(
        Math.max((c.x - topCol(run)) / (botCol(run) - topCol(run)), 0),
        1,
      );
      const p = rampPose(run, tt, t.dir, gridWidth);
      x = p.x;
      y = p.y + WHEEL_R;
      z = p.z;
      yaw = p.yaw;
      pitch = p.pitch;
    } else {
      x = colToX(c.x, gridWidth);
      y = c.y * CELL_H + FLOOR_T + WHEEL_R;
      z = CAR_Z;
      yaw = 0;
      pitch = t.parked
        ? 0
        : Math.atan((t.slope * CELL_H) / CELL_W) * (t.dir < 0 ? -1 : 1);
    }
    // Ease the heading too, so the joins between stretches bend.
    c.yaw += shortest(yaw - c.yaw) * k;
    c.pitch += (pitch - c.pitch) * k;
    g.position.set(x, y, z);
    // Face the way it drives; lean into the slope.
    g.scale.x = t.dir < 0 ? -1 : 1;
    g.rotation.set(0, c.yaw, c.pitch);
  });

  return (
    <group ref={group}>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.25, 0.3, 0.6]} />
        <meshStandardMaterial color={colour} />
      </mesh>
      <mesh position={[-0.1, 0.45, 0]}>
        <boxGeometry args={[0.62, 0.24, 0.52]} />
        <meshStandardMaterial color={colour} />
      </mesh>
      <mesh position={[-0.1, 0.46, 0.27]}>
        <boxGeometry args={[0.5, 0.16, 0.02]} />
        <meshStandardMaterial color="#9fd0e6" />
      </mesh>
      {wheels.map((x) => (
        <mesh key={x} position={[x, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.12, 10]} />
          <meshStandardMaterial color="#1f2229" />
        </mesh>
      ))}
    </group>
  );
}

// Shortest arc between two angles, in -pi..pi.
function shortest(a: number) {
  return ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
}
