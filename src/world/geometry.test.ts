import { describe, expect, it } from "vitest";
import { DOMAINS } from "./domains";
import {
  CENTERS,
  COMPASS,
  NEIGHBORS,
  OCEAN,
  SHARE,
  fromMap,
  latitude,
  locate,
  longitude,
  nearest,
  toMap,
} from "./geometry";

describe("the map", () => {
  it("has 41 uniquely named regions", () => {
    expect(DOMAINS).toHaveLength(41);
    expect(new Set(DOMAINS.map((d) => d.id)).size).toBe(41);
  });

  it("mixes large and small regions, all big enough to click", () => {
    expect(Math.min(...SHARE)).toBeGreaterThan(0.003);
    expect(Math.max(...SHARE) / Math.min(...SHARE)).toBeGreaterThan(3);
  });

  it("leaves room for an ocean", () => {
    const land = SHARE.reduce((a, b) => a + b);
    expect(land).toBeGreaterThan(0.35);
    expect(land).toBeLessThan(0.7);
    expect(locate(COMPASS).index).toBe(OCEAN);
  });

  it("flies the camera to a point inside the chosen region", () => {
    CENTERS.forEach((c, i) => expect(locate(c).index).toBe(i));
  });

  it("agrees on borders from both sides", () => {
    NEIGHBORS.forEach((list, i) => {
      expect(list).not.toContain(i);
      list.forEach((n) => expect(NEIGHBORS[n]).toContain(i));
    });
  });

  it("offers somewhere to go next from an island", () => {
    DOMAINS.forEach((_, i) => {
      expect(nearest(i)).toHaveLength(3);
      expect(nearest(i)).not.toContain(i);
    });
  });

  it("finds the same region on the flat map as on the globe", () => {
    CENTERS.forEach((c, i) => {
      const [x, y] = toMap(longitude(c), latitude(c));
      const back = fromMap(x, y);
      expect(back).not.toBeNull();
      expect(locate(back!).index).toBe(i);
    });
    expect(fromMap(5, 0)).toBeNull();
  });
});
