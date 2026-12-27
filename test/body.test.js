import assert from "node:assert/strict";
import { test } from "node:test";
import { EYES, grow, growth, organsAt, seat, seats } from "../src/body.js";
import organs from "../src/organs/index.js";
import { range } from "../src/shape.js";

const everyStrand = (size) => organs.flatMap((organ) => organ.strands(size).map((strand) => ({ organ, strand })));

test("every strand ends a stroke where it began, so the loop has no jump", () => {
  for (const { organ, strand } of everyStrand(0.6))
    for (const u of [0, 0.3, 0.7, 1]) {
      const [start, end] = [strand.path(u, 0), strand.path(u, 1)];
      start.forEach((v, i) => assert.ok(Math.abs(v - end[i]) < 1e-9, `${organ.name}: ${strand.name} jumps at ${u}`));
    }
});

test("every strand stays a sensible size and never breaks", () => {
  for (const { organ, strand } of [...everyStrand(0), ...everyStrand(1.2)])
    for (const u of [0, 0.5, 1])
      for (const t of [0, 0.25, 0.8])
        assert.ok(strand.path(u, t).every((v) => Math.abs(v) < 6), `${organ.name} is broken or far too big`);
});

test("an organ keeps the same strands as it grows, because people live on them", () => {
  for (const organ of organs) {
    const names = (size) => organ.strands(size).map((strand) => strand.name);
    assert.deepEqual(names(0), names(1.2), organ.name);
  }
});

test("it grows with every star, and more slowly as it gets bigger", () => {
  assert.equal(growth(0), 0);
  assert.ok(growth(10) - growth(9) > growth(1000) - growth(999));
  assert.ok(Math.abs(growth(9999) - 1) < 1e-9);
});

test("nobody moves when more people arrive", () => {
  const at = (stars) => {
    const body = grow(stars);
    return seats(body, 20).map(({ strand, along }) => [body.strands[strand].name, along]);
  };
  assert.deepEqual(at(20), at(5000));
});

test("nobody moves when a new organ is added for later", () => {
  const extra = { name: "tail", from: 500, share: 50, strands: () => [{ name: "tail", share: 1, path: () => [0, 0, 0], points: 2 }] };
  const before = range(499, (i) => seat(i + 1));
  const after = range(499, (i) => seat(i + 1, [...organs, extra]));
  assert.deepEqual(after, before);
  assert.ok(range(100, (i) => seat(i + 500, [...organs, extra])).some((place) => place.organ === "tail"));
});

test("people are spread over every organ that exists", () => {
  const found = new Set(range(1500, (i) => seat(i + 1).organ));
  assert.deepEqual([...found].sort(), organsAt(1500).map((organ) => organ.name).sort());
});

test("nobody is hidden behind an eye", () => {
  const body = grow(3000);
  for (const { strand, along } of seats(body, 3000)) {
    const [x, y, z] = body.strands[strand].path(along, 0);
    if (z > 0.5) for (const { at, radius } of EYES) assert.ok(Math.hypot(x - at[0], y - at[1]) > radius * 0.8);
  }
});
