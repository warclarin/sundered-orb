import { describe, expect, it } from "vitest";
import { DOMAINS } from "./domains";
import { CENTERS, NEIGHBORS, SHARE, locate } from "./geometry";

describe("the map", () => {
  it("has 41 uniquely named regions", () => {
    expect(DOMAINS).toHaveLength(41);
    expect(new Set(DOMAINS.map((d) => d.id)).size).toBe(41);
  });

  it("gives every region enough land to click", () => {
    expect(Math.min(...SHARE)).toBeGreaterThan(0.008);
    expect(SHARE.reduce((a, b) => a + b)).toBeCloseTo(1);
  });

  it("flies the camera to a point inside the chosen region", () => {
    CENTERS.forEach((c, i) => expect(locate(c).index).toBe(i));
  });

  it("agrees on borders from both sides", () => {
    NEIGHBORS.forEach((list, i) => {
      expect(list.length).toBeGreaterThan(1);
      expect(list).not.toContain(i);
      list.forEach((n) => expect(NEIGHBORS[n]).toContain(i));
    });
  });
});
