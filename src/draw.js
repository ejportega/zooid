// Draws the creature as one SVG that swims by itself: no script, no server, nothing to load.
//
// GitHub shows images in a README but runs no code there. So the swimming is worked out here, one
// stroke in a number of steps, and written into the file as SVG animation. Every person's cell
// carries their login as its id, so the same file can point out anyone: zooid.svg#login.

import { EYES, grow, seats, tint, tinted } from "./body.js";
import { alive } from "./colony.js";
import { mix, range } from "./shape.js";
import { camera, hull } from "./view.js";

const WIDTH = 1200;
const HEIGHT = 800;
const STEPS = 14;
const SECONDS = 5.2;
const MOST_LIGHTS = 1500; // beyond this browsers start to drop frames
const TIMES = range(STEPS + 1, (i) => (i % STEPS) / STEPS);

const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (value, digits = 1) => String(+value.toFixed(digits)).replace(/^(-?)0\./, "$1.");
const pair = ([x, y]) => `${short(x)} ${short(y)}`;
const hex = (colour) => "#" + colour.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
const line = (points) => `M${points.map(pair).join("L")}`;
const animated = (frames) =>
  `d="${frames[0]}"><animate attributeName="d" dur="${SECONDS}s" repeatCount="indefinite" values="${frames.join(";")}"/></path>`;
const travel = (frames) => {
  // Relative steps are a third of the size of absolute positions.
  let [x, y] = frames[0].map((v) => Math.round(v * 10));
  let path = `M${x / 10} ${y / 10}l`;
  for (const [px, py] of frames.slice(1)) {
    const [nx, ny] = [Math.round(px * 10), Math.round(py * 10)];
    path += `${short((nx - x) / 10)} ${short((ny - y) / 10)} `;
    [x, y] = [nx, ny];
  }
  return `<animateMotion dur="${SECONDS}s" repeatCount="indefinite" calcMode="linear" path="${path.trim()}"/>`;
};

const glow = (id, colour, middle = "#fff") =>
  `<radialGradient id="${id}"><stop stop-color="${middle}"/><stop offset=".16" stop-color="${colour}" stop-opacity=".95"/>` +
  `<stop offset=".4" stop-color="${colour}" stop-opacity=".28"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`;

function creature(stars, { people = [], turn = 0, view, key = "_", detail = 1 }) {
  const body = grow(stars);
  const at = (path, u, t) => view(path(u, t));
  const vivid = mix(0.95, 1.15, body.size);
  const layers = { back: "", skin: "", front: "", eyes: "", people: "" };
  const defs = new Map();

  for (const [i, skin] of body.skins.entries()) {
    const id = `${key}skin${i}`;
    const colour = hex(tinted(skin.colour, turn));
    defs.set(
      id,
      `<radialGradient id="${id}" cx=".5" cy=".62" r=".72"><stop stop-color="${colour}" stop-opacity=".16"/>` +
        `<stop offset=".6" stop-color="${colour}" stop-opacity=".26"/><stop offset="1" stop-color="${colour}" stop-opacity=".95"/></radialGradient>`,
    );
    // The outline needs the same number of corners in every frame, so it is read off at fixed angles.
    const frames = TIMES.map((t) => {
      const points = hull(range(10, (u) => range(28, (v) => view(skin.at((u + 1) / 10, v / 28, t)))).flat());
      const [cx, cy] = view([0, 0.2, 0]);
      const seen = range(40, (k) => reach(points, cx, cy, (k / 40) * Math.PI * 2));
      return line(seen) + "Z";
    });
    layers.skin += `<path fill="url(#${id})" ${animated(frames)}`;
  }

  // Strands that look the same and belong together share one path, which keeps the file small.
  const paths = new Map();
  for (const strand of body.strands) {
    if (strand.fine || (detail < 1 && strand.group)) continue;
    const depth = view(strand.path(0.6, 0))[2] < -0.1 ? "back" : "front";
    const style = [depth, strand.group ?? "", ...strand.colour, strand.width, strand.light].join();
    if (!paths.has(style)) paths.set(style, { strand, depth, frames: TIMES.map(() => "") });
    const points = Math.max(3, Math.round(strand.points * (strand.points > 60 ? 0.65 : 0.5) * detail));
    TIMES.forEach((t, f) => (paths.get(style).frames[f] += line(range(points, (k) => at(strand.path, k / (points - 1), t)))));
  }
  const scale = view([0, 0, 0])[3];
  for (const { strand, depth, frames } of paths.values()) {
    const colour = hex(tinted(strand.colour, turn));
    const light = strand.light * vivid * (depth === "back" ? 0.45 : 1);
    const draw = (width, opacity) =>
      `<path stroke="${colour}" stroke-width="${short(width, 2)}" opacity="${short(Math.min(1, opacity), 2)}" ${animated(frames)}`;
    if (strand.light >= 0.3 && !strand.group && strand.width > 0.01 && detail === 1) layers[depth] += draw(strand.width * scale * 3.6, light * 0.17);
    layers[depth] += draw(Math.max(0.6, strand.width * scale), light);
  }

  // The dots along the arms and at the tips are part of the body, not people, so they stay small.
  for (const strand of body.strands) {
    const dots = strand.beads ? range(Math.round(strand.beads * 0.5 * detail), (k, _, n = strand.beads * 0.5 * detail) => (k + 0.5) / n) : strand.tip ? [1] : [];
    if (!dots.length) continue;
    const colour = hex(tinted(strand.colour, turn));
    const id = `${key}${colour.slice(1)}`;
    defs.set(id, glow(id, colour));
    for (const u of dots)
      layers.back += `<circle r="${short((strand.tip ?? 0.045 * (1.2 - u * 0.6)) * scale * 1.6)}" fill="url(#${id})" opacity="${short(strand.tip ? 1 : 0.6, 2)}">${travel(TIMES.map((t) => at(strand.path, u, t)))}</circle>`;
  }

  const eyes = EYES.map(({ at: spot, radius }) => {
    const [x, y, , near] = view(spot);
    const r = radius * near;
    const wide = r * mix(0.55, 1, facing(spot, view));
    const lid = `<animate attributeName="ry" dur="7s" repeatCount="indefinite" values="${short(r)};${short(r)};${short(r * 0.06)};${short(r)}" keyTimes="0;.95;.97;1"/>`;
    return (
      `<g><ellipse cx="${short(x)}" cy="${short(y)}" rx="${short(wide)}" ry="${short(r)}" fill="url(#${key}eye)" stroke="${hex(tinted([0.5, 1, 0.94], turn))}" stroke-opacity=".7" stroke-width="${short(r * 0.07, 2)}">${lid}</ellipse>` +
      `<g fill="#fff"><circle cx="${short(x - r * 0.32)}" cy="${short(y - r * 0.36)}" r="${short(r * 0.22)}"/><circle cx="${short(x + r * 0.34)}" cy="${short(y + r * 0.3)}" r="${short(r * 0.08)}" opacity=".7"/>` +
      `<animate attributeName="opacity" dur="7s" repeatCount="indefinite" values="1;1;0;1" keyTimes="0;.95;.97;1"/></g></g>`
    );
  });
  const iris = hex(tinted([1, 0.55, 0.25], turn));
  defs.set(
    "eye",
    `<radialGradient id="${key}eye"><stop stop-color="#010406"/><stop offset=".5" stop-color="#010406"/>` +
      `<stop offset=".78" stop-color="${iris}" stop-opacity=".9"/><stop offset=".9" stop-color="#5a1f10"/><stop offset="1" stop-color="#031016"/></radialGradient>`,
  );
  // It swims up with every squeeze, and the eyes are carried along with the bell.
  const lift = TIMES.map((t) => {
    const top = body.skins[0].at(0.5, 0, t)[1] - body.skins[0].at(0.5, 0, 0)[1];
    return [0, -top * scale];
  });
  const [hx, hy] = view([0, 0.3, 0]);
  const warmth = hex(tinted([1, 0.5, 0.25], turn));
  defs.set("warmth", glow(`${key}warmth`, warmth, warmth));
  layers.back += `<circle cx="${short(hx)}" cy="${short(hy)}" r="${short(scale * 0.75)}" fill="url(#${key}warmth)"><animate attributeName="opacity" dur="${SECONDS}s" repeatCount="indefinite" values=".35;.75;.5;.35"/></circle>`;
  layers.eyes = `<g>${travel(lift)}${eyes.join("")}</g>`;

  const shown = Math.min(people.length, MOST_LIGHTS);
  const small = mix(1, 0.62, Math.min(1, people.length / 1000));
  const warm = [[1, 0.82, 0.5], [1, 0.95, 0.84], [0.72, 1, 0.95], [1, 0.68, 0.6]].map((c) => hex(tinted(c, turn)));
  if (shown) warm.forEach((colour, i) => defs.set(`p${i}`, glow(`${key}p${i}`, colour)));
  seats(body, shown).forEach(({ strand, along }, i) => {
    if (!people[i]) return;
    const { path } = body.strands[strand];
    const size = (0.085 + 0.035 * ((i * 0.377) % 1)) * scale * small;
    layers.people += `<circle id="${escape(people[i])}" r="${short(size)}" fill="url(#${key}p${i % 4})">${travel(TIMES.map((t) => at(path, along, t)))}</circle>`;
  });

  const drawing = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${layers.back}${layers.skin}${layers.front}</g><g class="people">${layers.people}</g>${layers.eyes}`;
  return { defs: [...defs.values()].join(""), drawing };
}

/** How directly a spot on the bell faces the camera, 0 to 1. */
const facing = ([x, y, z], view) => Math.max(0, view([x, y, z])[2] / Math.hypot(x, z));

/** Where a ray from the middle leaves a convex outline. */
function reach(outline, cx, cy, angle) {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  let far = 0;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const [ex, ey] = [bx - ax, by - ay];
    const cut = dx * ey - dy * ex;
    if (Math.abs(cut) < 1e-9) return;
    const t = ((ax - cx) * ey - (ay - cy) * ex) / cut;
    const s = ((ax - cx) * dy - (ay - cy) * dx) / cut;
    if (t > far && s >= -1e-6 && s <= 1 + 1e-6) far = t;
  });
  return [cx + dx * far, cy + dy * far];
}

/** Specks that drift up for ever. The second copy, one screen lower, hides the jump back. */
function plankton() {
  const specks = range(70, (k) => {
    const [x, y] = [(k * 757) % WIDTH, (k * 431) % HEIGHT];
    return `<circle cx="${x}" cy="${y}" r="${short(0.6 + ((k * 7) % 5) * 0.35)}" opacity="${short(0.12 + (k % 4) * 0.1, 2)}"/>`;
  }).join("");
  return `<g class="drift" fill="#9fe8e4"><g id="_specks">${specks}</g><use href="#_specks" y="${HEIGHT}"/></g>`;
}

/** Light falling in from the surface. */
const rays = () =>
  range(5, (i) => {
    const x = 210 + i * 190;
    return `<path class="ray" style="animation-delay:-${i * 3.1}s" d="M${x} -20h${40 + (i % 3) * 30}L${x - 160 + (i % 2) * 130} 700h-${120 + (i % 3) * 60}z" fill="url(#_ray)"/>`;
  }).join("");

const NURSERY = [[175, 230], [1030, 190], [1070, 470], [130, 520], [960, 680], [260, 700]];

/** The whole picture: the sea, the creature, and its babies in the distance. */
export function draw(colony, { still = false } = {}) {
  const stars = colony.cells.length;
  const turn = colony.fork ? tint(colony.repo) : 0;
  const { size } = grow(stars);
  const view = camera({ turn: -0.24, tilt: 0.12, zoom: mix(218, 128, size), centre: [WIDTH / 2, mix(330, 235, size)] });
  const main = creature(stars, { people: colony.cells.map((cell) => cell && cell[1]), turn, view });
  const babies = colony.babies.slice(0, NURSERY.length).map(([owner, count], i) => {
    const [x, y] = NURSERY[i];
    const small = camera({ turn: i % 2 ? 0.5 : -0.5, tilt: 0.1, zoom: 30, centre: [x, y - 30] });
    const { defs, drawing } = creature(count, { turn: tint(`${owner}/zooid`), view: small, key: `_${i}_`, detail: 0.5 });
    return { defs, drawing: `<g class="baby" style="animation-delay:-${i * 2.7}s">${drawing}</g><text x="${x}" y="${y + 92}">${escape(owner)}</text>` };
  });
  const people = alive(colony);
  const newest = colony.cells.filter(Boolean).reduce((a, b) => (b[2] >= a[2] ? b : a), [0, "", ""])[1];
  const title = `A glowing sea creature made of ${people} ${people === 1 ? "person" : "people"}${newest ? `. The newest is ${newest}` : ""}.`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escape(title)}">
<style>text{font:500 15px ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;fill:#d6f7f3;text-anchor:middle;opacity:.6}
.bob{animation:bob 9s ease-in-out infinite alternate;transform-origin:50% 35%}@keyframes bob{from{transform:translate(-9px,9px) rotate(-1.6deg)}to{transform:translate(9px,-9px) rotate(1.6deg)}}
.baby{animation:baby 11s ease-in-out infinite alternate}@keyframes baby{from{transform:translate(-14px,10px)}to{transform:translate(14px,-10px)}}
.ray{animation:ray 8s ease-in-out infinite alternate}@keyframes ray{from{opacity:.25}to{opacity:1}}
.drift{animation:drift 60s linear infinite}@keyframes drift{to{transform:translateY(-${HEIGHT}px)}}
.people:has(:target) circle{opacity:.25}.people circle:target{opacity:1;r:26px;fill:url(#_me)}</style>
<defs><radialGradient id="_sea" cy=".3" r=".85"><stop stop-color="#0b4a5c"/><stop offset=".45" stop-color="#062634"/><stop offset="1" stop-color="#020c14"/></radialGradient><linearGradient id="_ray" x2="0" y2="1"><stop stop-color="#8ff" stop-opacity=".07"/><stop offset="1" stop-color="#8ff" stop-opacity="0"/></linearGradient><radialGradient id="_me"><stop stop-color="#fff"/><stop offset=".28" stop-color="#fff"/><stop offset=".3" stop-color="#fff" stop-opacity=".25"/><stop offset=".8" stop-color="#fff" stop-opacity=".12"/><stop offset=".84" stop-color="#fff"/><stop offset=".94" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="_frame"><rect width="${WIDTH}" height="${HEIGHT}" rx="20"/></clipPath>${main.defs}${babies.map((b) => b.defs).join("")}</defs>
<g clip-path="url(#_frame)"><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#_sea)"/>${rays()}${plankton()}
${babies.map((b) => b.drawing).join("\n")}
<g class="bob">${main.drawing}</g></g></svg>
`;
  return still ? svg.replace(/<animate(Motion)?\b[^>]*\/>/g, freeze).replace(/animation:[^;}]+/g, "animation:none") : svg;
}

/** For people who asked for less motion: every moving thing stays where it started. */
const freeze = (tag) => (tag.startsWith("<animateMotion") ? tag.replace(/dur="[^"]*"/, 'dur="1s"').replace('repeatCount="indefinite"', 'fill="freeze"').replace(/path="(M[^l]+)l[^"]*"/, 'path="$1l0 0"') : "");
