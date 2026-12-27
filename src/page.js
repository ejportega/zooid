// The page: finds out who the creature is made of, and lets you meet it.

import { seat, tint, tinted } from "./body.js";
import { alive, find, newborn } from "./colony.js";
import { Creature } from "./creature.js";
import { Sea } from "./sea.js";
import { clamp, mix, smooth } from "./shape.js";

const $ = (id) => document.getElementById(id);
const count = (n) => n.toLocaleString("en");
const people = (n) => `${count(n)} ${n === 1 ? "person" : "people"}`;
const day = (date) => new Date(date).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// On GitHub Pages the address says which repository this is, so a fork's page shows the fork's creature.
const owner = location.hostname.match(/^([\w-]+)\.github\.io$/)?.[1];
const repo = owner ? `${owner}/${location.pathname.split("/")[1] || "zooid"}` : "ejportega/zooid";
$("star").href = `https://github.com/${repo}`;

async function load() {
  try {
    const answer = await fetch(`https://raw.githubusercontent.com/${repo}/life/colony.json`);
    if (answer.ok) return await answer.json();
  } catch {
    // No network, or it hasn't been born yet. Either way there is a newborn to look at.
  }
  return newborn(repo);
}

// The slider goes from 0 to 10,000, with as much room for the first 10 people as for the last 9,000.
const toStars = (value) => Math.round(10 ** (value / 100) - (value < 400 ? 1 : 0));
const toValue = (stars) => 100 * Math.log10(1 + stars);

function colours(turn) {
  const [skin, warm, iris, rim] = [[0.1, 0.62, 0.7], [1, 0.42, 0.2], [1, 0.42, 0.14], [0.35, 1, 0.92]].map((c) => tinted(c, turn));
  return { skin, warm, iris, rim };
}

const turned = (yaw, pitch, roll = 0) => {
  const [a, b, c, d, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  // Column by column: turn round, then tip forward, then lean to the side.
  return [e * a + f * d * b, f * c, -e * b + f * d * a, -f * a + e * d * b, e * c, f * b + e * d * a, c * b, -d, c * a];
};
const nearer = (now, goal, speed, seconds) => mix(goal, now, Math.exp(-speed * seconds));

/**
 * Gives slow devices fewer pixels instead of fewer frames. Some browsers hold every page to 30 frames
 * a second, for example to save battery. Fewer pixels don't help there, so it goes back to all of them.
 */
class Pace {
  constructor(sea) {
    Object.assign(this, { sea, frames: 0, time: 0, before: 0, done: false });
  }

  watch(seconds) {
    if (this.done || !seconds) return;
    this.frames++;
    this.time += seconds;
    if (this.time < 1.5) return;
    const average = this.time / this.frames;
    Object.assign(this, { frames: 0, time: 0 });
    if (this.before && average > this.before * 0.9) {
      this.sea.quality = 1;
      this.done = true;
    } else if (average > 0.026 && this.sea.quality > 0.5) {
      this.before = average;
      this.sea.quality -= 0.2;
    } else this.before = 0;
  }
}

function start(colony) {
  const sea = new Sea($("sea"));
  const turn = colony.fork ? tint(colony.repo) : 0;
  const creature = new Creature(sea, { turn });
  creature.colours = colours(turn);
  const babies = colony.babies.slice(0, 6).map(([name, stars], i) => {
    const colour = tint(`${name}/zooid`);
    const baby = new Creature(sea, { turn: colour, scale: 0.26, dust: 300, most: 300 });
    baby.colours = colours(colour);
    baby.become(Math.min(stars, 300));
    return Object.assign(baby, { name, home: [(i % 2 ? 1 : -1) * (2.3 + (i % 3) * 0.5), 1.2 - i * 0.55, -1.6 + (i % 3) * 0.7] });
  });

  const lived = colony.cells.length;
  const isDark = (i) => i < lived && !colony.cells[i];
  // With only a few people it is a newborn, so the page opens on what it could become, and says so.
  const state = { shown: 0, goal: lived >= 300 ? lived : 1000, focus: -1, playing: false };
  const view = { yaw: 0.35, pitch: 0.08, distance: 9, target: [0, -0.7, 0], zoom: 1, spin: 0 };
  const mouse = { x: 0, y: 0, near: 0, down: null };
  let speed = [0, 0, 0];
  let fright = 0;
  let clock = 0;
  const pace = new Pace(sea);

  const tell = (...parts) => $("say").replaceChildren(...parts);
  const greet = () => {
    const now = alive(colony);
    const today = now ? `It is made of ${people(now)} today.` : "Nobody has starred it yet.";
    tell(state.goal === lived ? today : `${today} With ${count(state.goal)} it would look like this.`);
  };
  const imagine = (stars) => {
    state.goal = stars;
    $("many").textContent = people(stars === lived ? alive(colony) : stars);
  };

  function focus(login) {
    const name = login.trim().replace(/^@/, "");
    if (!name) return leave();
    const number = find(colony, name);
    const free = colony.cells.indexOf(0) + 1 || lived + 1;
    const cell = number || free;
    const where = seat(cell).name;
    if (state.goal < cell) imagine(cell);
    $("stars").value = toValue(state.goal);
    Object.assign(state, { focus: cell - 1, playing: false });
    creature.mine = cell - 1;
    $("tag").textContent = number ? name : `Free: cell ${count(cell)}`;
    $("tag").className = number ? "on" : "on empty";
    tell(number ? `${name} is cell ${count(cell)}, part of the ${where}. Here since ${day(colony.cells[cell - 1][2])}.` : `${name} isn't part of it yet. The next free cell is number ${count(cell)}, in the ${where}. Star it and that one is yours.`);
    const [x, , z] = creature.spots ? creature.spots.subarray((cell - 1) * 3, cell * 3) : [0, 0, 1];
    // Turning only part of the way keeps its face in view.
    view.wanted = Math.atan2(x ?? 0, z ?? 1) * 0.6;
    if (number && location.hash.slice(1) !== name) history.replaceState(null, "", `#${name}`);
  }
  function leave() {
    if (state.focus < 0) return;
    Object.assign(state, { focus: -1 });
    creature.mine = -1;
    view.wanted = undefined;
    $("tag").className = "";
    if (location.hash) history.replaceState(null, "", location.pathname);
    greet();
  }

  const project = ([x, y, z]) => {
    const { look: m, target: t, distance, focal, shift } = view;
    const p = [x - t[0], y - t[1], z - t[2]];
    const [vx, vy, vz] = [0, 1, 2].map((j) => m[j] * p[0] + m[j + 3] * p[1] + m[j + 6] * p[2]);
    const w = distance - vz;
    const { clientWidth: width, clientHeight: height } = sea.canvas;
    return [((vx * focal * height) / width / w + shift + 1) * 0.5 * width, (1 - (vy * focal) / w) * 0.5 * height, w];
  };

  /** The nearest light to a point on the screen, and how far away it is in pixels. */
  function nearest(x, y, among) {
    let best = { distance: Infinity, index: -1 };
    for (let i = 0; i < among; i++) {
      const [px, py] = project(creature.place(i));
      const distance = Math.hypot(px - x, py - y);
      if (distance < best.distance) best = { distance, index: i };
    }
    return best;
  }

  const canvas = sea.canvas;
  const hands = new Map();
  let pinch = 0;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    hands.set(event.pointerId, event);
    mouse.down = { x: event.clientX, y: event.clientY, moved: false };
    pinch = 0;
  });
  canvas.addEventListener("pointermove", (event) => {
    Object.assign(mouse, { x: event.clientX, y: event.clientY, near: 1, idle: 0 });
    if (!hands.has(event.pointerId)) return;
    const before = hands.get(event.pointerId);
    hands.set(event.pointerId, event);
    if (hands.size === 2) {
      const [a, b] = [...hands.values()];
      const apart = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) view.zoom = clamp((view.zoom * pinch) / apart, 0.35, 1.6);
      pinch = apart;
      mouse.down.moved = true;
      return;
    }
    if (Math.hypot(event.clientX - mouse.down.x, event.clientY - mouse.down.y) > 5) mouse.down.moved = true;
    if (!mouse.down.moved) return;
    view.wanted = undefined;
    view.spin = -(event.clientX - before.clientX) * 0.006;
    view.yaw += view.spin;
    view.pitch = clamp(view.pitch + (event.clientY - before.clientY) * 0.005, -1.1, 1.2);
  });
  const release = (event) => {
    hands.delete(event.pointerId);
    if (event.type !== "pointerup" || mouse.down?.moved) return;
    const person = nearest(event.clientX, event.clientY, Math.min(lived, creature.people));
    if (person.distance < 16 && colony.cells[person.index]) return focus(colony.cells[person.index][1]);
    const touched = nearest(event.clientX, event.clientY, creature.seats.length);
    if (touched.distance > 60) return leave();
    // Light runs through the whole body from where it was touched, and it darts away.
    creature.ping = [...creature.spots.subarray(touched.index * 3, touched.index * 3 + 3)];
    creature.pingAge = 0;
    fright = 1;
    const away = project(creature.at);
    speed = [clamp((away[0] - event.clientX) / 90, -2, 2), 2.2, -0.8];
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(event.deltaY * 0.0012), 0.35, 1.6);
  }, { passive: false });
  canvas.addEventListener("pointerleave", () => (mouse.near = 0));

  $("find").addEventListener("submit", (event) => {
    event.preventDefault();
    focus($("who").value);
  });
  $("stars").addEventListener("input", (event) => {
    leave();
    state.playing = false;
    imagine(toStars(+event.target.value));
    greet();
  });
  $("play").addEventListener("click", () => {
    leave();
    Object.assign(state, { playing: true, shown: 0 });
    imagine(0);
  });
  addEventListener("hashchange", () => focus(decodeURIComponent(location.hash.slice(1))));
  addEventListener("keydown", (event) => event.key === "Escape" && leave());

  function frame(now) {
    const seconds = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
    frame.last = now;
    if (!calm) clock += seconds;
    pace.watch(seconds);
    sea.resize();

    if (state.playing) {
      const value = toValue(state.goal) + seconds * 34;
      imagine(Math.min(10000, Math.max(state.goal + (value > 5 ? 1 : 0), Math.floor(10 ** (value / 100) - 1), 1)));
      if (state.goal >= 10000) state.playing = false;
      $("stars").value = toValue(state.goal);
      greet();
    }
    // It grows on the same scale as the slider, so ten people arrive as slowly as a thousand.
    const value = nearer(toValue(state.shown), toValue(state.goal), 3, seconds);
    const settled = calm || Math.abs(value - toValue(state.goal)) < 0.2;
    state.shown = settled ? state.goal : 10 ** (value / 100) - 1;
    creature.become(state.shown, isDark);

    const focused = state.focus >= 0;
    const wide = innerWidth > 760;
    fright = nearer(fright, 0, 0.9, seconds);
    if (!calm) creature.beat += seconds * (0.19 + 0.55 * fright);
    creature.pingAge += seconds;
    creature.move();

    // It drifts on its own, comes closer when it notices you, and surges with every stroke.
    mouse.idle = (mouse.idle ?? 0) + seconds;
    const interest = mouse.near * smooth(8, 4, mouse.idle) * (1 - fright);
    const [mx, my] = [(mouse.x / innerWidth) * 2 - 1, 1 - (mouse.y / innerHeight) * 2];
    const home = [Math.sin(clock * 0.21) * 0.35, Math.sin(clock * 0.33) * 0.16, Math.cos(clock * 0.17) * 0.3];
    const side = [Math.cos(view.yaw), Math.sin(view.yaw)];
    const reach = focused ? 0 : interest * 0.55;
    const goal = [home[0] + (mx - view.shift) * side[0] * reach, home[1] + my * reach * 0.6, home[2] - mx * side[1] * reach];
    const push = 0.35 + 1.3 * creature.squeeze;
    if (!calm)
      for (let j = 0; j < 3; j++) {
        speed[j] += (goal[j] - creature.at[j]) * 0.9 * push * seconds + (j === 1 ? (creature.squeeze - 0.45) * 0.35 * seconds : 0);
        speed[j] *= Math.exp(-1.1 * seconds);
        creature.at[j] += speed[j] * seconds;
        creature.drag[j] = nearer(creature.drag[j], clamp(-speed[j] * 0.55, -0.5, 0.5), 2.2, seconds);
      }
    creature.pose = turned(Math.sin(clock * 0.13) * 0.22, -0.05 + speed[2] * 0.12, clamp(-speed[0] * 0.3, -0.5, 0.5));
    creature.gaze = [nearer(creature.gaze[0], interest * (mx - view.shift) * 0.55 + Math.sin(clock * 0.4) * 0.08, 5, seconds), nearer(creature.gaze[1], interest * my * 0.5, 5, seconds)];
    const blink = calm ? 9 : (clock % 5.3) - 5;
    creature.lid = mix(0.04, 1.2, clamp(Math.abs(blink - 0.12) / 0.12));
    creature.dim = nearer(creature.dim ?? 1, focused ? 0.3 : 1, 4, seconds);

    babies.forEach((baby, i) => {
      if (!calm) baby.beat += seconds * (0.3 + i * 0.02);
      baby.move();
      baby.at = baby.home.map((v, j) => v + creature.at[j] * 0.4 + Math.sin(clock * (0.23 + i * 0.03) + i * 2 + j * 1.7) * 0.25);
      baby.pose = turned(Math.sin(clock * 0.2 + i) * 0.6, 0, Math.sin(clock * 0.31 + i) * 0.2);
      baby.lid = creature.lid;
    });

    // The camera: far enough back to see all of it, or right next to the cell you asked for.
    view.spin *= Math.exp(-3 * seconds);
    if (!mouse.down?.moved || !hands.size) view.yaw += view.spin;
    if (view.wanted !== undefined) {
      const left = Math.atan2(Math.sin(view.wanted - view.yaw), Math.cos(view.wanted - view.yaw));
      view.yaw += left * (1 - Math.exp(-2 * seconds));
    } else if (!focused && !calm && !hands.size) view.yaw += (Math.sin(clock * 0.08) * 0.38 - view.yaw) * 0.12 * seconds;
    const { size } = creature.body;
    const full = (wide ? 5 : 7) + (wide ? 2.7 : 4) * size;
    const ease = calm ? 60 : 2.4;
    view.distance = nearer(view.distance, (focused ? 3 : full) * view.zoom, ease, seconds);
    const middle = [creature.at[0] * 0.5, -0.3 - 0.8 * size - (wide ? 0 : 0.9 + size * 0.5), creature.at[2] * 0.5];
    const spot = focused && creature.spots.length > state.focus * 3 ? creature.place(state.focus) : middle;
    view.target = view.target.map((v, j) => nearer(v, spot[j], ease, seconds));
    view.shift = nearer(view.shift ?? 0.3, wide ? 0.3 : 0, ease, seconds);
    view.focal = 2.1;
    const [a, b, c, d] = [Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch)];
    view.look = [a, b * d, b * c, 0, c, -d, -b, a * d, a * c];
    const [hx, hy] = project(creature.at);
    view.heart = [(hx / innerWidth - 0.5) * (innerWidth / innerHeight), 0.5 - hy / innerHeight];

    sea.draw([...babies, creature], view, clock);

    const tag = $("tag");
    if (focused) {
      const [x, y] = project(creature.place(state.focus));
      tag.style.transform = `translate(${clamp(x - tag.offsetWidth / 2, 8, innerWidth - tag.offsetWidth - 8)}px,${clamp(y - 58, 8, innerHeight - 40)}px)`;
    } else if (mouse.near && lived && !hands.size) {
      const { index, distance } = nearest(mouse.x, mouse.y, Math.min(lived, creature.people, 3000));
      const person = distance < 16 && colony.cells[index];
      tag.className = person ? "on" : "";
      if (person) {
        const [x, y] = project(creature.place(index));
        tag.textContent = person[1];
        tag.style.transform = `translate(${x - tag.offsetWidth / 2}px,${y - 44}px)`;
      }
    }
    requestAnimationFrame(frame);
  }

  view.shift = 0.3;
  view.focal = 2.1;
  imagine(state.goal);
  $("stars").value = toValue(state.goal);
  greet();
  creature.become(0, isDark);
  creature.move();
  requestAnimationFrame(frame);
  if (location.hash) focus(decodeURIComponent(location.hash.slice(1)));
}

load()
  .then(start)
  .catch((error) => {
    console.error(error);
    $("say").textContent = "It can't be shown here, because this browser has WebGL2 turned off. You can still star it.";
  });
