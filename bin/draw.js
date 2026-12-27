#!/usr/bin/env node
// Draws the creature as if it had this many stars:  npm run draw 250  makes zooid-250.svg

import { writeFileSync } from "node:fs";
import { newborn } from "../src/colony.js";
import { draw } from "../src/draw.js";

const stars = Number(process.argv[2] ?? 100);
const colony = newborn("you/zooid");
colony.cells = Array.from({ length: stars }, (_, i) => [i + 1, `person-${i + 1}`, "2026-01-01"]);
const file = `zooid-${stars}.svg`;
writeFileSync(file, draw(colony));
console.log(file);
