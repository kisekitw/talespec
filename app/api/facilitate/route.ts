import { runFacilitatorTurn } from "@/features/facilitation/application/facilitator-turn";
import { isFacilitationPhase, type FacilitationPhase } from "@/features/facilitation/domain/phase";
import { NoSkillForPhaseError, SkillFormatError } from "@/features/facilitation/domain/skill";
import { createModelFacilitator } from "@/features/facilitation/infrastructure/model-facilitator";
import { FACILITATOR_CONTEXT_LIMITS } from "@/features/requirement-sources/domain/model";
import { repoSkillSource } from "@/features/facilitation/infrastructure/skill-catalog";
import { describeAi, resolveModel } from "@/shared/infrastructure/ai-provider";
import { z } from "zod";

const bodySchema = z.object({
  workshopTitle: z.string(),
  storyTitle: z.string(),
  sentences: z.array(z.string()),
  phase: z.custom<FacilitationPhase>(isFacilitationPhase, "不認識的階段").default("scope"),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() })).max(40),
  sources: z
    .array(
      z.object({
        id: z.string().max(200),
        label: z.string().max(FACILITATOR_CONTEXT_LIMITS.maxLabelChars),
        text: z.string().max(FACILITATOR_CONTEXT_LIMITS.maxTextChars),
      }),
    )
    .max(FACILITATOR_CONTEXT_LIMITS.maxPassages)
    .optional(),
});

/** Composition root for a live facilitator turn: repo skills plus the configured model. */
export async function POST(request: Request) {
  const status = describeAi();
  if (status.mode !== "live") {
    return Response.json({ mode: "demo", note: status.note }, { status: 409 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "聽不懂這次的請求。" }, { status: 400 });
  }
  const model = resolveModel();
  if (!model) {
    return Response.json({ mode: "demo", note: "模型這次沒有回應，請改用示範主持人。" }, { status: 502 });
  }
  try {
    const result = await runFacilitatorTurn({ skills: repoSkillSource, model: createModelFacilitator(model) }, parsed.data);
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
