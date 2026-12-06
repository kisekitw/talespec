import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseSkill, type Skill } from "@/lib/facilitation/skills";

const prompts: string[] = [];
const model = new MockLanguageModelV4({
  doGenerate: async (options) => {
    prompts.push(JSON.stringify(options.prompt));
    return {
      content: [{ type: "text", text: "好，接下來發生什麼？" }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    };
  },
});

let skills: Skill[] | null = null;
vi.mock("@/lib/ai/provider", () => ({ resolveModel: () => model }));
vi.mock("@/lib/ai/skill-catalog", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/ai/skill-catalog")>();
  return { ...real, loadSkills: () => (skills ? Promise.resolve(skills) : real.readSkills()) };
});

const { facilitateWithModel } = await import("./facilitator");

const input = (phase: "happy" | "map") => ({
  workshopTitle: "電影院",
  storyTitle: "賣票",
  sentences: [],
  phase,
  messages: [{ role: "user" as const, text: "我們在窗口賣票。" }],
});

beforeEach(() => {
  prompts.length = 0;
  skills = null;
});

describe("facilitateWithModel", () => {
  it("sends the repo skills that cover the phase as the model's instructions", async () => {
    await facilitateWithModel(input("happy"));
    expect(prompts[0]).toContain("talespec-facilitator");
    expect(prompts[0]).toContain("請告訴我你們的故事");
    expect(prompts[0]).not.toContain('<skill name=\\"talespec-story-map-workshop\\">');
    expect(prompts[0]).toContain("proposeSentence");
  });

  it("follows whatever the skill text says, with no code change", async () => {
    skills = [
      parseSkill("---\nname: custom\ndescription: d\nmetadata:\n  phases: all\n---\n每一句都先問：這是誰的工作？\n", "custom"),
    ];
    const reply = await facilitateWithModel(input("map"));
    expect(prompts[0]).toContain("每一句都先問：這是誰的工作？");
    expect(prompts[0]).not.toContain("請告訴我你們的故事");
    expect(reply.say).toBe("好，接下來發生什麼？");
  });
});
