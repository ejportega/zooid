import { TAU, range, wave } from "../shape.js";
import { surface } from "./bell.js";

const COUNT = 12;

/** Small hooks around the rim, each with a light at the end. */
export default {
  name: "lanterns",
  by: "ejportega",
  from: 200,
  share: 2,
  strands: () =>
    range(COUNT, (i) => {
      const round = ((i + 0.5) / COUNT) * TAU;
      return {
        name: `lantern on its ${Math.sin(round) > 0 ? "left" : "right"} side`,
        path: (u, t) => {
          const [x, y, z] = surface(0.96, round, t);
          const out = 1 + 0.16 * Math.sin(u * 1.5);
          const swing = 0.04 * u * wave(t, 0.2 + i / COUNT);
          return [x * out + swing, y - 0.02 - 0.26 * u * u, z * out];
        },
        points: 10,
        colour: [1, 0.86, 0.5],
        width: 0.009,
        light: 0.8,
        tip: 0.06,
        share: 1,
      };
    }),
};
