import type { FacilitationPhase } from "@/features/facilitation/domain/phase";

export type SharpenResult = {
  missed: string;
  material: string;
  method: string;
  check: string;
  rewrite: string;
};

export type HelpResult = {
  intent: string;
  how: string;
  phrase: string;
};

const PLAIN: [RegExp, string][] = [
  [/實例對照候選/g, "之後要對例子"],
  [/實例對照/g, "對例子"],
  [/Gherkin/g, "給開發的條列"],
  [/AS-IS/g, "現在的做法"],
  [/TO-BE/g, "將來的做法"],
  [/DIGITALIZED/g, "系統會參與"],
  [/PURE/g, "先不畫軟體"],
  [/步行骨架/g, "最薄的一條路"],
  [/風箏層/g, "較大的目標"],
  [/Given／When／Then/g, "前提、動作、結果"],
];

/** Say what was not asked, name the raw material, the method, and an outside check. Does not run the task. */
export function sharpen(text: string): SharpenResult {
  const trimmed = text.trim();
  const hasNumber = /\d/.test(trimmed);
  const hasWho = /誰|收銀員|觀眾|客戶|業務員/.test(trimmed);
  return {
    missed: hasWho
      ? "還沒問：上一回真實發生時，拿出去的那一張表或那一筆數字是什麼？"
      : "還沒問：上一回是誰對誰做了這件事？",
    material: hasNumber ? "把這組數字對回那一張真實的單據，不要停在口頭摘要。" : "要的是真實的表單、一筆案子、和數字，不是摘要。",
    method: "用一個具體例子把這句說完。",
    check: "請領域專家在重述時確認，並用一筆真實的案子把結果重算一次。",
    rewrite: trimmed
      ? `${trimmed}。上一回實際發生時，請補上是誰、拿出哪一張單、數字是多少、結果如何。`
      : "請講一件真正發生過的事：誰、拿出什麼、數字多少、結果如何。",
  };
}

export function plainLanguage(text: string): string {
  let next = text;
  for (const [pattern, replacement] of PLAIN) next = next.replace(pattern, replacement);
  return next;
}

/** Infer what the person is trying to do, explain the next line, and hand a phrase. Does not send it. */
export function helpPhrase(phase: FacilitationPhase, moderatorText: string): HelpResult {
  if (phase === "map" || moderatorText.includes("故事地圖")) {
    return {
      intent: "你在決定地圖要不要照故事裡、系統要做的活動來排。",
      how: "先選一條。不要一次把邊角都講完。",
      phrase: "1. 就用這條骨幹（建議）。活動來自故事裡系統要做的句子，從左到右，彼此不分先後。",
    };
  }
  if (phase === "scope" || moderatorText.includes("約定範圍") || moderatorText.includes("多細")) {
    return {
      intent: "你在先說好這則故事要多細、講現在還是將來、軟體進不進來。",
      how: "用你們自己的詞回答這三件，先不要講完整則故事。",
      phrase: "先講細的、現在怎麼做的、軟體先不要畫進來。",
    };
  }
  if (/如果|另一種/.test(moderatorText)) {
    return {
      intent: "你想講一條不一樣的路。",
      how: "不要把「如果」放進這一則。另說那一種情況怎麼發生。",
      phrase: "順利的先到這裡。另一種情況是：對方拒絕，我們改一個條件再做一次。",
    };
  }
  return {
    intent: "主持人在等你把下一句說完，或確認剛才那句。",
    how: "用一個動作接下去：誰做了什麼、交給誰。",
    phrase: "對。接下來，他把那樣東西交給下一個人。",
  };
}
