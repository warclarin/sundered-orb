import { DOMAINS } from "./domains";

export type Vec3 = [number, number, number];

const SEED = 16;

/** Small deterministic random generator, so the map is identical on every load. */
function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalize([x, y, z]: Vec3): Vec3 {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** How many regions there are. Anchors after these belong to the ocean. */
export const LAND = DOMAINS.length;
const ANCHORS = 96;

/** Direction for a longitude and latitude in radians. Longitude 0 is mid-map. */
export function direction(lon: number, lat: number): Vec3 {
  const c = Math.cos(lat);
  return [Math.cos(lon) * c, Math.sin(lat), -Math.sin(lon) * c];
}

/** Rough continents as [longitude, latitude, radius] in degrees. */
const CONTINENTS = [
  [0, 90, 20],
  [-92, 28, 44],
  [68, 22, 40],
  [-12, -34, 30],
  [122, -38, 22],
  [0, -90, 22],
];

/**
 * Anchor points with a size bonus as the fourth number. The first LAND of them
 * are regions, ordered north to south; the rest are open water.
 */
export const SITES: [number, number, number, number][] = (() => {
  const rand = mulberry32(SEED);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const continents = CONTINENTS.map(([lon, lat, r]) => ({
    at: direction((lon * Math.PI) / 180, (lat * Math.PI) / 180),
    r: (r * Math.PI) / 180,
  }));
  const points = Array.from({ length: ANCHORS }, (_, i) => {
    const y = 1 - ((i + 0.5) / ANCHORS) * 2;
    const r = Math.sqrt(1 - y * y);
    const j = () => (rand() - 0.5) * 0.12;
    const at = normalize([
      Math.cos(golden * i) * r + j(),
      y + j(),
      Math.sin(golden * i) * r + j(),
    ]);
    const inland = Math.max(
      ...continents.map((c) => c.r - Math.acos(Math.min(1, dot(at, c.at)))),
    );
    return { at, order: inland + rand() * 0.3, bonus: rand() ** 2 * 0.042 - 0.008 };
  });
  const ranked = [...points].sort((p, q) => q.order - p.order);
  const land = ranked.slice(0, LAND).sort((p, q) => q.at[1] - p.at[1]);
  const water = ranked.slice(LAND);
  return [
    ...land.map((p) => [...p.at, p.bonus] as [number, number, number, number]),
    ...water.map((p) => [...p.at, 0] as [number, number, number, number]),
  ];
})();

/** Triangle wave in -1..1. Gives the borders corners instead of curves. */
const tri = (x: number) => Math.abs(x - Math.floor(x) - 0.5) * 4 - 1;

/**
 * Bends space before the nearest-anchor test so borders come out jagged.
 * Must stay in step with `warp` in shaders.ts, or clicks will miss the borders.
 */
export function warp([x, y, z]: Vec3): Vec3 {
  const a: Vec3 = [
    x + 0.055 * tri(y * 1.9 + z * 1.3 + 0.17),
    y + 0.055 * tri(z * 1.7 + x * 1.5 + 0.43),
    z + 0.055 * tri(x * 2.1 + y * 1.1 + 0.71),
  ];
  const b: Vec3 = [
    a[0] + 0.016 * tri(a[1] * 7.3 + a[2] * 5.1),
    a[1] + 0.016 * tri(a[2] * 6.7 + a[0] * 5.9),
    a[2] + 0.016 * tri(a[0] * 7.9 + a[1] * 4.7),
  ];
  return normalize([
    b[0] + 0.006 * tri(b[1] * 19.0 + b[2] * 13.0),
    b[1] + 0.006 * tri(b[2] * 17.0 + b[0] * 15.0),
    b[2] + 0.006 * tri(b[0] * 21.0 + b[1] * 11.0),
  ]);
}

export const OCEAN = -1;
const owner = (site: number) => (site < LAND ? site : OCEAN);

/**
 * What lies under a point on the unit sphere: a region or OCEAN, whatever is
 * across the nearest border, and how far ahead the winner is.
 */
export function locate(point: Vec3) {
  const q = warp(normalize(point));
  const scores = SITES.map((s) => q[0] * s[0] + q[1] * s[1] + q[2] * s[2] + s[3]);
  let top = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[top]) top = i;
  const index = owner(top);
  let next = -1;
  for (let i = 0; i < scores.length; i++) {
    if (owner(i) !== index && (next < 0 || scores[i] > scores[next])) next = i;
  }
  return { index, rival: owner(next), gap: scores[top] - scores[next] };
}

/** Size of the flat map: half its height. It is twice as wide as it is tall. */
export const MAP_RADIUS = 0.88;

/** Mollweide projection: an oval map on which areas stay in proportion. */
export function toMap(lon: number, lat: number): [number, number] {
  let t = lat;
  if (Math.abs(lat) > Math.PI / 2 - 1e-4) t = (Math.sign(lat) * Math.PI) / 2;
  else {
    for (let i = 0; i < 12; i++) {
      t -= (2 * t + Math.sin(2 * t) - Math.PI * Math.sin(lat)) / (2 + 2 * Math.cos(2 * t));
    }
  }
  return [(2 * MAP_RADIUS * lon * Math.cos(t)) / Math.PI, MAP_RADIUS * Math.sin(t)];
}

/** The reverse of toMap, or null outside the oval. */
export function fromMap(x: number, y: number): Vec3 | null {
  const v = y / MAP_RADIUS;
  if (Math.abs(v) >= 1) return null;
  const t = Math.asin(v);
  const lon = (Math.PI * x) / (2 * MAP_RADIUS * Math.cos(t));
  if (Math.abs(lon) > Math.PI) return null;
  return direction(lon, Math.asin((2 * t + Math.sin(2 * t)) / Math.PI));
}

export const longitude = (p: Vec3) => Math.atan2(-p[2], p[0]);
export const latitude = (p: Vec3) => Math.asin(Math.max(-1, Math.min(1, p[1])));

const survey = (() => {
  const total = 24000;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const counts = new Array<number>(LAND).fill(0);
  const sums: Vec3[] = Array.from({ length: LAND }, () => [0, 0, 0]);
  const touching = Array.from({ length: LAND }, () => new Map<number, number>());
  let openWater: Vec3 = [1, 0, 0];
  let widest = 0;
  for (let i = 0; i < total; i++) {
    const y = 1 - ((i + 0.5) / total) * 2;
    const r = Math.sqrt(1 - y * y);
    const p: Vec3 = [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
    const { index, rival, gap } = locate(p);
    if (index === OCEAN) {
      if (gap > widest && Math.abs(y) < 0.6 && Math.abs(longitude(p)) < 2.6) {
        widest = gap;
        openWater = p;
      }
      continue;
    }
    counts[index]++;
    for (let k = 0; k < 3; k++) sums[index][k] += p[k];
    if (rival !== OCEAN && gap < 0.006) {
      touching[index].set(rival, (touching[index].get(rival) ?? 0) + 1);
      touching[rival].set(index, (touching[rival].get(index) ?? 0) + 1);
    }
  }
  return {
    openWater,
    share: counts.map((c) => c / total),
    centers: sums.map(normalize),
    neighbors: touching.map((m) =>
      [...m]
        .filter(([, hits]) => hits >= 3)
        .sort((p, q) => q[1] - p[1])
        .map(([i]) => i),
    ),
  };
})();

/** Fraction of the whole surface that each region covers. */
export const SHARE = survey.share;
/** Visual middle of each region: where the camera flies to. */
export const CENTERS = survey.centers;
/** Regions sharing a land border, longest border first. Islands have none. */
export const NEIGHBORS = survey.neighbors;
/** The emptiest stretch of ocean, where the compass is drawn. */
export const COMPASS = survey.openWater;

/** The closest regions, for islands with nobody next door. */
export function nearest(index: number, count = 3) {
  return CENTERS.map((c, i) => ({ i, near: dot(c, CENTERS[index]) }))
    .filter(({ i }) => i !== index)
    .sort((p, q) => q.near - p.near)
    .slice(0, count)
    .map(({ i }) => i);
}
