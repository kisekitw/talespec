import { isStepCount, ToolLoopAgent, tool } from "ai";
import { z } from "zod";
import { resolveModel } from "@/lib/ai/provider";

const proposalSchema = z.object({
  actorName: z.string().describe("角色，不用人名"),
  verb: z.string().describe("只有動詞"),
  objectName: z.string().describe("工作物件"),
  natural: z.string().describe("給領域專家聽的一句中文"),
  annotation: z.string().optional(),
  emCandidate: z.boolean().optional().describe("註記裡有業務規則或決策點時才為 true"),
});

export type ProposedSentence = z.infer<typeof proposalSchema>;

const instructions = `你是領域故事工作坊的主持人，也負責把故事畫下來。用繁體中文。
只問這些問題裡的一句或兩句：請告訴我你們的故事。接下來發生什麼？這個資訊是從哪裡來的？你怎麼判斷下一步？這件事你是怎麼做的？是誰在做這件事？他們怎麼知道現在該做？他們彼此怎麼把東西交出去？這是你們用的詞嗎？我重述一次，這樣對嗎？
每聽懂一句，就用 proposeSentence 記下來，並把那一句重述給對方。
不要發明對方沒說過的領域事實。不確定就寫進註記並標成假設。
一句故事裡不放「如果」。小變化寫成註記。差很多的情況另開一則故事。
行為者每則故事只出現一次，用角色不是人名。箭頭上只放動詞。
業務規則或決策點標成實例對照候選，當場不要展開算法。
故事大約不要超過 20 句。`;

export async function facilitateWithModel(input: {
  workshopTitle: string;
  storyTitle: string;
  sentences: string[];
  messages: { role: "user" | "assistant"; text: string }[];
}): Promise<{ say: string; proposals: ProposedSentence[] }> {
  const model = resolveModel();
  if (!model) throw new Error("demo");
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
