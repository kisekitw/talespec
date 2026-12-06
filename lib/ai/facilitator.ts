import { isStepCount, ToolLoopAgent, tool } from "ai";
import { z } from "zod";
import { resolveModel } from "@/lib/ai/provider";
import { loadSkills } from "@/lib/ai/skill-catalog";
import type { FacilitationPhase } from "@/lib/facilitation/guide";
import { buildInstructions } from "@/lib/facilitation/skills";

const proposalSchema = z.object({
  actorName: z.string().describe("角色，不用人名"),
  verb: z.string().describe("只有動詞"),
  objectName: z.string().describe("工作物件"),
  natural: z.string().describe("給領域專家聽的一句中文"),
  annotation: z.string().optional(),
  emCandidate: z.boolean().optional().describe("註記裡有業務規則或決策點時才為 true"),
});

export type ProposedSentence = z.infer<typeof proposalSchema>;

export async function facilitateWithModel(input: {
  workshopTitle: string;
  storyTitle: string;
  sentences: string[];
  phase: FacilitationPhase;
  messages: { role: "user" | "assistant"; text: string }[];
}): Promise<{ say: string; proposals: ProposedSentence[] }> {
  const model = resolveModel();
  if (!model) throw new Error("demo");
  // The workshop method comes from .github/skills; only the tool contract is code.
  const instructions = buildInstructions(await loadSkills(), input.phase);
  const proposals: ProposedSentence[] = [];
  const agent = new ToolLoopAgent({
    model,
    instructions,
    stopWhen: isStepCount(4),
    tools: {
      proposeSentence: tool({
        description: "把剛聽懂的一句領域故事記下來。不要把人名、如果、或按鈕操作寫進去。",
        inputSchema: proposalSchema,
        execute: async (proposal) => {
          proposals.push(proposal);
          return { recorded: true, reminder: "重述這一句，並只再問一個確認問題。" };
        },
      }),
    },
  });
  const result = await agent.generate({
    prompt: [
      `工作坊：${input.workshopTitle}`,
      `目前階段：${input.phase}。只推進這個階段，不要跳到後面。`,
      `目前這則故事：${input.storyTitle}`,
      `已經畫上的句子：`,
      input.sentences.join("\n") || "（還沒有）",
      `對話：`,
      ...input.messages.map((message) => `${message.role === "user" ? "領域專家" : "主持人"}：${message.text}`),
      `請回覆領域專家。若剛聽懂新的一句，先呼叫 proposeSentence。`,
    ].join("\n"),
  });
  return { say: result.text || "我再聽一次。接下來發生什麼？", proposals };
}
