import { TAU, range, smooth, stroke } from "../shape.js";

const LOBES = 12;

/**
 * A point on the bell. `down` goes from 0 at the top to 1 at the rim. `round` is the angle:
 * 0 faces you, and it grows towards the creature's left, which is your right.
 */
export function surface(down, round, t) {
  // The squeeze starts at the top and reaches the rim a moment later.
  const squeeze = stroke(t, down * 0.09);
  const slope = down * 1.98;
  const radius = Math.sin(slope) * (1.02 - 0.26 * squeeze * down ** 1.6);
  const lobe = Math.abs(Math.cos((round * LOBES) / 2)) * smooth(0.8, 1, down);
  return [
    Math.sin(round) * radius,
    Math.cos(slope) * (0.9 + 0.1 * squeeze) - 0.07 * lobe + 0.06 * squeeze,
    Math.cos(round) * radius,
  ];
}

export default {
  name: "bell",
  by: "ejportega",
  from: 0,
  share: 5,
  strands: () => [
    ...range(48, (i) => ({
      name: "bell",
      path: (u, t) => surface(0.05 + u * 0.95, (i / 48) * TAU, t),
      points: 18,
      colour: [0.16, 0.72, 0.74],
      width: i % 2 ? 0.004 : 0.007,
      light: i % 2 ? 0.16 : 0.34,
      fine: i % 2 === 1,
      share: 1,
    })),
    ...[1, 0.93].map((down, i) => ({
      name: i ? "hem of the bell" : "rim of the bell",
      path: (u, t) => surface(down, u * TAU, t),
      points: 97,
      colour: [0.35, 1, 0.92],
      width: i ? 0.006 : 0.014,
      light: i ? 0.35 : 1,
      share: i ? 3 : 5,
    })),
  ],
  skin: { at: (u, v, t) => surface(u, v * TAU, t), colour: [0.1, 0.62, 0.7] },
};
