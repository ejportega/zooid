#!/usr/bin/env node
// Keeps the creature alive. Runs in GitHub Actions when someone stars, when someone asks where they
// are, and once an hour, because GitHub doesn't say anything when a star is taken back.
//
//   node bin/live.js grow life     read the stars, write colony.json and the pictures into life/
//   node bin/live.js answer life   reply to the people who asked "Where am I?"

import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { seat } from "../src/body.js";
import { find, meet, newborn } from "../src/colony.js";
import { draw } from "../src/draw.js";
import { GitHub } from "../src/github.js";

// Up to here everyone is counted again for every star. After that a star only adds the person who
// gave it, and the hourly run does the full count, which keeps it within GitHub's rate limit.
const COUNT_EVERY_TIME = 2000;

export async function grow(github, event = {}) {
  const [{ id, fork, full_name: repo, stargazers_count: stars }, before] = await Promise.all([github.ask(""), github.remembered()]);
  // A fork can start with a copy of its parent's memory. It is a different animal, so it forgets.
  const colony = before?.id === id ? { ...before, repo, fork } : newborn(repo, fork, id);
  const babies = await github.babies();
  if (event.action === "started" && stars > COUNT_EVERY_TIME) {
    const { id, login } = event.sender;
    return { ...meet(colony, [{ id, login, since: new Date().toISOString() }], false), babies };
  }
  const people = await github.stargazers();
  // If GitHub left some people out, don't turn their lights off.
  return { ...meet(colony, people, people.length >= stars), babies };
}

export function reply(colony, login) {
  const [owner, name] = colony.repo.split("/");
  const page = `https://${owner.toLowerCase()}.github.io/${name}/`;
  const number = find(colony, login);
  if (!number) {
    const free = colony.cells.indexOf(0) + 1 || colony.cells.length + 1;
    return `You aren't part of it yet. The next free cell is number ${free}, in the ${seat(free).name}. Star this repository to become it, then ask again.`;
  }
  const picture = `https://github.com/${colony.repo}/raw/life/zooid.svg#${login}`;
  return `You are **cell ${number}**, part of the ${seat(number).name}.

<a href="${page}#${login}"><img src="${picture}" alt="The creature, with cell ${number} lit up" width="100%"></a>

[Fly to your cell](${page}#${login}), or show it on your own profile. It keeps moving, and it grows when this one does:

\`\`\`html
<a href="${page}#${login}"><img src="${picture}" alt="I am cell ${number} of zooid"></a>
\`\`\``;
}

async function main([command, folder]) {
  const github = new GitHub(process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN);
  if (command === "grow") {
    const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")) : {};
    const colony = await grow(github, event);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "colony.json"), JSON.stringify(colony));
    writeFileSync(join(folder, "zooid.svg"), draw(colony));
    writeFileSync(join(folder, "still.svg"), draw(colony, { still: true }));
    console.log(`${colony.cells.filter(Boolean).length} people, ${colony.babies.length} babies`);
  } else if (command === "answer") {
    const colony = JSON.parse(readFileSync(join(folder, "colony.json"), "utf8"));
    for (const { number, user } of await github.questions()) await github.answer(number, reply(colony, user.login));
  } else {
    console.error("Usage: node bin/live.js grow|answer <folder>");
    process.exitCode = 1;
  }
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) await main(process.argv.slice(2));
