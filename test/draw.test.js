import assert from "node:assert/strict";
import { test } from "node:test";
import { newborn } from "../src/colony.js";
import { draw } from "../src/draw.js";
import { range } from "../src/shape.js";

const colony = (count) => ({ ...newborn("a/b"), cells: range(count, (i) => [i + 1, `person-${i + 1}`, "2027-01-01"]) });

test("everyone can be pointed at by name", () => {
  const svg = draw(colony(200));
  for (const i of [1, 77, 200]) assert.ok(svg.includes(`id="person-${i}"`));
});

test("a dark cell isn't drawn", () => {
  const some = colony(5);
  some.cells[2] = 0;
  const svg = draw(some);
  assert.ok(!svg.includes('id="person-3"') && svg.includes('id="person-4"'));
});

test("the picture has no broken numbers, no script and no repeated ids", () => {
  const svg = draw({ ...colony(1200), babies: [["ana", 3], ["ben", 40]] });
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script/);
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test("it stays small enough for a README however many people come", () => {
  assert.ok(Buffer.byteLength(draw(colony(12000))) < 1_500_000);
});

test("the still version doesn't move", () => {
  assert.doesNotMatch(draw(colony(10), { still: true }), /indefinite|animation:(?!none)/);
});
