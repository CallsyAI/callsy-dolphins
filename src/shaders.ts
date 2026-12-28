import {DOLPHINS, METERS, SEGMENTS, SPLASHES} from "./shape.js"

/** Places every dot of the dolphins and of the water. */
export const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location=0) in vec4 aBody; // Along from nose to tail, up, side. Shade from dark to pale.
layout(location=1) in vec4 aKind; // Part: 0 body, 1 fin, 2 flipper, 3 water. Slot. Direction of the skin: up, side.
layout(location=2) in vec4 aSeed; // Four random numbers.
uniform vec2 uRes;
uniform float uDpr, uTime, uDark;
uniform float uGone; // Seconds since the dolphins started to dissolve, or 0.
uniform float uFilm; // Seconds of the film in one real second.
uniform vec3 uPointer;
uniform vec4 uArea;      // Middle and height of the water, half width, highest place.
uniform vec4 uMass[${DOLPHINS}];   // Center of mass, body length.
uniform float uRoll[${DOLPHINS}];
uniform vec2 uSpine[${DOLPHINS * (SEGMENTS + 1)}]; // Points from nose to tail for each dolphin.
uniform vec4 uPlane[${DOLPHINS}];  // Heading in x and z, opacity, height of the water.
uniform vec4 uMove[${DOLPHINS}];   // Velocity along the heading and up, wetness, 0 when it is not jumping and else 1 plus the seconds since the dive.
uniform vec4 uSplash[${SPLASHES}]; // Place, age in seconds.
uniform vec4 uThrow[${SPLASHES}];  // Pixels in a meter, speed in meters a second, kind, speed along the surface.
uniform vec4 uFlow[${SPLASHES}];   // Seconds the body needs to pass, its radius in meters, a random number.
out float vAlpha;

const float CAMERA = 1100.;
const float PI = 3.14159265;
const float GRAVITY = 9.81;
const float LIGHT = .6; // How much the light shapes the skin.
const int SEGMENTS = ${SEGMENTS};

struct Dot { vec3 pos; float size; float alpha; };

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// Seconds since a dot let go of the dolphin. The tail goes first and the nose last.
float freed() { return max(uGone - .8 * (1. - aBody.x) - .3 * aSeed.w, 0.); }

// Slow whirls of air. Neighbours always move together, so the dots flow like smoke.
vec2 air(vec2 p) {
  vec4 a = vec4(p * vec2(.015, .019), p * vec2(.034, .029)) + vec4(.6, -.5, -.7, .4) * uGone + vec4(0., 1., 1.3, 2.1);
  return vec2(sin(a.x) * cos(a.y) + .5 * sin(a.z) * cos(a.w), -cos(a.x) * sin(a.y) - .5 * cos(a.z) * sin(a.w));
}

float chance(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }

// Water leaves the surface as long as the body passes through it.
// It breaks into fingers, and every finger breaks into drops.
// Gravity pulls the drops down. The air stops the small ones and lets the big ones fly.
Dot water() {
  int i = int(aKind.y);
  vec4 e = uSplash[i], t = uThrow[i], flow = uFlow[i];
  Dot none = Dot(vec3(uArea.xy, 0.), 1., 0.);
  if (e.w < 0.) return none;
  float grain = pow(aSeed.z, 3.5), extra = fract(aSeed.x * 91.7 + aSeed.y * 37.3), pick = fract(aSeed.w * 53.1 + aSeed.z * 17.9);
  float birth, ring, out1, up, lean, a = aSeed.x * 2. * PI;

  if (t.z < .5) {
    // On the way out the body pulls up a thin skirt of water.
    birth = flow.x * aSeed.w * .95;
    float finger = floor(aSeed.x * 34.), reach = .35 + .65 * chance(finger + flow.z);
    a = (finger + (extra - .5) * .8) / 34. * 2. * PI;
    ring = flow.y * (.3 + .7 * sin(PI * min(birth / flow.x + .1, 1.)));
    up = t.y * reach * (.15 + .75 * aSeed.y);
    out1 = t.y * (.05 + .1 * aSeed.y);
    lean = t.w * .3 * aSeed.y;
  } else if (t.z < 1.5) {
    // On the way in the body pushes a crown of water outwards.
    birth = flow.x * .75 * pow(aSeed.w, 1.4);
    float finger = floor(aSeed.x * 27.), reach = .4 + .6 * chance(finger + flow.z), steep = 1.02 + .32 * chance(finger * 3.1 + flow.z);
    a = (finger + (extra - .5) * mix(1., .22, aSeed.y)) / 27. * 2. * PI;
    ring = flow.y * (.45 + .55 * sin(PI * min(birth / flow.x + .2, 1.)));
    float speed = t.y * reach * (.12 + .88 * pow(aSeed.y, .8)) * mix(1., .55, birth / flow.x);
    up = speed * sin(steep);
    out1 = speed * cos(steep);
    lean = t.w * .1;
  } else {
    // The hole behind the tail closes and lifts a small, soft column.
    birth = .1 * aSeed.w;
    ring = flow.y * .3 * extra;
    up = t.y * (.1 + .75 * aSeed.y * chance(floor(aSeed.x * 9.) + flow.z));
    out1 = t.y * .09 * extra;
    lean = t.w * .1;
  }

  float age = e.w - birth;
  if (age < 0.) return none;
  vec3 v = vec3(cos(a) * out1 + lean, up, sin(a) * out1), p = vec3(cos(a) * ring + t.w * birth * .12, 0., sin(a) * ring);
  float alpha, size;

  if (pick < .16 && t.z > .5) {
    // Foam stays on the surface and spreads.
    float open = 1. - exp(-age * 1.8);
    p.x += cos(a) * open * t.y * (.1 + .3 * aSeed.y);
    p.z += sin(a) * open * t.y * .2;
    p.y = (.008 + .03 * extra) * (1. + .6 * sin(age * 7. + aSeed.y * 30.)) * exp(-age * .8);
    alpha = .5 * exp(-age * 1.5) * smoothstep(0., .1, age);
    size = 1.3;
  } else {
    float drag = mix(5., .3, sqrt(grain)), slowed = (1. - exp(-drag * age)) / drag;
    p.xz += v.xz * slowed;
    p.y = (v.y + GRAVITY / drag) * slowed - GRAVITY * age / drag;
    alpha = mix(.42, .85, grain) * exp(-age * mix(1.5, .1, grain)) * step(0., p.y) * smoothstep(0., .02, age);
    size = mix(1., 3.1, grain);
  }
  return Dot(e.xyz + p * t.x, size * clamp(t.x / 90., .8, 1.4), alpha);
}

Dot dolphin() {
  int i = int(aKind.y);
  vec4 mass = uMass[i], plane = uPlane[i], move = uMove[i];
  if (move.w < .5) return Dot(vec3(uArea.xy, 0.) + (aSeed.xyz - .5) * vec3(uArea.z * 1.4, 20., 60.), 1.6, 0.);

  float along = aBody.x;
  vec2 slice = aBody.yz;

  // Place on the spine.
  float place = along * float(SEGMENTS);
  int j = clamp(int(place), 0, SEGMENTS - 1), base = i * (SEGMENTS + 1);
  float f = place - float(j);
  vec2 b = uSpine[base + j], c = uSpine[base + j + 1];
  vec2 a = j > 0 ? uSpine[base + j - 1] : 2. * b - c;
  vec2 d = j < SEGMENTS - 1 ? uSpine[base + j + 2] : 2. * c - b;
  vec2 k1 = c - a, k2 = 2. * a - 5. * b + 4. * c - d, k3 = 3. * b - a - 3. * c + d;
  vec2 at = .5 * (2. * b + k1 * f + k2 * f * f + k3 * f * f * f);
  vec2 t2 = -normalize(k1 + 2. * k2 * f + 3. * k3 * f * f + vec2(.0001, 0.)), n2 = vec2(-t2.y, t2.x);

  vec3 heading = vec3(plane.x, 0., plane.y), side = vec3(-plane.y, 0., plane.x);
  vec3 up = heading * n2.x + vec3(0., n2.y, 0.);
  mat2 roll = turn(uRoll[i]);
  slice = roll * slice;
  vec2 skin = roll * aKind.zw;
  vec3 p = mass.xyz + heading * at.x + vec3(0., at.y, 0.) + (up * slice.x + side * slice.y) * mass.w;
  vec3 n = up * skin.x + side * skin.y;

  // A free dot starts where it let go. It keeps the speed of the body, and the air slows it down.
  float free = freed(), back = free * uFilm, drift = (1. - exp(-free * 1.6)) / 1.6 * uFilm;
  float g = GRAVITY * mass.w / ${METERS.toFixed(1)}, fall = max(back - (move.w - 1.), 0.);
  p += heading * move.x * (drift - back);
  p.y += (move.y + g * fall) * drift - move.y * back - .5 * g * fall * fall;

  float isOver = smoothstep(-1., mix(7., 41., smoothstep(0., .6, uGone)), p.y - plane.w);
  float light = dot(n, normalize(vec3(-.3, .8, .52)));
  float shine = pow(max(light, 0.), 14.) * .55 * move.z;
  float near = 1.;
  if (aKind.x < .5) near = smoothstep(-.02, .2, n.z);
  else if (aKind.x < 1.5) { light = .35; shine = 0.; }
  else { near = step(0., (side * slice.y).z); light = .3; shine = 0.; }

  // Light plays over the wet skin.
  float glint = sin(aBody.x * 46. - uTime * 9. + sin(aBody.y * 60. + uTime * 5.) * 1.6);
  shine += .16 * move.z * smoothstep(.55, 1., glint) * smoothstep(.1, .8, light);

  float shade = aBody.w;
  float lit = max(light, 0.);
  float inkTone = mix(.96, .12, shade) * mix(1., 1.14 - .5 * lit, LIGHT) + .14 * smoothstep(.35, .0, n.z) * step(aKind.x, .5) - shine * LIGHT;
  float glowTone = mix(.27, 1., shade) * mix(1., .62 + .5 * lit, LIGHT) + shine * LIGHT;
  // The dots of a small dolphin sit closer together, so each one shows less.
  float thin = min(mass.w / 152., 1.);
  float alpha = clamp(mix(inkTone, glowTone, uDark), .06, 1.) * near * isOver * plane.z * thin * thin;
  float size = clamp(mass.w / 132., 1.15, 2.7);

  // Water runs off the skin. The air slows it, so it trails behind the body.
  if (aSeed.y < .05 && aKind.x < .5) {
    float age = fract(uTime * 1.9 + aSeed.z * 9.) * .5, scale = mass.w / 2.5;
    vec3 v = heading * move.x + vec3(0., move.y, 0.);
    p += -v * age * age * 1.5 + ((aSeed.xzw - .5) * 1.5 * age) * scale;
    p.y -= .5 * GRAVITY * age * age * .35 * scale;
    alpha = move.z * (1. - age * 2.) * step(plane.w, p.y) * isOver * .6 * (1. - smoothstep(0., .6, uGone));
    size = mix(.9, 1.9, aSeed.z * aSeed.z);
  }
  return Dot(p, size, alpha);
}

void main() {
  Dot d;
  if (aKind.x < 2.5) d = dolphin();
  else d = water();

  // Free dots rise and flow with the air until they are gone.
  if (uGone > 0.) {
    float age = aKind.x < 2.5 ? freed() : uGone, go = age * age / (age + .55);
    for (int i = 0; i < 6; i++) d.pos.xy += (air(d.pos.xy) * 60. + vec2(0., 38. + 40. * aSeed.z)) * go / 6.;
    d.pos += (aSeed.xyy - .5) * vec3(26., 26., 110.) * go;
    d.alpha *= 1. - smoothstep(0., 1.75, age);
    d.size *= 1. + .7 * smoothstep(0., 1.4, age);
  }

  float depth = CAMERA - d.pos.z;
  if (depth < 40. || d.alpha < .004) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 0.;
    vAlpha = 0.;
    return;
  }
  float zoom = CAMERA / depth;
  vec2 at = uArea.xy + (d.pos.xy - uArea.xy) * zoom, gap = at - uPointer.xy;
  float push = uPointer.z * exp(-dot(gap, gap) / 7000.);
  at += gap / (length(gap) + .01) * push * 34.;
  gl_Position = vec4(at / (uRes * .5), 0., 1.);
  gl_PointSize = min(d.size * mix(1., zoom, .7), 22.) * uDpr;

  // Nothing shows outside the area until the dolphins dissolve.
  float side = abs(at.x - uArea.x) - uArea.z, top = at.y - uArea.y - uArea.w;
  float inside = (1. - smoothstep(-14., -2., side)) * (1. - smoothstep(-14., -2., top));
  vAlpha = d.alpha * mix(inside, 1., smoothstep(0., .3, uGone));
}
`

/** Draws every dot as a small soft circle. */
export const FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in float vAlpha;
uniform vec3 uInk;
out vec4 color;
void main() {
  float edge = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .32, edge) * vAlpha;
  color = vec4(uInk * a, a);
}
`
