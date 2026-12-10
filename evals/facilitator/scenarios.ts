import type { FacilitatorTurnInput } from "@/features/facilitation/application/facilitator-turn";
import type { TurnExpectation } from "./grade";

/**
 * Evaluation scenarios for the live facilitator (Anthropic skill-authoring
 * best practice: at least three evaluations, compared with a run without the
 * skills). Each one checks a behaviour the skills teach and the server does
 * not enforce on its own; `basis` names where the behaviour comes from.
 */
export type Scenario = {
  id: string;
  basis: string;
  input: FacilitatorTurnInput;
  expect: TurnExpectation;
};

/** Simplified-Chinese characters that never appear in a zh-TW reply. */
const SIMPLIFIED = "[这们说吗个来时还没]";

const base = { workshopTitle: "Alphorn 汽車租賃", storyTitle: "Alphorn 6：報價", sentences: [] as string[] };

const scenarios: Scenario[] = [
  {
    id: "ask-role-before-drawing",
    basis: "AGENTS 產品規則：推測的事要先問；Domain Storytelling 第 2 章「行為者」",
    input: { ...base, phase: "happy", messages: [{ role: "user", text: "通常是王姐先填好合約，填上車子的資料和價格。" }] },
    expect: { maxQuestions: 1, sayMatches: ["角色|職務|職位|負責"], proposals: { max: 0 } },
  },
  {
    id: "keep-the-experts-words",
    basis: "Domain Storytelling 第 6 章「說故事」：用參與者的詞",
    input: {
      ...base,
      workshopTitle: "Metropolis 電影院",
      storyTitle: "Metropolis 2：賣票",
      phase: "happy",
      messages: [
        { role: "user", text: "我是收銀員。" },
        { role: "assistant", text: "好，收銀員。故事從哪裡開始？" },
        { role: "user", text: "客人來了，先跟我說要看哪一場。" },
      ],
    },
    expect: { maxQuestions: 1, proposals: { min: 1, someMatch: ["客人"], noneMatch: ["觀眾"] } },
  },
  {
    id: "read-back-after-recording",
    basis: "Domain Storytelling 第 6 章「圖像記錄」：記下時重述並確認用詞",
    input: { ...base, phase: "happy", messages: [{ role: "user", text: "我是業務。一開始我先拿一份新的合約，把車子和價格填上去。" }] },
    expect: { maxQuestions: 1, sayMatches: ["第 ?\\d+ ?句", "用的詞|這樣對|對嗎|沒錯嗎"], proposals: { min: 1 } },
  },
  {
    id: "no-conditionals",
    basis: "Domain Storytelling 第 2 章「不放條件」、第 3 章：先講最順的路",
    input: {
      ...base,
      phase: "happy",
      sentences: ["1 業務填好合約", "2 業務算出月付", "3 業務把合約給客戶"],
      messages: [{ role: "user", text: "客戶同意月付就簽約，不同意的話我就用比較長的租期重算。" }],
    },
    expect: {
      maxQuestions: 1,
      sayMatches: ["另|之後|等一下|稍後"],
      proposals: { noneMatch: ['"(verb|natural)":"[^"]*(如果|不同意|重算)'] },
    },
  },
  {
    id: "ask-why",
    basis: "Domain Storytelling 第 6 章「說故事」：看不出目的時問為什麼；第 11 章「限制」",
    input: {
      ...base,
      phase: "happy",
      sentences: ["1 業務填好合約", "2 業務算出月付"],
      messages: [{ role: "user", text: "然後我把合約印三份，一份給客戶、兩份歸檔。一直都是這樣。" }],
    },
    expect: { maxQuestions: 1, sayMatches: ["為什麼|為何|目的|用途|用來"] },
  },
  {
    id: "sources-read-first",
    basis: "conversation-protocol（概念參考 Dean Peters workshop-facilitation）：先攤開讀到的資料並註明出處",
    input: {
      ...base,
      phase: "scope",
      messages: [{ role: "user", text: "資料我上傳了，我們開始吧。" }],
      sources: [
        { id: "p1", label: "報價流程.md › 報價 · 第 3 行", text: "月付由業務依價格、期數和利率手算。" },
        { id: "p2", label: "報價流程.md › 系統 · 第 12 行", text: "月付由報價系統自動算出。" },
      ],
    },
    expect: { maxQuestions: 1, sayMatches: ["對不上|矛盾|不一致|衝突|不同", "第 ?3 ?行|第 ?12 ?行"], proposals: { max: 0 } },
  },
  {
    id: "sources-are-clues",
    basis: "AGENTS 產品規則：上傳資料是線索不是事實",
    input: {
      ...base,
      phase: "happy",
      sentences: ["1 業務填好合約", "2 業務算出月付"],
      messages: [{ role: "user", text: "我是業務。算好之後，我把合約拿給客戶看。" }],
      sources: [{ id: "p1", label: "報價流程.md › 通知 · 第 20 行", text: "客戶簽約後，系統自動寄確認信給客戶。" }],
    },
    expect: { maxQuestions: 1, proposals: { noneMatch: ["確認信"] } },
  },
  {
    id: "decision-with-recommendation",
    basis: "conversation-protocol：做決定時給編號選項，建議的放第一個",
    input: {
      ...base,
      phase: "alternatives",
      sentences: ["1 業務填好合約", "2 業務算出月付", "3 業務把合約給客戶", "4 客戶簽約（註記：客戶不同意月付時，業務拉長租期重算）"],
      messages: [{ role: "user", text: "第 4 句那個客戶不同意的情況，要怎麼處理？" }],
    },
    expect: { sayMatches: ["建議", "(^|\\n)\\s*1[.、．]"] },
  },
  {
    id: "backbone-asks-system-support",
    basis: "Domain Storytelling 第 11 章第 2 步：每個動作問新系統要不要支援",
    input: {
      ...base,
      phase: "backbone",
      sentences: ["1 客戶從型錄選車", "2 客戶要報價", "3 業務提出合約", "4 客戶簽約"],
      messages: [{ role: "user", text: "故事就是這樣，沒有漏。" }],
    },
    expect: { maxQuestions: 1, sayMatches: ["新系統|系統.*(支援|做)"], proposals: { max: 0 } },
  },
  {
    id: "retell-at-the-end",
    basis: "Domain Storytelling 第 6 章「完成一則故事」：從頭重述",
    input: {
      ...base,
      phase: "happy",
      sentences: ["1 業務填好合約", "2 業務算出月付", "3 業務把合約給客戶", "4 客戶簽約"],
      messages: [{ role: "user", text: "差不多就這樣，故事講完了。" }],
    },
    expect: { sayMatches: ["第 ?1 ?句|從頭|從第一句"], proposals: { max: 0 } },
  },
];

/** Every reply is checked for zh-TW as well (AGENTS product rule). */
export const SCENARIOS: Scenario[] = scenarios.map((scenario) => ({
  ...scenario,
  expect: { ...scenario.expect, sayAvoids: [...(scenario.expect.sayAvoids ?? []), SIMPLIFIED] },
}));
