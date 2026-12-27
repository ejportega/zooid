// Turns a number of stars into a body, and tells every person which part of it they are.

import organs from "./organs/index.js";
import { mix, smooth } from "./shape.js";

/** How grown it is: 0 as a newborn, 1 at 10,000 stars. Every tenfold adds the same amount. */
export const growth = (stars) => Math.min(1.2, Math.log10(1 + stars) / 4);

/** The organs it has at this many stars. */
export const organsAt = (stars, all = organs) => all.filter((organ) => stars >= organ.from);

export function grow(stars, all = organs) {
  const size = growth(stars);
  const present = organsAt(stars, all);
  return {
    stars,
    size,
    organs: present,
    skins: present.flatMap((organ) => organ.skin ?? []),
    strands: present.flatMap((organ) => {
      // A new organ starts out faint and is at full strength by the time the body is half as big again.
      const ripe = organ.from ? mix(0.4, 1, smooth(organ.from, organ.from * 1.5, stars)) : 1;
      return organ.strands(size).map((strand) => ({ ...strand, light: strand.light * ripe, organ: organ.name }));
    }),
  };
}

// These steps spread points evenly however many there are, so the body never fills up in patches.
const STEPS = [0.6180339887, 0.7548776662, 0.5698402909];
const spread = (number, step) => (number * STEPS[step]) % 1;

function choose(options, at) {
  let left = at * options.reduce((sum, option) => sum + option.share, 0);
  for (const [index, option] of options.entries()) {
    left -= option.share;
    if (left < 0) return index;
  }
  return options.length - 1;
}

/**
 * Where cell number `number` lives. Cells count from 1.
 *
 * The answer depends only on the organs that existed when the cell was born, so nobody is ever moved
 * by the people who come after them.
 */
export function seat(number, all = organs) {
  const present = organsAt(number, all);
  const organ = present[choose(present, spread(number, 0))];
  const strands = strandsOf(organ);
  const strand = choose(strands, spread(number, 1));
  const along = spread(number, 2);
  return { organ: organ.name, strand, along: inEye(strands[strand], along) ? along * 0.45 : along, name: strands[strand].name };
}

/** Nobody should end up behind an eye, where they couldn't be seen. */
const inEye = (strand, along) => {
  const [x, y, z] = strand.path(along, 0);
  return EYES.some(({ at, radius }) => z > 0.5 && Math.hypot(x - at[0], y - at[1]) < radius * 1.3);
};

// How many strands an organ has, and what they are called, doesn't change with size.
const known = new WeakMap();
function strandsOf(organ) {
  if (!known.has(organ)) known.set(organ, organ.strands(1));
  return known.get(organ);
}

/** Finds the seats of cells 1 to `count` in a body, as indexes into its strands. */
export function seats(body, count, all = organs) {
  const first = new Map();
  body.strands.forEach((strand, index) => first.has(strand.organ) || first.set(strand.organ, index));
  return Array.from({ length: count }, (_, i) => {
    const { organ, strand, along } = seat(i + 1, all);
    return { strand: first.get(organ) + strand, along };
  });
}

/** The two eyes, on the front of the bell. */
export const EYES = [
  { at: [0.4, 0.02, 0.86], radius: 0.185 },
  { at: [-0.4, 0.02, 0.86], radius: 0.185 },
];

/** A creature's own colour, as a turn of the colour wheel. The first one is 0 and forks each get their own. */
export function tint(owner) {
  let hash = 2166136261;
  for (const letter of owner.toLowerCase()) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0;
  return 0.12 + (0.76 * (hash % 1000)) / 1000;
}

/** Turns a colour round the wheel, keeping how light it looks. */
export function tinted([r, g, b], turn) {
  if (!turn) return [r, g, b];
  const c = Math.cos(turn * 2 * Math.PI);
  const s = Math.sin(turn * 2 * Math.PI);
  const keep = (1 - c) / 3;
  const push = Math.sqrt(1 / 3) * s;
  return [
    r * (c + keep) + g * (keep - push) + b * (keep + push),
    r * (keep + push) + g * (c + keep) + b * (keep - push),
    r * (keep - push) + g * (keep + push) + b * (c + keep),
  ].map((v) => Math.min(1, Math.max(0, v)));
}
