// The GPU half of the page. Everything that glows is added together, then blurred into a bloom.

// Shared by every part of a body: how it leans, trails behind its own movement, and lands on screen.
const LIVE = `#version 300 es
precision highp float;
uniform mat3 uPose; uniform vec3 uAt, uDrag, uPing; uniform float uScale, uPingAge;
uniform mat3 uLook; uniform vec3 uTarget; uniform vec4 uLens; // distance, focal length, aspect, shift
vec3 live(vec3 p){
  float hang = max(0., -.25 - p.y);
  p += uDrag * hang * hang * .5 / (1. + hang * .5);
  return uAt + uPose * p * uScale;
}
vec3 seen(vec3 world){ vec3 v = uLook * (world - uTarget); v.z -= uLens.x; return v; }
vec4 lens(vec3 v){ return vec4(v.x * uLens.y / uLens.z - v.z * uLens.w, v.y * uLens.y, -.02 * v.z - .2, -v.z); }
float ripple(vec3 p){ float d = distance(p, uPing) - uPingAge * 2.6; return exp(-d * d * 26.) * exp(-uPingAge * 1.1) * 2.2; }
`;

const FRAGMENT = `#version 300 es
precision highp float; out vec4 o;
`;

export const strands = [
  LIVE +
    `layout(location=0) in vec2 corner; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec4 ink; layout(location=4) in float width;
uniform float uPixel; out vec3 colour; out float side;
void main(){
  vec3 va = seen(live(a)), vb = seen(live(b)); vec4 ca = lens(va), cb = lens(vb);
  vec2 along = (cb.xy / cb.w - ca.xy / ca.w) * vec2(uLens.z, 1.);
  along = length(along) > 1e-6 ? normalize(along) : vec2(1, 0);
  vec4 c = corner.x < .5 ? ca : cb; float w = width * uScale * uLens.y / c.w * 1.8;
  float thin = min(1., w / (uPixel * 1.5)); w = max(w, uPixel * 1.5);
  vec2 off = (vec2(-along.y, along.x) * corner.y + along * (corner.x * 2. - 1.) * .3) * w;
  gl_Position = c; gl_Position.xy += off / vec2(uLens.z, 1.) * c.w;
  float haze = exp(-max(0., c.w - uLens.x) * .16);
  side = corner.y; colour = ink.rgb * ink.rgb * ink.a * .62 * thin * haze * (1. + ripple(a) * 1.6);
}`,
  FRAGMENT + `in vec3 colour; in float side; void main(){ float g = exp(-side * side * 4.5); o = vec4(colour * g, 1); }`,
];

export const cells = [
  LIVE +
    `layout(location=0) in vec2 corner; layout(location=1) in vec3 at; layout(location=2) in vec4 ink; layout(location=3) in vec2 kind; // size, seed
uniform float uTime, uPixel, uDim; uniform int uMine; out vec3 colour; out vec2 q;
void main(){
  vec3 v = seen(live(at)); vec4 c = lens(v); bool mine = gl_InstanceID == uMine;
  float size = kind.x * uScale * uLens.y / c.w; if (mine) size *= 1.9;
  float thin = min(1., size / (uPixel * 2.)); size = max(size, uPixel * 2.);
  q = corner; gl_Position = c; gl_Position.xy += corner * size / vec2(uLens.z, 1.) * c.w;
  float twinkle = .8 + .2 * sin(uTime * (.7 + kind.y * 1.3) + kind.y * 40.);
  float haze = exp(-max(0., c.w - uLens.x) * .16);
  colour = ink.rgb * ink.rgb * ink.a * .8 * twinkle * thin * thin * haze * (1. + ripple(at) * 2.) * (mine ? 2.6 : uDim);
}`,
  FRAGMENT +
    `in vec3 colour; in vec2 q; void main(){ float d = dot(q, q); if (d > 1.) discard; float f = 1. - d; o = vec4(colour * (exp(-d * 60.) * 2.4 + exp(-d * 9.) * .5) * f, 1); }`,
];

export const skin = [
  LIVE +
    `layout(location=0) in vec3 at; layout(location=1) in vec3 normal; out vec3 v, n, p;
void main(){ v = seen(live(at)); n = uLook * uPose * normal; p = at; gl_Position = lens(v); }`,
  FRAGMENT +
    `in vec3 v, n, p; uniform vec3 uInk, uWarm; uniform float uBeat;
void main(){
  vec3 N = normalize(n), V = normalize(-v); float f = 1. - abs(dot(N, V));
  float rim = pow(f, 3.2), top = max(0., dot(N * sign(dot(N, V)), normalize(vec3(-.3, .9, .45))));
  float shine = pow(top, 26.) * .5 + pow(top, 4.) * .1;
  float inside = exp(-dot(p - vec3(0, .32, 0), p - vec3(0, .32, 0)) * 1.1);
  o = vec4(uInk * uInk * (.05 + rim * 1.1 + shine * .8) + uWarm * inside * (.05 + .1 * uBeat), 1);
}`,
];

export const eye = [
  LIVE +
    `layout(location=0) in vec2 corner; uniform vec3 uEye, uFacing; uniform float uRadius; out vec2 q; out float front;
void main(){
  vec3 v = seen(live(uEye)); vec4 c = lens(v); q = corner * 1.12;
  vec3 face = normalize(uLook * uPose * uFacing); front = dot(face, normalize(-v));
  // Seen from the side the eye is narrower, because it sits in the bell.
  vec2 lean = normalize(face.xy + 1e-5), off = corner * 1.12; float squash = mix(.45, 1., clamp(front, 0., 1.));
  off -= lean * dot(off, lean) * (1. - squash);
  gl_Position = c; gl_Position.xy += off * uRadius * uScale * uLens.y / vec2(uLens.z, 1.);
}`,
  FRAGMENT +
    `in vec2 q; in float front; uniform vec3 uGaze, uIris, uRim; uniform float uLid, uPixelEye;
void main(){
  float r = length(q), soft = fwidth(r) * 1.5; if (r > 1.12) discard;
  vec3 n = vec3(q, sqrt(max(0., 1. - r * r)));
  float a = acos(clamp(dot(n, normalize(uGaze)), -1., 1.)), fibres = .75 + .25 * sin(atan(q.y - uGaze.y * .5, q.x - uGaze.x * .5) * 38.);
  float iris = smoothstep(.5, .62, a) * (1. - smoothstep(.74, 1.02, a));
  vec3 c = vec3(.002, .006, .009) + uIris * iris * fibres * (.55 + .6 * smoothstep(.4, -.7, q.y));
  c += vec3(1.5) * smoothstep(.2, .14, length(q - vec2(-.3, .36))) + vec3(.6) * smoothstep(.09, .05, length(q - vec2(.33, -.3)));
  c += uRim * .1 * pow(min(1., r), 6.);
  float lid = smoothstep(uLid - soft, uLid + soft, abs(q.y)); c = mix(c, uRim * .16, lid);
  float ring = exp(-pow((r - .99) / .045, 2.)); c = mix(c, uRim * .8, ring * .9);
  float alpha = (1. - smoothstep(1.04 - soft, 1.04 + soft, r)) * mix(.12, 1., smoothstep(-.1, .25, front));
  o = vec4(c * alpha, alpha);
}`,
];

export const plankton = [
  LIVE +
    `layout(location=0) in vec2 corner; layout(location=1) in vec4 seed; uniform float uTime, uPixel; out vec2 q; out float light;
void main(){
  vec3 room = vec3(16, 12, 14), drift = vec3(sin(uTime * .1 + seed.w * 9.) * .3, uTime * (.05 + seed.w * .07), 0);
  vec3 p = mod(seed.xyz * room + drift - uTarget * .0, room) - room * .5; vec3 v = seen(p); if (v.z > -.6) { gl_Position = vec4(2, 2, 2, 1); return; }
  vec4 c = lens(v); float blur = abs(c.w - uLens.x) * .0045, size = (.008 + .014 * seed.w * seed.w + blur) * uLens.y / c.w; 
  light = .22 * pow(.018 / (.018 + blur), 1.5) * (.6 + .4 * sin(uTime * .8 + seed.w * 60.)); q = corner; size = max(size, uPixel * 1.2);
  gl_Position = c; gl_Position.xy += corner * size / vec2(uLens.z, 1.) * c.w;
}`,
  FRAGMENT + `in vec2 q; in float light; void main(){ float d = dot(q, q); o = vec4(vec3(.5, .95, .92) * light * smoothstep(1., .2, d), 1); }`,
];

const SCREEN = `#version 300 es
precision highp float; layout(location=0) in vec2 corner; out vec2 uv; void main(){ uv = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`;

export const sea = [
  SCREEN,
  FRAGMENT +
    `in vec2 uv; uniform float uTime, uAspect, uPitch; uniform vec2 uHeart;
float beam(float a, float s, float w){ return pow(.5 + .5 * sin(a * s + uTime * w), 3.); }
void main(){
  vec2 p = vec2((uv.x - .5) * uAspect, uv.y - .5); float up = uv.y + uPitch * .35;
  vec3 c = mix(vec3(.0006, .0025, .005), vec3(.001, .014, .024), smoothstep(-.1, 1.15, up));
  c += vec3(.001, .02, .028) * exp(-dot(p - uHeart, p - uHeart) * 2.2);
  vec2 sun = p - vec2(.25, 1.25); float a = atan(sun.x, -sun.y), fall = smoothstep(-.35, .75, p.y) ;
  c += vec3(.008, .045, .055) * fall * (beam(a, 17., .13) * beam(a, 41., -.21) + .35 * beam(a, 29., .17)) * .5;
  o = vec4(c, 1);
}`,
];

export const shrink = [
  SCREEN,
  FRAGMENT +
    `in vec2 uv; uniform sampler2D uImage; uniform vec2 uStep; void main(){
  o = (texture(uImage, uv + uStep * vec2(-1, -1)) + texture(uImage, uv + uStep * vec2(1, -1)) + texture(uImage, uv + uStep * vec2(-1, 1)) + texture(uImage, uv + uStep)) * .25; }`,
];

export const spread = [
  SCREEN,
  FRAGMENT +
    `in vec2 uv; uniform sampler2D uImage; uniform vec2 uStep; uniform float uGain; void main(){ vec3 c = texture(uImage, uv).rgb * 4.;
  for (int i = 0; i < 4; i++) { float s = i < 2 ? -1. : 1., t = i % 2 == 0 ? -1. : 1.; c += texture(uImage, uv + uStep * vec2(s, t)).rgb; }
  c += 2. * (texture(uImage, uv + uStep * vec2(1, 0)).rgb + texture(uImage, uv - uStep * vec2(1, 0)).rgb + texture(uImage, uv + uStep * vec2(0, 1)).rgb + texture(uImage, uv - uStep * vec2(0, 1)).rgb);
  o = vec4(c / 16. * uGain, 1); }`,
];

export const develop = [
  SCREEN,
  FRAGMENT +
    `in vec2 uv; uniform sampler2D uImage, uBloom; uniform float uTime;
float noise(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
void main(){
  vec3 c = texture(uImage, uv).rgb + texture(uBloom, uv).rgb * .2; vec2 p = uv - .5; c *= 1. - dot(p, p) * .7;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  o = vec4(c + (noise(gl_FragCoord.xy) - .5) / 160., 1);
}`,
];
