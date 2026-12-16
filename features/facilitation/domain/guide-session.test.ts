import { describe, expect, it } from "vitest";
import { isExpertAffirmative, replyTargets, type GuideSession, type SentenceProposal } from "./guide-session";
import type { ProposedSentence } from "@/features/facilitation/domain/proposal";

const draft: ProposedSentence = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };

function proposal(id: string, batchId: string, order: number, status: SentenceProposal["status"] = "proposed"): SentenceProposal {
  return { id, batchId, order, draft, status };
}

describe("isExpertAffirmative", () => {
  it.each(["對", "好", "沒錯", "是", "對。", "好的", "是啊", "對呀", "  對  ", "「對」", "好啊", "是的", "沒錯啊", "對的", "是呀", "好呀"])(
    "accepts %j",
    (text) => {
      expect(isExpertAffirmative(text)).toBe(true);
    },
  );

  it.each(["對，但是不要", "對，然後收銀員找位子", "對對", "嗯", "可以", "對吧", "沒問題", "yes", "", "。", "好像是", "然後收銀員找空位"])(
    "rejects %j",
    (text) => {
      expect(isExpertAffirmative(text)).toBe(false);
    },
  );
});

describe("replyTargets", () => {
  const session: GuideSession = {
    story: { id: "s" } as GuideSession["story"],
    proposals: [proposal("old", "batch-1", 1), proposal("new-a", "batch-2", 2), proposal("new-b", "batch-2", 3)],
  };

  it("returns only the newest batch that is still proposed", () => {
    expect(replyTargets(session, "對").map((item) => item.id)).toEqual(["new-a", "new-b"]);
  });

  it("does not walk back to an older batch after the newest one is decided", () => {
    const decided: GuideSession = {
      ...session,
      proposals: session.proposals.map((item) => (item.batchId === "batch-2" ? { ...item, status: "accepted" } : item)),
    };
    expect(replyTargets(decided, "對")).toEqual([]);
  });

  it("returns nothing for a reply that is not only an affirmative", () => {
    expect(replyTargets(session, "對，但是不要")).toEqual([]);
    expect(replyTargets(session, "")).toEqual([]);
  });
});
