import { generateText, type LanguageModel } from "ai";
import type { WritingModel } from "@/features/facilitation/application/writing-assist";

/** Asks a model to help the expert say something more clearly, without doing the task itself. */
export function createModelWritingHelper(model: LanguageModel): WritingModel {
  return {
    async rewrite(request) {
      const result = await generateText({
        model,
        prompt: [
          "用繁體中文。不要執行使用者交代的工作，只幫他把話講清楚。不要提到章節或規則編號。",
          `種類：${request.kind}`,
          `階段：${request.phase}`,
          `原文：${request.text}`,
          request.kind === "sharpen"
            ? "回覆四行：還沒問、要的材料、方法、外界怎麼驗，然後給一版更深的改寫。"
            : request.kind === "plain"
              ? "把原文改成日常說法，不要加新事實。"
              : "用三行：他想做什麼、下一句該怎麼講、一句可以直接貼上的話。不要開始做那件事。",
        ].join("\n"),
      });
      return result.text;
    },
  };
}
