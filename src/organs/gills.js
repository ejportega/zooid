import { add, cross, range, smooth, unit, wave } from "../shape.js";
import { surface } from "./bell.js";

const ORDER = ["top", "middle", "bottom"];
const BARBS = 22;

/** Feathers like an axolotl's: three on each side, a stem with barbs along it. */
export default {
  name: "gills",
  by: "ejportega",
  from: 0,
  share: 4,
  strands: (size) =>
    [1, -1].flatMap((side) =>
      ORDER.flatMap((order, row) => {
        const length = [0.92, 1.05, 0.8][row] * (0.72 + 0.4 * size);
        const lift = [1.05, 0.42, -0.12][row];
        const stem = (u, t) => {
          const root = surface([0.42, 0.58, 0.74][row], side * 1.72, t);
          const sway = 0.16 * u * wave(t, 0.15 + row * 0.08 + u * 0.3);
          const turn = lift + 0.75 * u * u + sway;
          return add(root, [side * Math.cos(turn) * u * length, Math.sin(turn) * u * length, -0.22 * u * length]);
        };
        const where = `${order} gill on its ${side > 0 ? "left" : "right"} side`;
        const barb = (at, edge) => (u, t) => {
          const root = stem(at, t);
          const along = unit(add(stem(at + 0.02, t), root, -1));
          const out = unit(cross(along, [0, 0, edge]));
          const reach = length * 0.27 * Math.sin(Math.PI * (0.1 + at * 0.9) ** 0.8) + 0.02;
          const curl = u * u * 0.55 + 0.35;
          const lean = add(out.map((v) => v * (1 - curl * 0.4)), along, curl);
          return add(add(root, lean, reach * u), [0, 0, 1], 0.05 * u * wave(t, at * 0.7) + edge * 0.05 * u);
        };
        return [
          { name: where, path: stem, points: 20, colour: [1, 0.42, 0.34], width: 0.017, light: 0.9, taper: true, share: 8 },
          ...range(BARBS * 2, (i) => {
            const at = 0.1 + (0.88 * (i >> 1)) / BARBS;
            return {
              name: where,
              path: barb(at, i % 2 ? 1 : -1),
              points: 6,
              colour: [1, 0.36 + 0.2 * smooth(0, 1, at), 0.32],
              width: 0.006,
              light: 0.6,
              share: 1,
              group: `gill ${side} ${row}`,
            };
          }),
        ];
      }),
    ),
};
