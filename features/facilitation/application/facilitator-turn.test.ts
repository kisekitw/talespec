import { describe, expect, it, vi } from "vitest";
import { NoSkillForPhaseError, parseResource, parseSkill, SkillFormatError } from "@/features/facilitation/domain/skill";
import { runFacilitatorTurn, type FacilitatorModel, type FacilitatorTurn, type FacilitatorTurnInput } from "./facilitator-turn";

const skill = (name: string, phases: string, body: string, files: Record<string, string> = {}) =>
  parseSkill(
    `---\nname: ${name}\ndescription: d\nmetadata:\n  phases: ${phases}\n---\n${body}\n`,
    name,
    Object.entries(files).map(([path, content]) => parseResource(path, content, name)),
  );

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
    const [brief, passed] = model.reply.mock.calls[0];
    expect(brief.instructions).toContain("基本帶法");
    expect(brief.instructions).not.toContain("地圖五題");
    expect(passed).toBe(input);
  });

  it("follows edited skill text with no code change", async () => {
    const model = recordingModel();
    await runFacilitatorTurn({ skills: { load: async () => [skill("base", "all", "改過的帶法")] }, model }, input);
    expect(model.reply.mock.calls[0][0].instructions).toContain("改過的帶法");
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

  it("lets the model open files of the skills for this phase only", async () => {
    const model = recordingModel();
    const skills = {
      load: async () => [
        skill("base", "all", "看 [文法](references/grammar.md)", { "references/grammar.md": "# 文法\nG4" }),
        skill("map", "map", "看 [切片](references/slicing.md)", { "references/slicing.md": "# 切片\n骨架" }),
      ],
    };
    await runFacilitatorTurn({ skills, model }, input);
    const [brief] = model.reply.mock.calls[0];
    expect(brief.instructions).toContain("- references/grammar.md：文法");
    expect(brief.instructions).not.toContain("references/slicing.md");
    expect(brief.readSkillFile("base", "references/grammar.md")).toEqual({ found: true, content: "# 文法\nG4" });
    expect(brief.readSkillFile("map", "references/slicing.md").found).toBe(false);
  });

  it("never returns a proposal that breaks a sentence rule, whatever the model adapter did", async () => {
    const good = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };
    const bad = { actorName: "收銀員", verb: "如果有位子就賣", objectName: "電影票", natural: "如果有位子就賣。" };
    const model = { reply: vi.fn<FacilitatorModel["reply"]>(async () => ({ say: "好", proposals: [good, bad] })) };
    const turn = await runFacilitatorTurn({ skills: { load: async () => [skill("base", "all", "帶法")] }, model }, input);
    expect(turn.proposals).toEqual([good]);
  });

  it("passes on only an offer of the next phase", async () => {
    const offering = (advance: FacilitatorTurn["advance"]) => ({
      reply: vi.fn<FacilitatorModel["reply"]>(async () => ({ say: "好", proposals: [], advance })),
    });
    const skills = { load: async () => [skill("base", "all", "帶法")] };
    expect((await runFacilitatorTurn({ skills, model: offering("backbone") }, input)).advance).toBe("backbone");
    expect(await runFacilitatorTurn({ skills, model: offering("map") }, input)).toEqual({ say: "好", proposals: [] });
    expect(await runFacilitatorTurn({ skills, model: offering("scope") }, input)).toEqual({ say: "好", proposals: [] });
  });
});
