import { TAU, range, wave } from "../shape.js";
import { surface } from "./bell.js";

const COUNT = 36;

/** A curtain of threads, longer than everything else. */
export default {
  name: "veil",
  by: "ejportega",
  from: 1000,
  share: 4,
  strands: (size) =>
    range(COUNT, (i) => {
      const round = ((i + 0.2) / COUNT) * TAU;
      const length = 1.2 + 2.6 * size * (0.75 + 0.25 * Math.sin(i * 1.9));
      return {
        name: "veil",
        path: (u, t) => {
          const [x, y, z] = surface(1, round, t - u * 0.5);
          const drift = 0.13 * u * wave(t, u * 1.6 + i * 0.21);
          const narrow = 1 - 0.45 * u;
          return [x * narrow + Math.cos(round) * drift, y - u * length, z * narrow - Math.sin(round) * drift];
        },
        points: 30,
        colour: [0.5, 0.66, 1],
        width: 0.005,
        light: 0.3,
        taper: true,
        share: 1,
      };
    }),
};
