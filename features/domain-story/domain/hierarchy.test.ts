import { describe, expect, it } from "vitest";
import {
  breadcrumb,
  consistencyHints,
  coverageOf,
  hierarchicalTraceId,
  parentLink,
  siblingStories,
} from "@/features/domain-story/domain/hierarchy";
import { workshops } from "@/features/workshop/domain/catalog";

describe("story hierarchy", () => {
  const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;

  it("treats the sold-out ticket story as a sibling of the happy path under buying a ticket", () => {
    const parent = parentLink(cinema, "M3");
    expect(parent?.parentSentenceIds).toEqual(["M1-1"]);
    expect(siblingStories(cinema, "M3").map((story) => story.id)).toEqual(["M2"]);
    expect(hierarchicalTraceId(cinema, "M2", "M2-4")).toBe("M1-1/M2-4");
  });

  it("builds a plain breadcrumb and counts what sits under a coarse sentence", () => {
    expect(breadcrumb(cinema, "M2").map((crumb) => crumb.label).join(" / ")).toContain("去看電影");
    expect(breadcrumb(cinema, "M2").map((crumb) => crumb.label).at(0)).toBe("去看電影");
    expect(breadcrumb(cinema, "M2").map((crumb) => crumb.label).at(-1)).toBe("售票，順利的一條路");
    const buying = coverageOf(cinema, "M1-1");
    expect(buying.finerStories).toBe(2);
    expect(buying.requirements).toBeGreaterThan(0);
    const snacks = coverageOf(cinema, "M1-2");
    expect(snacks.finerStories).toBe(0);
    expect(snacks.gaps.some((gap) => gap.includes("還沒有更細的故事"))).toBe(true);
  });

  it("asks for a declared split when a finer actor is unexplained", () => {
    const link = cinema.refinements.find((item) => item.childStoryId === "M2")!;
    expect(consistencyHints(cinema, link)).toEqual([]);
    const broken = {
      ...link,
      actorSplits: link.actorSplits.filter((split) => split.parentActorId !== "m1-cashier"),
    };
    expect(consistencyHints(cinema, broken).some((hint) => hint.includes("收銀員"))).toBe(true);
  });

  it("notices when a variant never produces the parent work object", () => {
    const link = cinema.refinements.find((item) => item.childStoryId === "M3")!;
    expect(consistencyHints(cinema, link).some((hint) => hint.includes("票"))).toBe(true);
  });
});
