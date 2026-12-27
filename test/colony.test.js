import assert from "node:assert/strict";
import { test } from "node:test";
import { alive, find, meet, newborn } from "../src/colony.js";

const person = (id, login, day = id) => ({ id, login, since: `2027-01-${String(day).padStart(2, "0")}T00:00:00Z` });
const [ana, ben, cy] = [person(1, "ana"), person(2, "ben"), person(3, "cy")];
const names = (colony) => colony.cells.map((cell) => cell && cell[1]);

test("people become cells in the order they came", () => {
  assert.deepEqual(names(meet(newborn("a/b"), [cy, ana, ben])), ["ana", "ben", "cy"]);
});

test("a cell goes dark when its person leaves, and the next one brings it back", () => {
  let colony = meet(newborn("a/b"), [ana, ben, cy]);
  colony = meet(colony, [ana, cy]);
  assert.deepEqual(names(colony), ["ana", 0, "cy"]);
  assert.equal(alive(colony), 2);
  colony = meet(colony, [ana, cy, person(4, "dee"), person(5, "eli")]);
  assert.deepEqual(names(colony), ["ana", "dee", "cy", "eli"]);
});

test("someone who changes their name keeps their cell", () => {
  const colony = meet(meet(newborn("a/b"), [ana, ben]), [person(1, "anna"), ben]);
  assert.deepEqual(names(colony), ["anna", "ben"]);
});

test("nobody leaves when the list is incomplete", () => {
  const colony = meet(meet(newborn("a/b"), [ana, ben]), [cy], false);
  assert.deepEqual(names(colony), ["ana", "ben", "cy"]);
});

test("finding someone ignores capitals", () => {
  const colony = meet(newborn("a/b"), [ana, person(2, "Ben")]);
  assert.equal(find(colony, "bEN"), 2);
  assert.equal(find(colony, "nobody"), 0);
});
