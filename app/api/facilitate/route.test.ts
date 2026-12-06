import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SkillFormatError } from "@/features/facilitation/domain/skill";
import { repoSkillSource } from "@/features/facilitation/infrastructure/skill-catalog";

/**
 * Integration test of the composition root: the real repo skills and the real
 * model adapter, with only the language model itself mocked.
 */
const prompts: string[] = [];
let failModel = false;
let modelAvailable = true;
const model = new MockLanguageModelV4({
  doGenerate: async (options) => {
    if (failModel) throw new Error("timeout");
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
vi.mock("@/shared/infrastructure/ai-provider", () => ({
  describeAi: () => ({ mode: "live", provider: "test", note: "" }),
  resolveModel: () => (modelAvailable ? model : null),
}));

const { POST } = await import("./route");

const body = { workshopTitle: "w", storyTitle: "s", sentences: [], phase: "happy", messages: [{ role: "user", text: "hi" }] };
const call = (payload: unknown) =>
  POST(new Request("http://localhost/api/facilitate", { method: "POST", body: JSON.stringify(payload) }));

afterEach(() => {
  prompts.length = 0;
  failModel = false;
  modelAvailable = true;
  vi.restoreAllMocks();
});

describe("POST /api/facilitate", () => {
  it("runs the turn with the repo skills for that phase", async () => {
    const response = await call(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ mode: "live", say: "好，接下來發生什麼？", proposals: [] });
    expect(prompts[0]).toContain("talespec-facilitator");
    expect(prompts[0]).toContain("請告訴我你們的故事");
    expect(prompts[0]).not.toContain('<skill name=\\"talespec-story-map-workshop\\">');
  });

  it("adds the story-map skill in the map phase", async () => {
    await call({ ...body, phase: "map" });
    expect(prompts[0]).toContain('<skill name=\\"talespec-story-map-workshop\\">');
  });

  it("defaults a missing phase to scope", async () => {
    await call({ ...body, phase: undefined });
    expect(prompts[0]).toContain("目前階段：scope");
  });

  it("rejects an unknown phase", async () => {
    expect((await call({ ...body, phase: "later" })).status).toBe(400);
    expect(prompts).toHaveLength(0);
  });

  it("reports a broken skill as a server problem and keeps the demo host", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(repoSkillSource, "load").mockRejectedValue(new SkillFormatError("x/SKILL.md", "內文是空的"));
    const response = await call(body);
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ mode: "demo" });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("skills"), expect.stringContaining("x/SKILL.md"));
  });

  it("reports a model failure separately", async () => {
    failModel = true;
    expect((await call(body)).status).toBe(502);
  });

  it("reports a missing model as a model problem", async () => {
    modelAvailable = false;
    expect((await call(body)).status).toBe(502);
  });
});
