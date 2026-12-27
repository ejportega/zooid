import { TAU, range, wave } from "../shape.js";
import { surface } from "./bell.js";

const COUNT = 10;

/** Long arms that hang from the rim and trail behind every stroke. They get longer as it grows. */
export default {
  name: "arms",
  by: "ejportega",
  from: 0,
  share: 4,
  strands: (size) =>
    range(COUNT, (i) => {
      const round = ((i + 0.5) / COUNT) * TAU;
      const length = (1.15 + 1.9 * size) * (0.8 + 0.2 * Math.cos(i * 2.4));
      return {
        name: `arm on its ${Math.sin(round) > 0 ? "left" : "right"} side`,
        path: (u, t) => {
          const [x, y, z] = surface(1, round, t - u * 0.35);
          const swing = 0.17 * u ** 0.8 * wave(t, u * 1.1 + i * 0.13) + 0.1 * u * Math.sin(u * 7 + i * 2);
          const flare = 1 + 0.34 * Math.sin(u * 2.2) - 0.25 * u;
          return [
            x * flare + Math.cos(round) * swing,
            y - u * length + 0.05 * u * wave(t, 0.3 + u),
            z * flare - Math.sin(round) * swing,
          ];
        },
        points: 40,
        colour: [0.3, 0.92, 0.85],
        width: 0.013,
        light: 0.75,
        taper: true,
        beads: 26,
        share: 1,
      };
    }),
};
