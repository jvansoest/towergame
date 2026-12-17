// A moving stair in the SimTower style: a pair of sloped
// belts — the up one nearer the camera, the down one
// behind — with scrolling treads, glass sides, and a
// handrail that rounds each newel and slips into the floor.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { CELL_W, ESC_DOWN_Z, ESC_UP_Z, FRONT_Z } from "./dims";

const TREAD_GAP = 0.36; // spacing of the ridges
const BELT_SPEED = 0.7; // world units per second
const RUN_D = 1.3; // one belt, front to back
const GLASS_Z = RUN_D / 2 - 0.05; // the balustrade, in front of the riders
const RAIL_H = 1; // handrail height above the belt
const RAIL_R = 0.045; // handrail thickness
const NEWEL_R = RAIL_H / 2; // the drum each end wraps round
const LAND_W = 1.0; // landing reach past the belt
const LAND_T = 0.3; // landing thickness, deep enough to bury the rail

type RunProps = {
  z: number; // lane centre, in model space
  dir: 1 | -1; // +1 carries up, -1 carries down
  angle: number;
  len: number;
  count: number;
  gap: number;
  rail: THREE.TubeGeometry;
};

// One sloped belt: truss, treads, glass, and handrail.
function Run({ z, dir, angle, len, count, gap, rail }: RunProps) {
  const treads = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const g = treads.current;
    if (!g) return;
    const off = (((clock.elapsedTime * BELT_SPEED * dir) % gap) + gap) % gap;
    g.children.forEach((m, i) => {
      m.position.x = -len / 2 + i * gap + off;
    });
  });

  return (
    <group position={[0, 0, z]}>
      <group rotation={[0, 0, angle]}>
        {/* The truss under the belt. */}
        <mesh position={[0, -0.34, 0]}>
          <boxGeometry args={[len + 0.3, 0.5, RUN_D * 0.9]} />
          <meshStandardMaterial color="#374151" />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[len, 0.1, RUN_D]} />
          <meshStandardMaterial color="#4b5563" />
        </mesh>
        {/* Ridges that crawl along the belt. */}
        <group ref={treads}>
          {Array.from({ length: count }).map((_, i) => (
            <mesh key={i} position={[-len / 2 + i * gap, 0.02, 0]}>
              <boxGeometry args={[gap * 0.35, 0.05, RUN_D * 0.92]} />
              <meshStandardMaterial color="#9ca3af" />
            </mesh>
          ))}
        </group>
        {/* Glass side, in front of the riders. */}
        <mesh position={[0, RAIL_H / 2, GLASS_Z]}>
          <planeGeometry args={[len, RAIL_H]} />
          <meshStandardMaterial
            color="#bfe3f5"
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </mesh>
      </group>
      {/* The handrail keeps its own, untilted line. */}
      <mesh geometry={rail}>
        <meshStandardMaterial color="#1f2937" />
      </mesh>
    </group>
  );
}

export default function EscalatorModel({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  // Sims ride between the end cell centres.
  const run = width - CELL_W;
  const len = Math.hypot(run, height);
  const angle = Math.atan2(height, run);
  const count = Math.max(1, Math.floor(len / TREAD_GAP));
  const gap = len / count;

  // The handrail: out of the lower floor, round the
  // newel, up the strand, over the upper newel, and
  // away into the landing, which swallows the end.
  const rail = useMemo(() => {
    const nx = -Math.sin(angle); // perpendicular, off the belt
    const ny = Math.cos(angle);
    const mid = RAIL_H - NEWEL_R; // newel centres ride here
    const ct = { x: run / 2 + mid * nx, y: height / 2 + mid * ny };
    const cb = { x: -run / 2 + mid * nx, y: -height / 2 + mid * ny };
    const aDeg = THREE.MathUtils.radToDeg(angle);

    // Sweep the lower wrap until it is half a slab deep.
    const sinBury = THREE.MathUtils.clamp(
      (-LAND_T / 2 - mid * Math.cos(angle)) / NEWEL_R,
      -1,
      1,
    );
    const bury = THREE.MathUtils.radToDeg(Math.asin(sinBury));

    const pts: THREE.Vector3[] = [];
    const arc = (cx: number, cy: number, from: number, to: number) => {
      const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 12));
      for (let i = 0; i <= steps; i++) {
        const t = THREE.MathUtils.degToRad(from + ((to - from) * i) / steps);
        pts.push(
          new THREE.Vector3(
            cx + NEWEL_R * Math.cos(t),
            cy + NEWEL_R * Math.sin(t),
            0,
          ),
        );
      }
    };

    // Out of the lower floor, round the newel, onto the strand.
    arc(cb.x, cb.y, 180 - bury, aDeg + 90);
    // Up the slope to the upper newel...
    const px = cb.x + NEWEL_R * nx;
    const py = cb.y + NEWEL_R * ny;
    const qx = ct.x + NEWEL_R * nx;
    const qy = ct.y + NEWEL_R * ny;
    const mids = Math.max(1, Math.ceil(Math.hypot(qx - px, qy - py) / 0.4));
    for (let i = 1; i < mids; i++) {
      pts.push(
        new THREE.Vector3(
          px + ((qx - px) * i) / mids,
          py + ((qy - py) * i) / mids,
          0,
        ),
      );
    }
    // ...over the newel, and down into the floor.
    arc(ct.x, ct.y, aDeg + 90, aDeg - 90);
    pts.push(
      new THREE.Vector3(
        ct.x - (NEWEL_R + LAND_T / 2 + 0.13) * nx,
        ct.y - (NEWEL_R + LAND_T / 2 + 0.13) * ny,
        0,
      ),
    );

    return new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts, false, "centripetal"),
      pts.length * 4,
      RAIL_R,
      8,
    );
  }, [run, height, angle]);

  const landD = ESC_UP_Z - ESC_DOWN_Z + RUN_D;
  const landZ = (ESC_UP_Z + ESC_DOWN_Z) / 2 - FRONT_Z;

  return (
    <group>
      {/* Landings at each floor. */}
      <mesh
        position={[-run / 2 - LAND_W / 2 + 0.05, -height / 2 - LAND_T / 2, landZ]}
      >
        <boxGeometry args={[LAND_W, LAND_T, landD]} />
        <meshStandardMaterial color="#6b7280" />
      </mesh>
      <mesh
        position={[run / 2 + LAND_W / 2 - 0.05, height / 2 - LAND_T / 2, landZ]}
      >
        <boxGeometry args={[LAND_W, LAND_T, landD]} />
        <meshStandardMaterial color="#6b7280" />
      </mesh>

      {/* Up in front, down behind. */}
      <Run
        z={ESC_UP_Z - FRONT_Z}
        dir={1}
        angle={angle}
        len={len}
        count={count}
        gap={gap}
        rail={rail}
      />
      <Run
        z={ESC_DOWN_Z - FRONT_Z}
        dir={-1}
        angle={angle}
        len={len}
        count={count}
        gap={gap}
        rail={rail}
      />
    </group>
  );
}
