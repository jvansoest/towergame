// Standalone preview of the car ramp: two stacked runs
// with cars riding the shared path, over a slice of
// basement. Open /ramp.html while the dev server runs.

import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";

import RampModel from "./RampModel";
import { rampPose } from "./rampPath";
import type { RampView } from "./protocol";
import { CELL_W } from "./dims";

const GRID_W = 20;
const LEG = 2.4; // seconds per run
const RUNS: RampView[] = [
  { floor: -1, col: 6, width: 8 },
  { floor: -2, col: 6, width: 8 },
];

function Car({ offset, colour }: { offset: number; colour: string }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const e = (clock.elapsedTime + offset) % (LEG * 4);
    const leg = Math.floor(e / LEG); // 0,1 drive down; 2,3 back up
    const down = leg < 2;
    const run = RUNS[leg % 2];
    // Descending cars face left, ascending ones right.
    const dir = down ? -1 : 1;
    const p = rampPose(run, down ? e % LEG / LEG : 1 - ((e % LEG) / LEG), dir, GRID_W);
    g.position.set(p.x, p.y + 0.16, p.z);
    g.scale.x = dir < 0 ? -1 : 1;
    g.rotation.set(0, p.yaw, p.pitch);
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
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} position={[x, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.12, 10]} />
          <meshStandardMaterial color="#1f2229" />
        </mesh>
      ))}
    </group>
  );
}

function RampPreview() {
  return (
    <Canvas camera={{ position: [0, 0.5, 19], fov: 30 }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[8, 15, 10]} intensity={2.2} />
      {/* Shifted up so the two basement rows centre the view. */}
      <group position={[0, 3, 0]}>
        <mesh position={[0, -3, -1.62]}>
          <planeGeometry args={[90, 26]} />
          <meshBasicMaterial color="#3c2f24" />
        </mesh>
        {[0, -1, -2].map((f) => (
          <mesh key={f} position={[0, f * 3 + 0.15, 0]}>
            <boxGeometry args={[34, 0.3, 3]} />
            <meshStandardMaterial color={f < 0 ? "#2b2f38" : "#6b7280"} />
          </mesh>
        ))}
        {RUNS.map((r) => (
          <group key={r.floor} position={[0, (r.floor + 0.5) * 3, 0]}>
            <RampModel width={r.width * CELL_W} lit />
          </group>
        ))}
        <Car offset={0} colour="#c0392b" />
        <Car offset={1.6} colour="#2f6f9f" />
        <Car offset={3.2} colour="#e0b23a" />
      </group>
    </Canvas>
  );
}

createRoot(document.getElementById("root")!).render(<RampPreview />);
