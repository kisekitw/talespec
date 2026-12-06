import { facilitateWithModel } from "@/lib/ai/facilitator";
import { describeAi } from "@/lib/ai/provider";
import type { FacilitationPhase } from "@/lib/facilitation/guide";
import { isFacilitationPhase, NoSkillForPhaseError, SkillFormatError } from "@/lib/facilitation/skills";
import { z } from "zod";

const bodySchema = z.object({
  workshopTitle: z.string(),
  storyTitle: z.string(),
  sentences: z.array(z.string()),
  phase: z.custom<FacilitationPhase>(isFacilitationPhase, "不認識的階段").default("scope"),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() })).max(40),
});

export async function POST(request: Request) {
  const status = describeAi();
  if (status.mode !== "live") {
    return Response.json({ mode: "demo", note: status.note }, { status: 409 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "聽不懂這次的請求。" }, { status: 400 });
  }
  try {
    const result = await facilitateWithModel(parsed.data);
    return Response.json({ mode: "live", ...result });
  } catch (error) {
    if (error instanceof SkillFormatError || error instanceof NoSkillForPhaseError) {
      // A broken skill file is a deploy problem, not a model hiccup: say so and keep the demo host available.
      console.error("[facilitate] skills unavailable:", error.message);
      return Response.json({ mode: "demo", note: "主持人的帶法檔案有問題，請改用示範主持人。" }, { status: 500 });
    }
    return Response.json({ mode: "demo", note: "模型這次沒有回應，請改用示範主持人。" }, { status: 502 });
  }
}
