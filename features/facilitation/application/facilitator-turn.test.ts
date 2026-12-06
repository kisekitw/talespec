import { describe, expect, it, vi } from "vitest";
import { NoSkillForPhaseError, parseSkill, SkillFormatError } from "@/features/facilitation/domain/skill";
import { runFacilitatorTurn, type FacilitatorModel, type FacilitatorTurnInput } from "./facilitator-turn";

const skill = (name: string, phases: string, body: string) =>
  parseSkill(`---\nname: ${name}\ndescription: d\nmetadata:\n  phases: ${phases}\n---\n${body}\n`, name);

const input: FacilitatorTurnInput = {
  workshopTitle: "電影院",
  storyTitle: "賣票",
  sentences: [],
  phase: "happy",
  messages: [{ role: "user", text: "我們在窗口賣票。" }],
};

function recordingModel() {
  const reply = vi.fn<FacilitatorModel["reply"]>(async () => ({ say: "好", proposals: [] }));
  return { reply };
}

describe("runFacilitatorTurn", () => {
  it("gives the model the skills that cover the phase as its instructions", async () => {
    const model = recordingModel();
    const skills = { load: async () => [skill("base", "all", "基本帶法"), skill("map", "map", "地圖五題")] };
    expect(await runFacilitatorTurn({ skills, model }, input)).toEqual({ say: "好", proposals: [] });
    const [instructions, passed] = model.reply.mock.calls[0];
    expect(instructions).toContain("基本帶法");
    expect(instructions).not.toContain("地圖五題");
    expect(passed).toBe(input);
  });

  it("follows edited skill text with no code change", async () => {
    const model = recordingModel();
    await runFacilitatorTurn({ skills: { load: async () => [skill("base", "all", "改過的帶法")] }, model }, input);
    expect(model.reply.mock.calls[0][0]).toContain("改過的帶法");
  });

  it("refuses a phase no skill covers, without calling the model", async () => {
    const model = recordingModel();
    const skills = { load: async () => [skill("map", "map", "地圖五題")] };
    await expect(runFacilitatorTurn({ skills, model }, input)).rejects.toThrow(NoSkillForPhaseError);
    expect(model.reply).not.toHaveBeenCalled();
  });

  it("passes a broken skill source through, without calling the model", async () => {
    const model = recordingModel();
    const skills = { load: async () => Promise.reject(new SkillFormatError("x/SKILL.md", "內文是空的")) };
    await expect(runFacilitatorTurn({ skills, model }, input)).rejects.toThrow(SkillFormatError);
    expect(model.reply).not.toHaveBeenCalled();
  });
});
