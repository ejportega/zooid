// Small helpers for describing living shapes. Time runs from 0 to 1 and then repeats: one swimming stroke.

export const TAU = Math.PI * 2;

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const range = (count, make) => Array.from({ length: count }, (_, i) => make(i));

/** A sine that repeats with every stroke. `lag` is how much later it happens, in strokes. */
export const wave = (t, lag = 0) => Math.sin(TAU * (t - lag));

/** How contracted the body is, 0 to 1: a quick squeeze, then a slow release, the way jellyfish swim. */
export function stroke(t, lag = 0) {
  const at = (((t - lag) % 1) + 1) % 1;
  return at < 0.3 ? smooth(0, 0.3, at) : 1 - smooth(0.3, 1, at);
}

export const add = (a, b, scale = 1) => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const length = Math.hypot(...a) || 1;
  return a.map((v) => v / length);
};
