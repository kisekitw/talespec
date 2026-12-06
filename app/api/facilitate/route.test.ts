import { beforeEach, describe, expect, it, vi } from "vitest";
import { SkillFormatError } from "@/lib/facilitation/skills";

const facilitate = vi.fn();
vi.mock("@/lib/ai/provider", () => ({ describeAi: () => ({ mode: "live", provider: "test", note: "" }) }));
vi.mock("@/lib/ai/facilitator", () => ({ facilitateWithModel: (input: unknown) => facilitate(input) }));

const { POST } = await import("./route");

const body = { workshopTitle: "w", storyTitle: "s", sentences: [], phase: "happy", messages: [{ role: "user", text: "hi" }] };
const call = (payload: unknown) =>
  POST(new Request("http://localhost/api/facilitate", { method: "POST", body: JSON.stringify(payload) }));

beforeEach(() => {
  facilitate.mockReset();
});

describe("POST /api/facilitate", () => {
  it("passes a known phase through and returns the reply", async () => {
    facilitate.mockResolvedValue({ say: "好", proposals: [] });
    const response = await call(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ mode: "live", say: "好", proposals: [] });
    expect(facilitate).toHaveBeenCalledWith(expect.objectContaining({ phase: "happy" }));
  });

  it("defaults a missing phase to scope", async () => {
    facilitate.mockResolvedValue({ say: "好", proposals: [] });
    await call({ ...body, phase: undefined });
    expect(facilitate).toHaveBeenCalledWith(expect.objectContaining({ phase: "scope" }));
  });

  it("rejects an unknown phase", async () => {
    expect((await call({ ...body, phase: "later" })).status).toBe(400);
    expect(facilitate).not.toHaveBeenCalled();
  });

  it("reports a broken skill as a server problem and keeps the demo host", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    facilitate.mockImplementation(async () => {
      throw new SkillFormatError("x/SKILL.md", "內文是空的");
    });
    const response = await call(body);
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ mode: "demo" });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("skills"), expect.stringContaining("x/SKILL.md"));
    log.mockRestore();
  });

  it("reports a model failure separately", async () => {
    facilitate.mockImplementation(async () => {
      throw new Error("timeout");
    });
    expect((await call(body)).status).toBe(502);
  });
});
