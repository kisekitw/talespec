import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES, isFacilitationPhase } from "./phase";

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

  it("recognises phase ids only", () => {
    expect(isFacilitationPhase("map")).toBe(true);
    expect(isFacilitationPhase("later")).toBe(false);
    expect(isFacilitationPhase(undefined)).toBe(false);
  });
});
