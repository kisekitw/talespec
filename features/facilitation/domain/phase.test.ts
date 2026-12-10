import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES, isFacilitationPhase, nextPhase } from "./phase";

describe("facilitation phases", () => {
  it("run in workshop order, ending with the story map", () => {
    expect(FACILITATION_PHASES.map((phase) => phase.id)).toEqual([
      "scope",
      "happy",
      "backbone",
      "alternatives",
      "requirements",
      "map",
    ]);
  });

  it("gives every phase a tip short enough for one line in the facilitation column", () => {
    for (const phase of FACILITATION_PHASES) {
      expect(phase.tip.length).toBeGreaterThan(0);
      expect(phase.tip).not.toContain("\n");
      // About 24 CJK characters fit beside the picture at 1280 px.
      expect(phase.tip.length, phase.id).toBeLessThanOrEqual(22);
    }
  });

  it("recognises phase ids only", () => {
    expect(isFacilitationPhase("map")).toBe(true);
    expect(isFacilitationPhase("later")).toBe(false);
    expect(isFacilitationPhase(undefined)).toBe(false);
  });

  it("moves only forward, one phase at a time, and stops after the map", () => {
    expect(nextPhase("scope")).toBe("happy");
    expect(nextPhase("requirements")).toBe("map");
    expect(nextPhase("map")).toBeNull();
  });
});
