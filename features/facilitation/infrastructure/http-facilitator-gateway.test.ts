import { describe, expect, it, vi } from "vitest";
import { createHttpFacilitatorGateway } from "./http-facilitator-gateway";

const json = (status: number, payload: unknown) => new Response(JSON.stringify(payload), { status });
const input = { workshopTitle: "w", storyTitle: "s", sentences: [], phase: "happy" as const, messages: [] };

describe("HTTP facilitator gateway", () => {
  it("is live only when the server says so", async () => {
    expect(await createHttpFacilitatorGateway(async () => json(200, { mode: "live" })).liveAvailable()).toBe(true);
    expect(await createHttpFacilitatorGateway(async () => json(200, { mode: "demo" })).liveAvailable()).toBe(false);
    expect(await createHttpFacilitatorGateway(async () => Promise.reject(new Error("offline"))).liveAvailable()).toBe(false);
  });

  it("posts the turn and returns the reply", async () => {
    const proposal = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。", extra: "不是欄位" };
    const fetcher = vi.fn(async () => json(200, { mode: "live", say: "好", proposals: [proposal, { actorName: "只有名字" }] }));
    const turn = await createHttpFacilitatorGateway(fetcher).facilitate(input);
    expect(turn).toEqual({
      say: "好",
      proposals: [{ actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" }],
    });
    expect(fetcher).toHaveBeenCalledWith("/api/facilitate", expect.objectContaining({ method: "POST", body: JSON.stringify(input) }));
  });

  it("falls back to the demo host on any server or network failure", async () => {
    expect(await createHttpFacilitatorGateway(async () => json(409, { mode: "demo" })).facilitate(input)).toBeNull();
    expect(await createHttpFacilitatorGateway(async () => json(500, { mode: "demo" })).facilitate(input)).toBeNull();
    expect(await createHttpFacilitatorGateway(async () => Promise.reject(new Error("offline"))).facilitate(input)).toBeNull();
  });

  it("passes on a phase the facilitator offers, and ignores anything that is not a phase", async () => {
    const offer = await createHttpFacilitatorGateway(async () => json(200, { say: "好", proposals: [], advance: "backbone" })).facilitate(input);
    expect(offer).toEqual({ say: "好", proposals: [], advance: "backbone" });
    const junk = await createHttpFacilitatorGateway(async () => json(200, { say: "好", proposals: [], advance: "done" })).facilitate(input);
    expect(junk).toEqual({ say: "好", proposals: [] });
  });
});
