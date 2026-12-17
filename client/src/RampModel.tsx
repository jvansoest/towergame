// One run of a car ramp: a straight road slanting across
// the row, dropping one floor, in a garage back wall with
// a hazard band, a sign, and a lamp — SimTower style. The
// road follows the shared path in ./rampPath, so the cars
// ride the same slope the model draws.

import { useMemo } from "react";

import { CELL_H, CELL_W, DEPTH, DAY, NIGHT } from "./dims";
import { box, paintTexture } from "./paint";
import { RAMP_ROAD_D, rampPoint } from "./rampPath";

const ROAD_T = 0.16;
const KERB_H = 0.22;
const KERB_W = 0.12;
const ROAD = "#a9b0bb";
const KERB = "#c9ced6";
const DASH = "#e8eaed";

// The garage wall, painted once per width. Grey concrete
// with seams, a hazard band on a white skirting, a blue
// sign on a white panel, and a green ceiling lamp.
function paintWall(g: CanvasRenderingContext2D, w: number, h: number) {
  const k = h / 66; // designed 66 px tall, one floor
  box(g, 0, 0, w, h, "#b6bac1");
  [14, 26, 38].forEach((y) => box(g, 0, y * k, w, 1.5 * k, "#a2a7af"));
  // Hazard chevrons on a white skirting.
  box(g, 0, 53 * k, w, 13 * k, "#e8eaec");
  const band = 11 * k;
  const step = 9 * k;
  for (let x = -band, i = 0; x < w + band; x += step, i++) {
    const c = i % 2 ? "#d9c93f" : "#3f4136";
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x, 53 * k);
    g.lineTo(x + step, 53 * k);
    g.lineTo(x + step - band, 53 * k + band);
    g.lineTo(x - band, 53 * k + band);
    g.closePath();
    g.fill();
  }
  // Sign panel with a blue square.
  const px = w * 0.38;
  const pw = w * 0.18;
  box(g, px, 6 * k, pw, 34 * k, "#eef0f2");
  box(g, px + 3 * k, 9 * k, pw - 6 * k, 28 * k, "#2436c8");
  box(g, px + 3 * k, 9 * k, pw - 6 * k, 1.5 * k, "#cdd4f4");
  // Green lamp on a stem.
  const lx = w * 0.24;
  box(g, lx - k, 6 * k, 2 * k, 4 * k, "#6a7078");
  box(g, lx - 8 * k, 10 * k, 16 * k, 8 * k, "#2fd24e");
  box(g, lx - 4 * k, 12 * k, 8 * k, 4 * k, "#97f7ac");
}

// The straight stretch of road: a slanted box with kerbs
// and a dashed centre line.
export default function RampModel({
  width,
  lit = false,
}: {
  width: number;
  lit?: boolean;
}) {
  const art = useMemo(() => paintTexture(width, CELL_H, paintWall), [width]);
  const a = rampPoint(width, 0);
  const b = rampPoint(width, 1);
  const len = Math.hypot(b.x - a.x, b.y - a.y) + CELL_W;
  // Face up-slope so kerbs stay on top.
  const angle = Math.atan2(a.y - b.y, a.x - b.x);
  const dashes = Math.floor(len / 0.9);
  return (
    <group>
      <mesh position={[0, 0, -DEPTH / 2 + 0.25]}>
        <planeGeometry args={[width, CELL_H]} />
        <meshBasicMaterial
          map={art}
          color={lit ? DAY : NIGHT}
          toneMapped={false}
        />
      </mesh>
      <group
        position={[(a.x + b.x) / 2, (a.y + b.y) / 2, a.z]}
        rotation={[0, 0, angle]}
      >
        <mesh>
          <boxGeometry args={[len, ROAD_T, RAMP_ROAD_D]} />
          <meshStandardMaterial color={ROAD} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh
            key={s}
            position={[0, KERB_H / 2, (s * (RAMP_ROAD_D - KERB_W)) / 2]}
          >
            <boxGeometry args={[len, KERB_H, KERB_W]} />
            <meshStandardMaterial color={KERB} />
          </mesh>
        ))}
        {Array.from({ length: dashes }, (_, i) => (
          <mesh
            key={i}
            position={[(i + 0.5) * (len / dashes) - len / 2, KERB_H / 2, 0]}
          >
            <boxGeometry args={[0.45, 0.04, 0.08]} />
            <meshStandardMaterial color={DASH} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
