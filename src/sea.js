// Draws the sea and everything in it with WebGL2. No library: it is a handful of programs and one bloom.

import * as shaders from "./shaders.js";
import { range } from "./shape.js";

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const STRIP = new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]);
const BLURS = 6;

export class Sea {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("This page needs WebGL2, which this browser has turned off.");
    Object.assign(this, { gl, canvas, quality: 1 });
    this.deep = Boolean(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    this.programs = Object.fromEntries(Object.entries(shaders).map(([name, sources]) => [name, this.program(...sources)]));
    this.quad = this.buffer(QUAD);
    this.strip = this.buffer(STRIP);
    this.screen = this.layout(() => this.read(this.quad, 0, 2));
    const seeds = this.buffer(new Float32Array(range(700 * 4, () => Math.random())));
    this.specks = this.layout(() => {
      this.read(this.quad, 0, 2);
      this.read(seeds, 1, 4, 16, 0, 1);
    });
    gl.disable(gl.DEPTH_TEST);
  }

  program(vertex, fragment) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(program, i);
      uniforms[name] = { type, where: gl.getUniformLocation(program, name) };
    }
    return { program, uniforms };
  }

  use({ program, uniforms }, values) {
    const { gl } = this;
    gl.useProgram(program);
    for (const [name, value] of Object.entries(values)) {
      if (!uniforms[name]) continue;
      const { type, where } = uniforms[name];
      if (type === gl.FLOAT) gl.uniform1f(where, value);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(where, value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(where, value);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(where, value);
      else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(where, false, value);
      else gl.uniform1i(where, value);
    }
  }

  buffer(data) {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  }

  fill(buffer, data) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.DYNAMIC_DRAW);
  }

  read(buffer, slot, size, stride = 0, offset = 0, each = 0) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(slot, each);
  }

  layout(describe) {
    const layout = this.gl.createVertexArray();
    this.gl.bindVertexArray(layout);
    describe();
    this.gl.bindVertexArray(null);
    return layout;
  }

  /** Strands. A segment reads its two ends from neighbouring points of the same buffer. */
  lines() {
    const [points, look] = [this.buffer(), this.buffer()];
    const lines = { count: 0, move: (data) => this.fill(points, data) };
    lines.look = (data, count) => {
      this.fill(look, data);
      lines.count = count;
    };
    lines.layout = this.layout(() => {
      this.read(this.strip, 0, 2);
      this.read(points, 1, 3, 12, 0, 1);
      this.read(points, 2, 3, 12, 12, 1);
      this.read(look, 3, 4, 20, 0, 1);
      this.read(look, 4, 1, 20, 16, 1);
    });
    return lines;
  }

  lights() {
    const [spots, look] = [this.buffer(), this.buffer()];
    const lights = { count: 0, move: (data) => this.fill(spots, data) };
    lights.look = (data, count) => {
      this.fill(look, data);
      lights.count = count;
    };
    lights.layout = this.layout(() => {
      this.read(this.quad, 0, 2);
      this.read(spots, 1, 3, 12, 0, 1);
      this.read(look, 2, 4, 24, 0, 1);
      this.read(look, 3, 2, 24, 16, 1);
    });
    return lights;
  }

  sheet(rings, slices) {
    const { gl } = this;
    const grid = this.buffer();
    const corners = range(rings * slices, (i) => {
      const a = Math.floor(i / slices) * (slices + 1) + (i % slices);
      const b = a + slices + 1;
      return [a, b, a + 1, a + 1, b, b + 1];
    }).flat();
    const sheet = { count: corners.length, move: (data) => this.fill(grid, data) };
    sheet.layout = this.layout(() => {
      this.read(grid, 0, 3, 24, 0);
      this.read(grid, 1, 3, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
    });
    return sheet;
  }

  resize() {
    const { gl, canvas } = this;
    const density = Math.min(devicePixelRatio || 1, 2) * this.quality;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight].map((v) => Math.max(2, Math.round(v * density)));
    if (canvas.width === width && canvas.height === height && this.images) return;
    Object.assign(canvas, { width, height });
    for (const image of this.images ?? []) {
      gl.deleteTexture(image.texture);
      gl.deleteFramebuffer(image.frame);
    }
    this.images = range(BLURS + 1, (i) => this.image(Math.max(1, width >> i), Math.max(1, height >> i)));
    // Thin bright lines flicker without smoothing, so the scene is drawn into a multisampled buffer first.
    if (this.raw) {
      gl.deleteRenderbuffer(this.raw.store);
      gl.deleteFramebuffer(this.raw.frame);
    }
    const store = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    const format = this.deep ? gl.RGBA16F : gl.RGBA8;
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), format, width, height);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store);
    this.raw = { store, frame };
  }

  image(width, height) {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (this.deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { width, height, texture, frame };
  }

  paint(program, target, values, images = {}) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.frame ?? null);
    gl.viewport(0, 0, target?.width ?? this.canvas.width, target?.height ?? this.canvas.height);
    Object.values(images).forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, image.texture);
    });
    this.use(program, { ...values, ...Object.fromEntries(Object.keys(images).map((name, unit) => [name, unit])) });
    gl.bindVertexArray(this.screen);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** One frame. `view` comes from the page: where the camera is and what it looks at. */
  draw(creatures, view, time) {
    const { gl, programs, canvas } = this;
    const lens = [view.distance, view.focal, canvas.width / canvas.height, view.shift];
    const shared = { uLook: view.look, uTarget: view.target, uLens: lens, uTime: time, uPixel: 2 / canvas.height };

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.raw.frame);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    this.use(programs.sea, { uTime: time, uAspect: lens[2], uPitch: view.pitch, uHeart: view.heart });
    gl.bindVertexArray(this.screen);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    this.use(programs.plankton, shared);
    gl.bindVertexArray(this.specks);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 700);

    for (const creature of creatures) {
      const body = {
        ...shared,
        uPose: creature.pose,
        uAt: creature.at,
        uDrag: creature.drag,
        uScale: creature.scale,
        uPing: creature.ping,
        uPingAge: creature.pingAge,
      };
      const { colours } = creature;
      gl.blendFunc(gl.ONE, gl.ONE);
      this.use(programs.skin, { ...body, uInk: colours.skin, uWarm: colours.warm, uBeat: creature.squeeze });
      gl.bindVertexArray(creature.skin.layout);
      gl.drawElements(gl.TRIANGLES, creature.skin.count, gl.UNSIGNED_SHORT, 0);
      this.use(programs.strands, body);
      gl.bindVertexArray(creature.lines.layout);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, creature.lines.count);

      const lights = () => {
        this.use(programs.cells, { ...body, uMine: creature.mine ?? -1, uDim: creature.dim ?? 1 });
        gl.bindVertexArray(creature.lights.layout);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, creature.lights.count);
      };
      lights();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const { at, facing, radius } of creature.eyes()) {
        const face = { ...body, uEye: at, uFacing: facing, uRadius: radius, uLid: creature.lid, uIris: colours.iris, uRim: colours.rim };
        this.use(programs.eye, { ...face, uGaze: [creature.gaze[0], creature.gaze[1], 0.75] });
        gl.bindVertexArray(this.screen);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    const [scene, ...blurs] = this.images;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.raw.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.frame);
    gl.blitFramebuffer(0, 0, scene.width, scene.height, 0, 0, scene.width, scene.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.BLEND);
    this.images.slice(0, -1).forEach((from, i) => {
      this.paint(programs.shrink, blurs[i], { uStep: [0.5 / from.width, 0.5 / from.height] }, { uImage: from });
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = blurs.length - 1; i > 0; i--) {
      const from = blurs[i];
      this.paint(programs.spread, blurs[i - 1], { uStep: [1 / from.width, 1 / from.height], uGain: 0.62 }, { uImage: from });
    }
    gl.disable(gl.BLEND);
    this.paint(programs.develop, null, { uTime: time % 10 }, { uImage: scene, uBloom: blurs[0] });
  }
}
