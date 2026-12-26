import type { ReactNode } from "react";

// The room is a grid of 10 by 10: a runs down to the right, b down to the left. Heights are in pixels
// of the 1000 by 670 picture.
export const WIDE = 1000;
export const TALL = 670;
const TILE = 46;
export const X = (a: number, b: number) => 500 + (a - b) * TILE;
export const Y = (a: number, b: number) => 170 + ((a + b) * TILE) / 2;

/** A colour made darker (f under 1) or lighter (over 1). */
export function shade(hex: string, f: number) {
  const part = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1));
  };
  return `rgb(${part(1)} ${part(3)} ${part(5)})`;
}

/** Flat drawing on a surface that faces the lower left: walls along a, fronts of desks. */
export const alongA = (a: number, b: number, z = 0) => `matrix(1 .5 0 1 ${X(a, b)} ${Y(a, b) - z})`;
/** Flat drawing on a surface that faces the lower right, starting at its left end. */
export const alongB = (a: number, b: number, z = 0) =>
  `matrix(1 -.5 0 1 ${X(a, b)} ${Y(a, b) - z})`;
/** Flat drawing lying down, on the floor or on a table. */
export const lying = (a: number, b: number, z = 0) =>
  `matrix(1 .5 -1 .5 ${X(a, b)} ${Y(a, b) - z})`;

/** A block: where it starts, how wide and deep it is on the grid, how high, and what it stands on. */
export function Box(p: {
  a: number;
  b: number;
  w: number;
  d: number;
  h: number;
  up?: number;
  color: string;
  top?: string;
  glow?: string;
}) {
  const { a, b, w, d, h, up = 0, color } = p;
  const q = (x: number, y: number, z: number) => `${X(x, y)} ${Y(x, y) - z - up}`;
  return (
    <>
      <path
        d={`M${q(a, b + d, h)}L${q(a + w, b + d, h)}L${q(a + w, b + d, 0)}L${q(a, b + d, 0)}z`}
        fill={p.glow ?? shade(color, 0.82)}
      />
      <path
        d={`M${q(a + w, b, h)}L${q(a + w, b + d, h)}L${q(a + w, b + d, 0)}L${q(a + w, b, 0)}z`}
        fill={shade(color, 0.64)}
      />
      <path
        d={`M${q(a, b, h)}L${q(a + w, b, h)}L${q(a + w, b + d, h)}L${q(a, b + d, h)}z`}
        fill={p.top ?? shade(color, 1.12)}
      />
      {/* the edge that catches the light */}
      <path
        d={`M${q(a, b + d, h)}L${q(a + w, b + d, h)}L${q(a + w, b, h)}`}
        fill="none"
        stroke="#fff"
        strokeOpacity=".28"
      />
    </>
  );
}

/** A soft shadow on the floor under something. */
export const Shadow = ({ a, b, w, d }: { a: number; b: number; w: number; d: number }) => (
  <rect
    transform={lying(a, b)}
    x="-5"
    y="-3"
    width={w * TILE + 14}
    height={d * TILE + 14}
    rx="10"
    fill="#1b1430"
    opacity=".24"
  />
);

/** One layer of the room. Layers and cats stack by how near they are, so a cat can walk behind a desk. */
export function Layer({ near, children }: { near: number; children: ReactNode }) {
  return (
    <svg
      className="layer"
      style={{ zIndex: Math.round(near * 10) }}
      viewBox={`0 0 ${WIDE} ${TALL}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
