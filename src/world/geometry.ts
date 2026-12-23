import { DOMAINS } from "./domains";

export type Vec3 = [number, number, number];

const SEED = 4107;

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

/** One anchor per region: a pole-to-pole spiral, knocked out of line. */
export const SITES: Vec3[] = (() => {
  const rand = mulberry32(SEED);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const n = DOMAINS.length;
  return DOMAINS.map((_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const j = () => (rand() - 0.5) * 0.3;
    return normalize([
      Math.cos(golden * i) * r + j(),
      y + j(),
      Math.sin(golden * i) * r + j(),
    ]);
  });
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
  return normalize([
    a[0] + 0.016 * tri(a[1] * 7.3 + a[2] * 5.1),
    a[1] + 0.016 * tri(a[2] * 6.7 + a[0] * 5.9),
    a[2] + 0.016 * tri(a[0] * 7.9 + a[1] * 4.7),
  ]);
}

/** The region under a point on the unit sphere, its closest rival, and the gap. */
export function locate(point: Vec3) {
  const q = warp(normalize(point));
  let index = 0;
  let rival = 0;
  let best = -2;
  let second = -2;
  for (let i = 0; i < SITES.length; i++) {
    const s = dot(q, SITES[i]);
    if (s > best) {
      second = best;
      rival = index;
      best = s;
      index = i;
    } else if (s > second) {
      second = s;
      rival = i;
    }
  }
  return { index, rival, gap: best - second };
}

/** Evenly spaced sample points used to measure the finished map. */
function* spherePoints(n: number): Generator<Vec3> {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    yield [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  }
}

const survey = (() => {
  const total = 24000;
  const n = DOMAINS.length;
  const counts = new Array<number>(n).fill(0);
  const sums: Vec3[] = Array.from({ length: n }, () => [0, 0, 0]);
  const touching = Array.from({ length: n }, () => new Map<number, number>());
  for (const p of spherePoints(total)) {
    const { index, rival, gap } = locate(p);
    counts[index]++;
    for (let k = 0; k < 3; k++) sums[index][k] += p[k];
    if (gap < 0.008) {
      touching[index].set(rival, (touching[index].get(rival) ?? 0) + 1);
      touching[rival].set(index, (touching[rival].get(index) ?? 0) + 1);
    }
  }
  return {
    share: counts.map((c) => c / total),
    centers: sums.map(normalize),
    neighbors: touching.map((m) =>
      [...m]
        .filter(([, hits]) => hits >= 3)
        .sort((a, b) => b[1] - a[1])
        .map(([i]) => i),
    ),
  };
})();

/** Fraction of the whole surface that each region covers. */
export const SHARE = survey.share;
/** Visual middle of each region: where the camera flies to. */
export const CENTERS = survey.centers;
/** Regions sharing a border, longest border first. */
export const NEIGHBORS = survey.neighbors;
