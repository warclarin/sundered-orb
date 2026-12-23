import { LAND, SITES } from "./geometry";

const N = LAND;
const S = SITES.length;

const NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return s / 0.9375;
}
/* Print dots, laid out in screen space at a 30 degree angle. */
float dots(vec2 px, float size, float amount) {
  vec2 r = mat2(0.866, -0.5, 0.5, 0.866) * px / size;
  float d = length(fract(r) - 0.5);
  float radius = 0.62 * sqrt(clamp(amount, 0.0, 1.0));
  return 1.0 - smoothstep(radius - 0.12, radius + 0.12, d);
}
`;

export const planetVertex = /* glsl */ `
attribute vec3 onMap;
uniform float uFlat;
varying vec3 vDir;
varying vec3 vView;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(mix(position, onMap, uFlat), 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const planetFragment = /* glsl */ `
precision highp float;
uniform vec4 uSites[${S}]; /* direction + size bonus */
uniform vec4 uDark[${N}];  /* rgb + terrain index */
uniform vec3 uLight[${N}];
uniform int uSelected;
uniform int uHover;
uniform float uFocus;
uniform float uTime;
uniform float uPixel;
uniform float uFlat;
uniform vec3 uCompass;
varying vec3 vDir;
varying vec3 vView;
${NOISE}

const vec3 INK = vec3(0.063, 0.067, 0.141);

float tri(float x) { return abs(fract(x) - 0.5) * 4.0 - 1.0; }

/* Must stay in step with warp() in geometry.ts. */
vec3 warp(vec3 p) {
  vec3 a = p + 0.055 * vec3(
    tri(p.y * 1.9 + p.z * 1.3 + 0.17),
    tri(p.z * 1.7 + p.x * 1.5 + 0.43),
    tri(p.x * 2.1 + p.y * 1.1 + 0.71));
  vec3 b = a + 0.016 * vec3(
    tri(a.y * 7.3 + a.z * 5.1),
    tri(a.z * 6.7 + a.x * 5.9),
    tri(a.x * 7.9 + a.y * 4.7));
  return normalize(b + 0.006 * vec3(
    tri(b.y * 19.0 + b.z * 13.0),
    tri(b.z * 17.0 + b.x * 15.0),
    tri(b.x * 21.0 + b.y * 11.0)));
}

/* Nearest cell: x = distance to its wall, y = its random value. */
vec2 cells(vec3 p) {
  vec3 base = floor(p);
  float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 c = base + vec3(x, y, z);
    vec3 o = vec3(hash(c), hash(c + 31.7), hash(c + 74.3));
    float d = length(c + o - p);
    if (d < f1) { f2 = f1; f1 = d; id = hash(c + 11.9); }
    else if (d < f2) f2 = d;
  }
  return vec2(f2 - f1, id);
}

float line(float d, float w) {
  float aa = fwidth(d) + 1e-5;
  return 1.0 - smoothstep(w - aa, w + aa, d);
}

void main() {
  vec3 p = normalize(vDir);
  vec3 q = warp(p);

  int own = 0, rival = 0;
  float best = -2.0, second = -2.0;
  for (int i = 0; i < ${S}; i++) {
    float s = dot(q, uSites[i].xyz) + uSites[i].w;
    if (s > best) { best = s; own = i; }
  }
  /* All ocean anchors count as one body of water. */
  int id = own < ${N} ? own : -1;
  for (int i = 0; i < ${S}; i++) {
    if ((i < ${N} ? i : -1) == id) continue;
    float s = dot(q, uSites[i].xyz) + uSites[i].w;
    if (s > second) { second = s; rival = i; }
  }
  bool water = id < 0;
  bool coast = water || rival >= ${N};
  vec3 site = uSites[own].xyz;
  float border = (best - second) / length(site - uSites[rival].xyz);

  vec3 dark = water ? vec3(0.125, 0.150, 0.390) : uDark[id].rgb;
  vec3 light = water ? vec3(0.350, 0.440, 0.760) : uLight[id];
  int terrain = water ? 10 : int(uDark[id].w + 0.5);

  /* Flat coordinates local to this region, for anything built on a grid. */
  vec3 east = normalize(cross(vec3(0.21, 0.95, 0.23), site));
  vec3 north = cross(site, east);
  vec2 uv = vec2(dot(p, east), dot(p, north));

  float n = fbm(p * 6.0 + float(id) * 3.7);
  float tone = n;      /* 0 = dark colour, 1 = light colour */
  float ink = 0.0;     /* drawn linework */
  float glow = 0.0;    /* light the terrain gives off */
  float height = n;

  if (terrain == 10) {           /* open ocean: brushed swell, coast lines */
    vec3 w = p * vec3(9.0, 34.0, 9.0);
    float swell = noise(w + vec3(uTime * 0.05, 0.0, 0.0));
    tone = 0.22 + 0.42 * smoothstep(0.50, 0.56, swell) * smoothstep(0.35, 0.6, n);
    float shore = border + (n - 0.5) * 0.010;
    tone = max(tone, 0.95 * smoothstep(0.030, 0.026, shore));
    ink = max(line(abs(shore - 0.038), 0.0016), 0.7 * line(abs(shore - 0.054), 0.0012));
    height = 0.5;
  } else if (terrain == 0) {     /* ice: plates and long cracks */
    vec2 c = cells(p * 9.0 + n * 0.8);
    tone = 0.55 + 0.45 * c.y;
    ink = line(c.x, 0.025) * step(0.35, n);
    height = c.y;
  } else if (terrain == 1) {     /* dunes: combed ridges */
    float w = uv.y * 62.0 + fbm(p * 7.0) * 9.0;
    float s = fract(w);
    tone = smoothstep(0.0, 0.85, s);
    ink = line(min(s, 1.0 - s), 0.05) * smoothstep(0.35, 0.6, noise(p * 14.0));
    height = s;
  } else if (terrain == 2) {     /* jungle: clumped canopy */
    vec2 c = cells(p * 19.0);
    tone = 0.25 + 0.75 * c.y * smoothstep(0.0, 0.35, c.x);
    ink = line(c.x, 0.07) * step(0.3, c.y);
    height = c.x;
  } else if (terrain == 3) {     /* sea: broken wave crests */
    float w = uv.y * 46.0 + sin(uv.x * 34.0 + n * 9.0) * 0.7 + uTime * 0.12;
    float s = fract(w);
    float gate = smoothstep(0.48, 0.56, noise(vec3(uv.x * 14.0, floor(w), 3.0)));
    tone = 0.15 + 0.5 * n + 0.75 * line(abs(s - 0.5), 0.09) * gate;
    ink = line(abs(s - 0.66), 0.05) * gate;
  } else if (terrain == 4) {     /* machine: riveted plates and wheels */
    vec2 g = uv * 13.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = hash(vec3(cell, 5.0));
    float rad = length(f);
    float teeth = 0.34 + 0.05 * step(0.0, sin(atan(f.y, f.x) * 10.0 + uTime * (r - 0.5)));
    float wheel = step(0.45, r);
    tone = 0.3 + 0.6 * r;
    tone = mix(tone, 0.95 - 0.35 * step(rad, 0.13), wheel * step(rad, teeth));
    ink = max(line(0.5 - max(abs(f.x), abs(f.y)), 0.035),
              wheel * max(line(abs(rad - teeth), 0.025), line(abs(rad - 0.13), 0.025)));
    height = r;
  } else if (terrain == 5) {     /* volcanic: crust over fire */
    vec2 c = cells(p * 11.0 + n);
    tone = 0.1 + 0.4 * c.y;
    ink = line(c.x, 0.17) * 0.9;
    glow = line(c.x, 0.075) * (0.75 + 0.25 * sin(uTime * 1.4 + c.y * 20.0));
    height = c.x;
  } else if (terrain == 6) {     /* crystal: hard facets */
    vec2 c = cells(p * 12.0);
    tone = step(0.3, c.y) * 0.45 + step(0.65, c.y) * 0.55;
    ink = line(c.x, 0.035);
    height = c.y;
  } else if (terrain == 7) {     /* city: blocks and lit windows */
    vec2 g = uv * 19.0;
    vec2 cell = floor(g);
    vec2 f = fract(g);
    float r = hash(vec3(cell, 9.0));
    tone = 0.12 + 0.55 * r;
    ink = line(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), 0.075);
    vec2 wf = fract(f * 4.0);
    float win = step(0.28, wf.x) * step(wf.x, 0.75) * step(0.28, wf.y) * step(wf.y, 0.75);
    glow = win * step(0.62, hash(vec3(cell * 4.0 + floor(f * 4.0), 2.0))) * (1.0 - ink);
    height = r;
  } else if (terrain == 8) {     /* plains: fields with brushed grass */
    vec2 c = cells(p * 6.5 + n * 0.5);
    float a = c.y * 6.2831;
    float s = fract(dot(uv, vec2(cos(a), sin(a))) * 58.0);
    tone = 0.3 + 0.55 * c.y + 0.15 * n;
    ink = max(line(c.x, 0.02), line(abs(s - 0.5), 0.07) * step(0.52, noise(p * 22.0)));
  } else {                       /* void: a pit with rings and stars */
    float r = length(uv);
    float w = fract(r * 17.0 - uTime * 0.08 + n * 0.8);
    tone = 0.1 + 0.55 * smoothstep(0.55, 1.0, w) * smoothstep(0.02, 0.24, r);
    glow = step(0.985, hash(floor(p * 70.0))) * 0.9;
    height = -r;
  }

  /* Bend the surface normal by the painted height. */
  vec3 N = normalize(cross(dFdx(vView), dFdy(vView)));
  vec3 smoothN = normalize((viewMatrix * vec4(mix(p, vec3(0.0, 0.0, 1.0), uFlat), 0.0)).xyz);
  vec3 L = normalize(vec3(-0.55, 0.62, 0.62));
  vec3 V = normalize(-vView);
  float facing = max(dot(smoothN, V), 0.0);
  float bump = clamp((height - 0.5) * 0.16, -0.12, 0.12);
  float lit = dot(mix(smoothN, N, 0.35), L) + bump + (n - 0.5) * 0.22;

  vec3 col = mix(dark, light, clamp(tone, 0.0, 1.0));
  /* Dry-brush streaks so flat areas read as paint. */
  col *= 0.9 + 0.2 * noise(p * vec3(26.0, 90.0, 26.0));

  /* Three flat light steps, then printed and hatched shadow. */
  float hi = smoothstep(0.66, 0.70, lit);
  float mid = smoothstep(0.22, 0.26, lit);
  float low = smoothstep(-0.16, -0.12, lit);
  vec3 shadow = col * vec3(0.40, 0.42, 0.66);
  col = mix(shadow, col, mid);
  col = mix(col, min(col * 1.18 + 0.05, 1.0), hi);

  vec2 px = gl_FragCoord.xy / uPixel;
  float fade = smoothstep(0.55, 0.24, lit);
  col = mix(col, col * vec3(0.52, 0.5, 0.74), dots(px, 5.0, fade * 0.55) * mid);

  float hatchA = abs(fract((px.x + px.y) / 7.0 + n * 1.2) - 0.5);
  float hatchB = abs(fract((px.x - px.y) / 8.0 + n * 1.2) - 0.5);
  float hatch = line(hatchA, 0.13 * smoothstep(0.24, -0.25, lit)) * (1.0 - mid);
  hatch = max(hatch, line(hatchB, 0.17) * (1.0 - low));
  col = mix(col, INK, hatch * 0.85);

  col = mix(col, INK, clamp(ink, 0.0, 1.0) * 0.78);

  vec3 hot = terrain == 5 ? vec3(1.0, 0.62, 0.16)
           : terrain == 7 ? vec3(1.0, 0.86, 0.45)
           : vec3(0.85, 0.93, 1.0);
  col = mix(col, hot, glow);

  /* Latitude and longitude, every 15 degrees. */
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(-p.z, p.x);
  float across = length(p.xz);
  const float STEP = 0.2617994;
  float parallel = abs(fract(lat / STEP + 0.5) - 0.5) * STEP;
  float meridian = abs(fract(lon / STEP + 0.5) - 0.5) * STEP * across;
  float grid = max(line(parallel, 0.0011), line(meridian, 0.0011) * smoothstep(0.24, 0.27, across));
  col = mix(col, vec3(0.93, 0.97, 1.0), grid * (water ? 0.42 : 0.22));

  /* A compass rose painted on the widest water. */
  if (dot(p, uCompass) > 0.97) {
    vec3 ce = normalize(cross(vec3(0.0, 1.0, 0.0), uCompass));
    vec2 c = vec2(dot(p, ce), dot(p, cross(uCompass, ce))) / 0.105;
    vec2 dg = mat2(0.7071, 0.7071, -0.7071, 0.7071) * c / 0.66;
    float cardinal = min(abs(c.x) * 4.5 + abs(c.y), abs(c.y) * 4.5 + abs(c.x));
    float between = min(abs(dg.x) * 4.5 + abs(dg.y), abs(dg.y) * 4.5 + abs(dg.x));
    float ring = abs(length(c) - 0.52);
    col = mix(col, INK, line(ring, 0.055));
    col = mix(col, vec3(1.0, 0.84, 0.25), line(ring, 0.022));
    col = mix(col, INK, line(between, 1.14));
    col = mix(col, dg.x * dg.y * (abs(dg.x) - abs(dg.y)) > 0.0 ? vec3(0.95) : vec3(0.45, 0.5, 0.75), line(between, 0.9));
    col = mix(col, INK, line(cardinal, 1.14));
    col = mix(col, c.x * c.y * (abs(c.x) - abs(c.y)) > 0.0 ? vec3(1.0, 0.84, 0.25) : vec3(0.86, 0.36, 0.34), line(cardinal, 0.94));
  }

  /* Everything but the chosen region falls back. */
  bool chosen = !water && id == uSelected;
  bool hovered = !water && id == uHover;
  if (!chosen && !hovered) {
    float g = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, mix(vec3(g), vec3(0.12, 0.25, 0.38), 0.55) * 0.8, uFocus * 0.62);
  }
  if (hovered) col = min(col * 1.16 + 0.06, 1.0);

  /* The seams: a brush line with light escaping through the middle. */
  float wob = 0.7 + 0.7 * noise(p * 17.0);
  float seam = line(border, (coast ? 0.0058 : 0.0105) * wob);
  float leak = coast ? 0.0 : line(border, 0.0036 * wob) * (0.8 + 0.2 * sin(uTime * 0.9 + n * 12.0));
  col = mix(col, INK, seam);
  col = mix(col, vec3(1.0, 0.45, 0.42), leak);

  if (chosen || hovered) {
    float edge = line(border, chosen ? 0.024 : 0.017);
    vec3 mark = chosen ? vec3(1.0, 0.84, 0.25) : vec3(1.0);
    col = mix(col, mark, edge * (1.0 - line(border, coast ? 0.005 : 0.0085)));
  }

  /* Heavy ink where the ball turns away, with a cold light on the far side. */
  float rim = 1.0 - facing;
  float back = smoothstep(0.15, 0.75, dot(smoothN, normalize(vec3(0.75, -0.45, -0.25))));
  col = mix(col, vec3(0.38, 0.72, 0.88), smoothstep(0.62, 0.68, rim) * back * 0.75 * (1.0 - uFlat));
  col = mix(col, INK, smoothstep(0.86, 0.90, rim + (n - 0.5) * 0.12) * (1.0 - uFlat));
  /* The flat map has one edge: the meridian where the globe was cut. */
  col = mix(col, INK, line((3.14159265 - abs(lon)) * across, 0.028 * wob) * uFlat);

  gl_FragColor = vec4(col, 1.0);
}
`;

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const skyFragment = /* glsl */ `
precision highp float;
uniform float uPixel;
varying vec3 vDir;
${NOISE}
void main() {
  vec3 p = normalize(vDir);
  float bend = fbm(p * 2.2);
  float cloud = fbm(p * vec3(2.6, 5.0, 2.6) + bend * 2.4);
  vec3 deep = vec3(0.055, 0.145, 0.235);
  vec3 teal = vec3(0.085, 0.300, 0.390);
  vec3 rose = vec3(0.560, 0.205, 0.330);
  vec3 gold = vec3(0.900, 0.520, 0.330);
  vec3 col = mix(deep, teal, smoothstep(0.40, 0.46, cloud));
  col = mix(col, rose, smoothstep(0.55, 0.58, cloud));
  col = mix(col, gold, smoothstep(0.67, 0.69, cloud));
  col *= 0.88 + 0.24 * noise(p * vec3(30.0, 110.0, 30.0));
  vec2 px = gl_FragCoord.xy / uPixel;
  col = mix(col, deep * 0.8, dots(px, 6.0, smoothstep(0.60, 0.44, cloud) * 0.45) * 0.55);

  /* White paint flicked off a brush. */
  vec3 g = p * 46.0;
  vec3 c = floor(g);
  float r = hash(c);
  vec3 o = 0.3 + 0.4 * vec3(hash(c + 5.1), hash(c + 9.7), hash(c + 3.3));
  float star = step(0.90, r) * (1.0 - smoothstep(0.0, 0.05, length(fract(g) - o) - 0.13 * fract(r * 57.0)));
  col = mix(col, vec3(0.95, 0.97, 0.95), star);
  gl_FragColor = vec4(col, 1.0);
}
`;
