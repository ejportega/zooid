// One living body on the page: works out where every part is right now and keeps it on the GPU.

import { EYES, grow, seats, tinted } from "./body.js";
import { clamp, mix, stroke, unit } from "./shape.js";

const RINGS = 26;
const SLICES = 96;
const WARM = [[1, 0.72, 0.36], [1, 0.9, 0.74], [0.6, 1, 0.92], [1, 0.52, 0.42]]; // people
const DUST = 2600; // the faint specks that make the tissue look alive

// Seats never change, so each one is worked out once.
let known = [];
let knownFor = "";
function seatsOf(body, count) {
  const shape = body.organs.map((organ) => organ.name).join();
  if (shape !== knownFor || known.length < count) {
    known = seats(body, Math.max(count, 256, Math.min(known.length * 2, 12000)));
    knownFor = shape;
  }
  return known;
}

export class Creature {
  constructor(sea, { turn = 0, scale = 1, dust = DUST, most = 10000 } = {}) {
    Object.assign(this, { sea, turn, scale, dust, most, at: [0, 0, 0], drag: [0, 0, 0], ping: [0, 0, 0], pingAge: 99, beat: Math.random(), stars: -1 });
    this.pose = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.gaze = [0, 0];
    this.lid = 1.2;
    this.lines = sea.lines();
    this.lights = sea.lights();
    this.skin = sea.sheet(RINGS, SLICES);
    this.grid = new Float32Array((RINGS + 1) * (SLICES + 1) * 6);
  }

  /** Changes how many people it is made of. `dark` says which cells have nobody in them. */
  become(stars, dark = () => false) {
    if (stars === this.stars && dark === this.dark) return;
    Object.assign(this, { stars, dark });
    this.body = grow(stars);
    const { strands, size } = this.body;
    const vivid = mix(0.8, 1.1, clamp(size));

    const total = strands.reduce((sum, strand) => sum + strand.points, 0);
    this.points = new Float32Array(total * 3);
    const look = new Float32Array(total * 5);
    this.first = [];
    let index = 0;
    for (const strand of strands) {
      this.first.push(index);
      const colour = tinted(strand.colour, this.turn);
      for (let k = 0; k < strand.points; k++, index++) {
        const thin = strand.taper ? 1 - 0.65 * (k / strand.points) : 1;
        const end = k === strand.points - 1; // no line from the end of one strand to the start of the next
        look.set([...colour, end ? 0 : strand.light * vivid * thin, strand.width * thin], index * 5);
      }
    }
    this.lines.look(look, total - 1);

    // People come first, so a light's index is its cell number less one.
    this.people = Math.min(Math.ceil(stars), this.most);
    const places = seatsOf(this.body, this.people);
    const share = strands.map((strand) => strand.points * (strand.fine ? 0.4 : 1) * Math.min(1, strand.width * 90));
    const sum = share.reduce((a, b) => a + b, 0);
    this.seats = places.slice(0, this.people);
    share.forEach((part, strand) => {
      const count = Math.round((part / sum) * this.dust);
      for (let k = 0; k < count; k++) this.seats.push({ strand, along: (k + 0.5) / count });
      if (strands[strand].tip) this.seats.push({ strand, along: 1, size: strands[strand].tip * 1.6 });
    });
    this.spots = new Float32Array(this.seats.length * 3);
    const lit = new Float32Array(this.seats.length * 6);
    const crowd = mix(0.1, 0.05, clamp(Math.log10(1 + stars) / 4));
    this.seats.forEach((seat, i) => {
      const seed = (i * 0.754877) % 1;
      if (i < this.people) {
        const born = clamp(stars - i);
        const light = dark(i) ? 0.05 : 0.95 * born;
        lit.set([...tinted(WARM[i % 4], this.turn), light, crowd * (0.8 + 0.5 * seed), seed], i * 6);
      } else {
        const strand = strands[seat.strand];
        lit.set([...tinted(strand.colour, this.turn), strand.light * (seat.size ? 1 : 0.55 * seed), seat.size ?? 0.024 + 0.02 * seed, seed], i * 6);
      }
    });
    this.lights.look(lit, this.seats.length);
  }

  /** Moves every point to where it is at this moment of the stroke. */
  move() {
    const { strands, skins } = this.body;
    const t = this.beat % 1;
    const { points, first, spots, grid } = this;
    strands.forEach(({ path, points: count }, s) => {
      for (let k = 0; k < count; k++) points.set(path(k / (count - 1), t), (first[s] + k) * 3);
    });
    this.seats.forEach(({ strand, along }, i) => {
      const step = along * (strands[strand].points - 1);
      const from = Math.min(Math.floor(step), strands[strand].points - 2);
      const a = (first[strand] + from) * 3;
      for (let j = 0; j < 3; j++) spots[i * 3 + j] = mix(points[a + j], points[a + 3 + j], step - from);
    });
    const { at } = skins[0];
    const row = (SLICES + 1) * 6;
    for (let r = 0; r <= RINGS; r++)
      for (let s = 0; s <= SLICES; s++) grid.set(at(Math.max(0.004, r / RINGS), s / SLICES, t), r * row + s * 6);
    for (let r = 0; r <= RINGS; r++)
      for (let s = 0; s <= SLICES; s++) {
        const here = r * row + s * 6;
        const [up, down] = [Math.max(0, r - 1) * row + s * 6, Math.min(RINGS, r + 1) * row + s * 6];
        const [left, right] = [r * row + ((s || SLICES) - 1) * 6, r * row + ((s % SLICES) + 1) * 6];
        const a = [0, 1, 2].map((j) => grid[down + j] - grid[up + j]);
        const b = [0, 1, 2].map((j) => grid[right + j] - grid[left + j]);
        grid[here + 3] = a[1] * b[2] - a[2] * b[1];
        grid[here + 4] = a[2] * b[0] - a[0] * b[2];
        grid[here + 5] = a[0] * b[1] - a[1] * b[0];
      }
    this.lines.move(points);
    this.lights.move(spots);
    this.skin.move(grid);
    this.lift = at(0.52, 0, t)[1] - at(0.52, 0, 0)[1];
    this.squeeze = stroke(t);
  }

  /** Where a light is in the world, after leaning and trailing. The shaders do the same. */
  place(index) {
    const p = [...this.spots.subarray(index * 3, index * 3 + 3)];
    const hang = Math.max(0, -0.25 - p[1]);
    const pull = (hang * hang * 0.5) / (1 + hang * 0.5);
    const q = p.map((v, j) => v + this.drag[j] * pull);
    const m = this.pose;
    return [0, 1, 2].map((j) => this.at[j] + this.scale * (m[j] * q[0] + m[j + 3] * q[1] + m[j + 6] * q[2]));
  }

  eyes() {
    return EYES.map(({ at: [x, y, z], radius }) => ({
      at: [x, y + this.lift, z * (1 - 0.06 * this.squeeze)],
      facing: unit([x * 0.9, 0.12, z]),
      radius,
    }));
  }
}
