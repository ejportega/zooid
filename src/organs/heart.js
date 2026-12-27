import { TAU, range, stroke } from "../shape.js";

/** Four rings of warm light inside the bell, like a moon jelly's. They swell with every stroke. */
export default {
  name: "heart",
  by: "ejportega",
  from: 0,
  share: 0.3,
  strands: () =>
    range(4, (i) => {
      const round = (i / 4) * TAU;
      return {
        name: "heart",
        path: (u, t) => {
          const swell = 0.85 + 0.2 * stroke(t, 0.05);
          const around = u * TAU;
          const angle = round + 0.5 * swell * Math.sin(around);
          const out = 0.21 - 0.05 * swell * Math.cos(around);
          return [Math.sin(angle) * out, 0.44 + 0.12 * swell * Math.cos(around), Math.cos(angle) * out];
        },
        points: 49,
        colour: [1, 0.62, 0.3],
        width: 0.02,
        light: 0.22,
        share: 1,
      };
    }),
};
