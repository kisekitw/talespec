import type { DomainStory, Workshop } from "@/lib/domain/types";

export type Suggestion = { id: string; label: string };

type Picture = {
  upTo: number;
  actorIds?: string[];
  stripAnnotationIds?: string[];
};

export type FacilitationPhase = "scope" | "happy" | "backbone" | "alternatives" | "requirements" | "map";

/** Ch4/Ch6 scope first, then Ch11's five-step recipe. */
export const FACILITATION_PHASES: { id: FacilitationPhase; label: string; book: string }[] = [
  { id: "scope", label: "約定範圍", book: "Ch4 範圍、Ch6 開場" },
  { id: "happy", label: "最重要的情境", book: "Ch11 步驟 1" },
  { id: "backbone", label: "系統要不要做", book: "Ch11 步驟 2" },
  { id: "alternatives", label: "替代與例外", book: "Ch11 步驟 3" },
  { id: "requirements", label: "一句一個需求", book: "Ch11 步驟 4" },
  { id: "map", label: "排進故事地圖", book: "Ch11 步驟 5" },
];

type Step = {
  phase: FacilitationPhase;
  keys: string[];
  say: string;
  picture: Picture;
  suggestions: Suggestion[];
  done?: boolean;
};

const HOLD =
  "我想先確認我沒有聽錯，不把沒說清楚的事畫上去。可以接著說：接下來發生什麼？或用下面這句。";

const NO_IF =
  "領域故事裡不放「如果」。我們先把最常見的一條路說完。另一種情況另開一則故事，或先寫成註記。";

const metropolisSteps: Step[] = [
  {
    phase: "scope",
    keys: ["細", "現況", "不畫", "AS-IS"],
    say: "範圍先寫下來：細粒度、現在的做法（AS-IS）、先不畫軟體（PURE）。我用你們的詞，不用我的。是誰在賣票？",
    picture: { upTo: 0, actorIds: [] },
    suggestions: [{ id: "start", label: "你賣票，然後在座位表上把位子標起來。" }],
  },
  {
    phase: "happy",
    keys: ["賣票", "座位", "標"],
    say: "等一下。是誰在賣票？你站在窗口時，扮演的角色叫什麼？",
    picture: { upTo: 0, actorIds: ["m2-cashier"] },
    suggestions: [{ id: "cashier", label: "收銀員。有時是我，有時是學生，角色都是收銀員。" }],
  },
  {
    phase: "happy",
    keys: ["收銀"],
    say: "我用這個人形代表收銀員。是誰來買票？",
    picture: { upTo: 0, actorIds: ["m2-cashier"] },
    suggestions: [{ id: "goer", label: "一位沒有訂閱的觀眾。" }],
  },
  {
    phase: "happy",
    keys: ["觀眾", "訂閱"],
    say: "觀眾沒有訂閱，我先記在整則故事旁邊。觀眾要買到票，第一件事做什麼？",
    picture: { upTo: 0, actorIds: ["m2-goer", "m2-cashier"] },
    suggestions: [{ id: "show", label: "他們告訴收銀員想看哪一場。" }],
  },
  {
    phase: "happy",
    keys: ["告訴", "場次", "哪一場"],
    say: "我用對話框代表場次，因為他們是用說的。第 1 句：觀眾告訴收銀員想看的場次。這是你們用的詞嗎？",
    picture: { upTo: 1 },
    suggestions: [{ id: "next-seat", label: "對。然後收銀員通常會建議最好的位子。" }],
  },
  {
    phase: "happy",
    keys: ["建議", "位子", "對"],
    say: "所以觀眾是事先選位子的。收銀員怎麼知道哪些位子可以坐？這個資訊是從哪裡來的？",
    picture: { upTo: 1 },
    suggestions: [{ id: "plan", label: "我拿出這一場的座位表，找還沒賣掉的位子。" }],
  },
  {
    phase: "happy",
    keys: ["座位表", "找"],
    say: "我重述這兩句。第 2 句：收銀員拿出這一場的座位表。第 3 句：在座位表裡找空位。這樣對嗎？",
    picture: { upTo: 3 },
    suggestions: [{ id: "suggest", label: "對，接著把可以坐的位子建議給觀眾。" }],
  },
  {
    phase: "happy",
    keys: ["可以坐", "建議給"],
    say: "第 4 句：收銀員把可以坐的位子建議給觀眾。這樣對嗎？",
    picture: { upTo: 4, stripAnnotationIds: ["M2-4"] },
    suggestions: [{ id: "yes4", label: "對。" }],
  },
  {
    phase: "happy",
    keys: ["對", "好"],
    say: "接下來發生什麼？",
    picture: { upTo: 4, stripAnnotationIds: ["M2-4"] },
    suggestions: [{ id: "choose", label: "觀眾選定一個位子。" }],
  },
  {
    phase: "happy",
    keys: ["選定", "選擇"],
    say: "第 5 句：觀眾選定一個位子。接下來發生什麼？",
    picture: { upTo: 5, stripAnnotationIds: ["M2-4"] },
    suggestions: [{ id: "mark", label: "收銀員在座位表上把位子標成已售。" }],
  },
  {
    phase: "happy",
    keys: ["標", "已售"],
    say: "第 6 句：收銀員把位子標成已售。若「不能同時賣到同一席」是規則，我先標成實例對照候選，現在不展開。接下來發生什麼？",
    picture: { upTo: 6, stripAnnotationIds: ["M2-4"] },
    suggestions: [{ id: "ticket", label: "把場次和位子寫在票上，再把票交給觀眾。" }],
  },
  {
    phase: "happy",
    keys: ["票", "寫", "交給"],
    say: "第 7 句：把場次和位子寫在票上。第 8 句：把票交給觀眾。接下來發生什麼？",
    picture: { upTo: 8, stripAnnotationIds: ["M2-4"] },
    suggestions: [{ id: "pay", label: "觀眾付錢。" }],
  },
  {
    phase: "happy",
    keys: ["付", "錢"],
    say: "我從頭重述一次：觀眾說想看哪一場，收銀員拿出座位表、找出空位、建議位子，觀眾選定，收銀員標成已售、寫在票上、把票交出去，觀眾付錢。這樣對嗎？",
    picture: { upTo: 9, stripAnnotationIds: ["M2-4"] },
    suggestions: [
      {
        id: "language",
        label: "對，可是我忘了外語片。不另賣一種票，只要在建議位子時告訴觀眾放映語言。",
      },
    ],
  },
  {
    phase: "alternatives",
    keys: ["外語", "語言"],
    say: "這是小變化，記在第 4 句旁邊，不寫成如果。賣完了要另開一則故事。主線先到這裡。",
    picture: { upTo: 9 },
    suggestions: [{ id: "next-recipe", label: "好。哪些活動要交給新的售票系統？" }],
  },
  {
    phase: "backbone",
    keys: ["系統", "交給", "哪些"],
    say: "每一個活動我都問一次：新系統要不要做？Metropolis 4 的結論是第 2、3、6 句要由系統支援。其餘先留在人身上。這樣對嗎？",
    picture: { upTo: 9 },
    suggestions: [{ id: "support", label: "對。拿出座位表、找空位、標已售，這三件交給系統。" }],
  },
  {
    phase: "requirements",
    keys: ["對", "交給", "已售"],
    say: "新句子各寫一則需求。第 6 句的註記「自動鎖位」是決策點，標成實例對照候選，現在不展開例子。",
    picture: { upTo: 9 },
    suggestions: [{ id: "stories", label: "對，鎖位以後再對例子。先把地圖排起來。" }],
  },
  {
    phase: "map",
    keys: ["地圖", "例子", "對"],
    say: "骨幹從左到右：拿出座位表、尋找空位、標成已售。第 1 片是步行骨架，每步一則最薄的故事。賣完要不要由系統開口還是開放問題。請先確認這張地圖，確認前我不往下切片。",
    picture: { upTo: 9 },
    suggestions: [{ id: "confirm", label: "地圖先這樣，開放問題留著。" }],
  },
  {
    phase: "map",
    keys: ["地圖", "開放", "留"],
    say: "收到。地圖停在這裡等你確認。可以到故事地圖看，或到重述把句子再念一次。",
    picture: { upTo: 9 },
    suggestions: [],
    done: true,
  },
];

const alphornSteps: Step[] = [
  {
    phase: "scope",
    keys: ["細", "將來", "系統", "TO-BE"],
    say: "範圍記成：細粒度、將來的做法（TO-BE）、系統要參與（DIGITALIZED）。請用業務員自己的詞。最順利的情況，第一句是什麼？",
    picture: { upTo: 0 },
    suggestions: [{ id: "start", label: "我先拿一份新合約，填上車子和價格。" }],
  },
  {
    phase: "happy",
    keys: ["填", "合約", "價格"],
    say: "第 1 句我記成：業務員填寫合約，裡面有合約編號、車子和價格。這是你們用的詞嗎？",
    picture: { upTo: 1 },
    suggestions: [{ id: "calc", label: "接著我用價格、期數和利率算月付。" }],
  },
  {
    phase: "happy",
    keys: ["月付", "利率", "期數"],
    say: "第 2 句：業務員計算月付。怎麼算出來是業務規則，我先標成實例對照候選，現在不展開公式。接下來發生什麼？",
    picture: { upTo: 2 },
    suggestions: [{ id: "offer", label: "我把合約報給客戶，他們同意就簽名。" }],
  },
  {
    phase: "happy",
    keys: ["報", "簽名", "同意"],
    say: "同意的情況先分開記。第 3 句：業務員把合約報給客戶。第 4 句：客戶簽名並交回。我重述一次，這樣對嗎？",
    picture: { upTo: 4 },
    suggestions: [{ id: "disagree", label: "對。如果他們不同意呢？" }],
  },
  {
    phase: "alternatives",
    keys: ["不同意", "拒絕"],
    say: "不同意不要畫進這一則。我另開一則「客戶不收」，從不同的那一句改起。通常為什麼不收？",
    picture: { upTo: 4 },
    suggestions: [{ id: "high", label: "月付太高。我就把租期拉長再算一次，月付會變低。" }],
  },
  {
    phase: "alternatives",
    keys: ["太高", "拉長", "租期"],
    say: "那一則的第 4 句是客戶拒絕，第 5 句是用更長的租期重算。跟順利路徑不同的地方用橘色，圖例寫在旁邊。月付太高是註記，不寫成如果。這是實例對照候選，現在不算數字。",
    picture: { upTo: 4 },
    suggestions: [{ id: "support", label: "這些活動裡，哪些要系統做？" }],
  },
  {
    phase: "backbone",
    keys: ["系統", "哪些"],
    say: "每一個活動問一次。選車、填約、算月付、報給客戶、簽名、轉交風險評估，都進系統。粗故事裡「要求報價」和「提出合約」合成一個風箏層目標：報價。這樣對嗎？",
    picture: { upTo: 4 },
    suggestions: [{ id: "yes-backbone", label: "對，報價是一個目標，不是兩個按鈕。" }],
  },
  {
    phase: "requirements",
    keys: ["對", "報價", "目標"],
    say: "新句子各一則需求：填約、算新約月付、報給客戶、收下、不收、重算。算月付和重算有決策點，只標成實例對照，一次只談一則。",
    picture: { upTo: 4 },
    suggestions: [{ id: "map", label: "好，把這些排到故事地圖上。" }],
  },
  {
    phase: "map",
    keys: ["地圖", "好", "排"],
    say: "地圖從左到右：選車、報價、簽名、送出。第 1 片是步行骨架，一筆最單純的新約可以走完。請確認這張地圖。確認前我不開始切片。",
    picture: { upTo: 4 },
    suggestions: [{ id: "confirm", label: "地圖確認，可以看切片了。" }],
  },
  {
    phase: "map",
    keys: ["確認", "切片"],
    say: "收到確認。故事地圖在左邊的「故事地圖」。實例對照只會打開算月付和重算那兩則。",
    picture: { upTo: 4 },
    suggestions: [],
    done: true,
  },
];

const openings: Record<string, { say: string; suggestions: Suggestion[]; phase: FacilitationPhase }> = {
  metropolis: {
    phase: "scope",
    say: "我是主持人，也負責把故事畫下來。畫之前先約定範圍：這則要多細？講現在還是將來？軟體要不要畫進來？",
    suggestions: [{ id: "scope", label: "先講細的、現況、先不畫軟體。" }],
  },
  alphorn: {
    phase: "scope",
    say: "我是主持人，也負責把故事畫下來。報價這段先約定範圍：要多細？講現在還是將來？系統要不要進來？",
    suggestions: [{ id: "scope", label: "細一點，講將來，系統要算月付。" }],
  },
};

function stepsFor(workshopId: string): Step[] {
  return workshopId === "alphorn" ? alphornSteps : metropolisSteps;
}

export function guideOpening(workshopId: string): { say: string; suggestions: Suggestion[]; phase: FacilitationPhase } {
  return openings[workshopId] ?? openings.metropolis!;
}

export function blankStory(full: DomainStory): DomainStory {
  return { ...full, actors: [], objects: [], sentences: [], groups: [] };
}

export function pictureFrom(full: DomainStory, picture: Picture): DomainStory {
  const sentences = full.sentences
    .filter((sentence) => sentence.number <= picture.upTo)
    .map((sentence) => {
      if (!picture.stripAnnotationIds?.includes(sentence.id)) return sentence;
      return { ...sentence, annotation: undefined, annotationTag: undefined, emCandidate: false };
    });
  const actorIds = new Set(picture.actorIds ?? []);
  const objectIds = new Set<string>();
  for (const sentence of sentences) {
    actorIds.add(sentence.actorId);
    if (sentence.receiverId) actorIds.add(sentence.receiverId);
    objectIds.add(sentence.objectId);
    for (const link of sentence.links) objectIds.add(link.objectId);
  }
  return {
    ...full,
    actors: full.actors.filter((actor) => actorIds.has(actor.id)),
    objects: full.objects.filter((object) => objectIds.has(object.id)),
    sentences,
    groups: [],
  };
}

export type GuideReply = {
  step: number;
  phase: FacilitationPhase;
  say: string;
  story: DomainStory;
  suggestions: Suggestion[];
  done: boolean;
  held: boolean;
};

export function guideReply(
  workshop: Workshop,
  stepIndex: number,
  text: string,
  full: DomainStory,
): GuideReply {
  const steps = stepsFor(workshop.id);
  const step = steps[stepIndex];
  const previousPicture: Picture =
    stepIndex === 0 ? { upTo: 0, actorIds: [] } : steps[stepIndex - 1]!.picture;
  const waitingSuggestions =
    stepIndex === 0 ? guideOpening(workshop.id).suggestions : steps[stepIndex - 1]!.suggestions;
  const hold = (say: string): GuideReply => ({
    step: stepIndex,
    phase: step?.phase ?? "scope",
    say,
    story: stepIndex === 0 ? blankStory(full) : pictureFrom(full, previousPicture),
    suggestions: waitingSuggestions,
    done: false,
    held: true,
  });

  if (!step) {
    return {
      step: stepIndex,
      phase: "map",
      say: "這則故事先到這裡。可以換一則，或到重述請對方確認。",
      story: full,
      suggestions: [],
      done: true,
      held: false,
    };
  }

  const matched = step.keys.some((key) => text.includes(key));
  if (!matched) {
    if (/如果|若是|假如/.test(text)) return hold(NO_IF);
    return hold(HOLD);
  }

  return {
    step: stepIndex + 1,
    phase: step.phase,
    say: step.say,
    story: pictureFrom(full, step.picture),
    suggestions: step.suggestions,
    done: Boolean(step.done),
    held: false,
  };
}
