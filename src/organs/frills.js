import { TAU, range, smooth, wave } from "../shape.js";

const COUNT = 4;

/** Ruffled ribbons under the mouth. */
export default {
  name: "frills",
  by: "ejportega",
  from: 25,
  share: 3,
  strands: (size) =>
    range(COUNT, (i) => {
      const round = ((i + 0.25) / COUNT) * TAU;
      const length = 0.6 + 1.5 * size;
      const ribbon = (u, across, t) => {
        const ruffle = Math.sin(u * 34 + i + across) * 0.055 * smooth(0, 0.2, u);
        const sway = 0.12 * u * wave(t, u * 0.8 + i * 0.2);
        const out = 0.12 + 0.13 * Math.sin(u * 3) + across * (0.1 * (1 - u * 0.75)) + sway;
        const side = ruffle * across + 0.1 * u * Math.sin(u * 5 + i * 1.7);
        return [
          Math.sin(round) * out + Math.cos(round) * side,
          -0.05 - u * length + 0.04 * wave(t, 0.2 + u * 0.5),
          Math.cos(round) * out - Math.sin(round) * side,
        ];
      };
      const strand = { name: "frill under its mouth", colour: [1, 0.55, 0.66], taper: true };
      return [
        ...[-1, 1].map((edge) => ({ ...strand, path: (u, t) => ribbon(u, edge, t), points: 64, width: 0.011, light: 0.7, share: 6 })),
        ...range(30, (k) => ({
          ...strand,
          path: (u, t) => ribbon(k / 30, u * 2 - 1, t),
          points: 4,
          width: 0.005,
          light: 0.25,
          share: 1,
          fine: true,
        })),
      ];
    }).flat(),
};
