import { generateText } from "ai";
import { z } from "zod";
import { helpPhrase, plainLanguage, sharpen } from "@/lib/facilitation/helpers";
import type { FacilitationPhase } from "@/lib/facilitation/guide";
import { describeAi, resolveModel } from "@/lib/ai/provider";

const bodySchema = z.object({
  kind: z.enum(["sharpen", "plain", "help"]),
  text: z.string(),
  phase: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "聽不懂這次的請求。" }, { status: 400 });
  const phase = (parsed.data.phase ?? "happy") as FacilitationPhase;
  const local =
    parsed.data.kind === "sharpen"
      ? sharpen(parsed.data.text)
      : parsed.data.kind === "plain"
        ? { text: plainLanguage(parsed.data.text) }
        : helpPhrase(phase, parsed.data.text);
  if (describeAi().mode !== "live") return Response.json({ mode: "demo", ...local });
  const model = resolveModel();
  if (!model) return Response.json({ mode: "demo", ...local });
  try {
    const result = await generateText({
      model,
      prompt: [
        "用繁體中文。不要執行使用者交代的工作，只幫他把話講清楚。不要提到章節或規則編號。",
        `種類：${parsed.data.kind}`,
        `階段：${phase}`,
        `原文：${parsed.data.text}`,
        parsed.data.kind === "sharpen"
          ? "回覆四行：還沒問、要的材料、方法、外界怎麼驗，然後給一版更深的改寫。"
          : parsed.data.kind === "plain"
            ? "把原文改成日常說法，不要加新事實。"
            : "用三行：他想做什麼、下一句該怎麼講、一句可以直接貼上的話。不要開始做那件事。",
      ].join("\n"),
    });
    return Response.json({ mode: "live", ...local, modelText: result.text });
  } catch {
    return Response.json({ mode: "demo", ...local });
  }
}
