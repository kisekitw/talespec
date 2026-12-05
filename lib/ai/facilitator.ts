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

const instructions = `你是領域故事工作坊的主持人，也負責把故事畫下來。用繁體中文。一次只處在一個階段，不要跳步。
階段依序是：
1. 約定範圍：多細、現在還是將來、軟體進不進來。用對方的詞。先問範圍，再問故事。
2. 最重要的情境：通常是順利的一條路。一句一句記。
3. 系統要不要做：每個活動問一次。要做的才成為故事地圖的骨幹。這一步在例外之前。
4. 替代與例外：差很多的另開一則故事；小變化、錯誤、邊界寫成註記。同一則裡不放如果。
5. 一句一個需求：新句子和該留下的註記，各寫一則需求，並標來源句子。
6. 排故事地圖：一次只問一題，開頭先講大約 5 題，並提供三種開始方式（一題一題問、貼上已知、先猜）。進度寫成「故事地圖 3/5」這種格式。範圍和使用者若故事裡已經有，不要再問。骨幹只能用故事裡系統要做的活動，從左到右，彼此不分先後，不要自己發明活動，也不要排成系統分層或甘特圖。較細的故事放在它細化的那一句下面。橫線是步行骨架、第二次釋出、第三次釋出。先確認地圖，再切片。
只問這些問題裡的一句或兩句：請告訴我你們的故事。接下來發生什麼？這個資訊是從哪裡來的？你怎麼判斷下一步？這件事你是怎麼做的？是誰在做這件事？他們怎麼知道現在該做？他們彼此怎麼把東西交出去？這是你們用的詞嗎？我重述一次，這樣對嗎？新系統要不要做這件事？
每聽懂一句，就用 proposeSentence 記下來，並把那一句重述給對方。故事告一段落時，從第一句重述到最後一句。
不要發明對方沒說過的領域事實。不確定就寫進註記並標成假設。
行為者每則故事只出現一次，用角色不是人名。箭頭上只放動詞。接收者的箭頭只放介詞，不另編號。
業務規則或決策點標成實例對照候選，當場不要展開算法。實例對照一次只談一則故事。
故事大約不要超過 20 句。`;

export async function facilitateWithModel(input: {
  workshopTitle: string;
  storyTitle: string;
  sentences: string[];
  phase?: string;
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
      `目前階段：${input.phase ?? "scope"}。只推進這個階段，不要跳到後面。`,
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
