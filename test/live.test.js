import assert from "node:assert/strict";
import { test } from "node:test";
import { grow, reply } from "../bin/live.js";
import { meet, newborn } from "../src/colony.js";
import { GitHub } from "../src/github.js";
import { range } from "../src/shape.js";

const user = (id) => ({ starred_at: "2027-01-01T00:00:00Z", user: { id, login: `p${id}` } });

/** Stands in for GitHub: answers each address from a list of pages. */
function pretend({ stars, listed = stars, memory = null, id = 7, forks = [] }) {
  const asked = [];
  const fetcher = async (url) => {
    const { pathname, searchParams } = new URL(url);
    asked.push(pathname);
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
    if (pathname.endsWith("/stargazers")) return reply(range(listed, (i) => user(i + 1)).slice((searchParams.get("page") - 1) * 100).slice(0, 100));
    if (pathname.endsWith("/forks")) return reply(forks);
    if (pathname.endsWith("/colony.json")) return memory ? reply(memory) : reply({}, 404);
    return reply({ id, full_name: "a/b", fork: false, stargazers_count: stars });
  };
  return Object.assign(new GitHub("a/b", "token", fetcher), { asked });
}

test("it reads every page of people", async () => {
  assert.equal((await grow(pretend({ stars: 250 }))).cells.length, 250);
});

test("it doesn't switch people off when GitHub leaves some out", async () => {
  const memory = await grow(pretend({ stars: 5 }));
  assert.equal((await grow(pretend({ stars: 5, listed: 2, memory }))).cells.filter(Boolean).length, 5);
});

test("a fork forgets the life it was copied from", async () => {
  const memory = await grow(pretend({ stars: 5 }));
  assert.equal((await grow(pretend({ stars: 1, memory, id: 8 }))).cells.length, 1);
});

test("a busy creature adds one person without counting everyone", async () => {
  const github = pretend({ stars: 2001, memory: { ...newborn("a/b", false, 7), cells: [[1, "p1", "2027-01-01"]] } });
  const colony = await grow(github, { action: "started", sender: { id: 99, login: "late" } });
  assert.deepEqual(colony.cells.map((cell) => cell[1]), ["p1", "late"]);
  assert.ok(!github.asked.some((path) => path.endsWith("/stargazers")));
});

test("only forks with stars have grown into babies", async () => {
  const forks = [{ owner: { login: "ana" }, stargazers_count: 3 }, { owner: { login: "ben" }, stargazers_count: 0 }];
  assert.deepEqual((await grow(pretend({ stars: 0, forks }))).babies, [["ana", 3]]);
});

test("the reply tells people where they are, or which cell is free", () => {
  const colony = meet(newborn("Ana/zooid"), [{ id: 1, login: "p1", since: "2027-01-01" }]);
  assert.match(reply(colony, "P1"), /\*\*cell 1\*\*/);
  assert.match(reply(colony, "p1"), /https:\/\/ana\.github\.io\/zooid\/#p1/);
  assert.match(reply(colony, "someone"), /next free cell is number 2/);
});
