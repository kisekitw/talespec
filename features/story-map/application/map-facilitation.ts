import { refinementCaption, sentenceCaption } from "@/features/domain-story/domain/hierarchy";
import { planWorkshop } from "@/features/story-map/domain/plan";
import type { Workshop } from "@/features/workshop/domain/workshop";
import type { Suggestion } from "@/features/facilitation/domain/phase";

export type StoryMapStage = "ask" | "dump-wait" | "guess-wait" | "confirm" | "paused" | "done";

export type StoryMapSession = {
  stage: StoryMapStage;
  question: 1 | 2 | 3 | 4 | 5;
  opening: boolean;
  usedGuess: boolean;
  awaitingOther: boolean;
  pauseFrom?: { stage: StoryMapStage; question: 1 | 2 | 3 | 4 | 5 };
  answers: {
    scope?: string;
    users?: string;
    backbone?: string;
    tasks?: string;
    slices?: string;
  };
  assumptions: { text: string; impact: "高" | "中" | "低" }[];
  notes: string[];
};

export type StoryMapTurn = {
  session: StoryMapSession;
  say: string;
  suggestions: Suggestion[];
  progress: string;
};

type Activity = { id: string; title: string; sentenceIds: string[] };

export function backboneActivities(workshop: Workshop): Activity[] {
  return workshop.map.backbones.flatMap((backbone) =>
    backbone.steps
      .filter((step) => step.systemSupported)
      .map((step) => ({ id: step.id, title: step.title, sentenceIds: step.sourceSentenceIds })),
  );
}

export function antiPatternHints(workshop: Workshop): { standing: string; warnings: string[] } {
  const standing = "骨幹從左到右是把事情做完的順序，這些活動彼此不分先後。這不是甘特圖，也不依系統分層。";
  const blob = [
    workshop.map.goal,
    ...workshop.map.backbones.flatMap((backbone) => [backbone.title, ...backbone.steps.map((step) => step.title)]),
  ].join(" ");
  const warnings: string[] = [];
  if (/前端|後端|資料庫|API|介面層|服務層|UI 層/.test(blob)) {
    warnings.push("有活動的名字像系統分層。請改成使用者會做的事。");
  }
  if (/第\s*\d+\s*週|甘特|排程|里程碑/.test(blob)) {
    warnings.push("地圖上出現週期或排程。上下位置表示先做哪一層，不排日期。");
  }
  return { standing, warnings };
}

export function draftStories(workshop: Workshop): { activity: string; title: string; text: string; placement: string | null }[] {
  return backboneActivities(workshop).map((activity) => {
    const step = workshop.map.backbones.flatMap((backbone) => backbone.steps).find((item) => item.id === activity.id);
    const top = [...(step?.stories ?? [])].sort(
      (a, b) => a.thinRank - b.thinRank || a.priority - b.priority || a.id.localeCompare(b.id),
    )[0];
    const sentenceId = top?.sourceSentenceIds[0] ?? activity.sentenceIds[0];
    return {
      activity: activity.title,
      title: top?.title ?? activity.title,
      text: top?.text ?? `身為${workshop.map.persona}，我希望能${activity.title}。`,
      placement: sentenceId ? refinementCaption(workshop, sentenceId) : null,
    };
  });
}

export function splitCandidates(workshop: Workshop): { title: string; rationale: string }[] {
  return workshop.map.backbones
    .flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))
    .filter((story) => story.emCandidate || story.thinRank > 1)
    .map((story) => ({
      title: story.title,
      rationale: story.emCandidate
        ? "這裡有規則要對例子，適合從最薄的那則拆開，不要跟第一筆交易綁在一起。"
        : "這是同一活動裡比較厚的做法，適合放到後面的釋出。",
    }));
}

function scopeFromStory(workshop: Workshop): string {
  const story = workshop.stories.find((item) => item.id === workshop.focusStoryId) ?? workshop.stories[0];
  if (!story) return "";
  const grain = story.scope.granularity === "coarse" ? "粗" : story.scope.granularity === "fine" ? "細" : "中";
  const when = story.scope.pointInTime === "AS-IS" ? "現在的做法" : "將來的做法";
  const software = story.scope.purity === "PURE" ? "先不把軟體畫進來" : "系統會參與";
  return `${grain}的故事，${when}，${software}。`;
}

function progressOf(session: StoryMapSession): string {
  if (session.stage === "done") return "故事地圖 完成";
  if (session.stage === "confirm") return "故事地圖 確認";
  return `故事地圖 ${session.question}/5`;
}

function activitiesLine(workshop: Workshop): string {
  const titles = backboneActivities(workshop).map((activity) => activity.title);
  return titles.length ? titles.join(" → ") : "（故事裡還沒有標成系統要做的活動）";
}

function taskLines(workshop: Workshop): string {
  return backboneActivities(workshop)
    .map((activity) => {
      const step = workshop.map.backbones.flatMap((backbone) => backbone.steps).find((item) => item.id === activity.id);
      const stories = [...(step?.stories ?? [])].sort((a, b) => a.priority - b.priority || a.thinRank - b.thinRank);
      const body = stories.length
        ? stories
            .map((story, index) => {
              const place = refinementCaption(workshop, story.sourceSentenceIds[0] ?? "");
              return `  ${index + 1}. ${story.title}${place ? `（${place}）` : ""}`;
            })
            .join("\n")
        : "  （這一活動還沒有更細的故事）";
      return `${activity.title}\n${body}`;
    })
    .join("\n");
}

function sliceLines(workshop: Workshop): string {
  return planWorkshop(workshop)
    .slices.map((slice) => `${slice.name}：${slice.items.map((item) => item.title).join("、") || "這一層先空著"}`)
    .join("\n");
}

function optionsFor(workshop: Workshop, question: 1 | 2 | 3 | 4 | 5): Suggestion[] {
  if (question === 1) {
    return [
      { id: "q1-1", label: "1. 整段體驗，從開始到做完。" },
      { id: "q1-2", label: "2. 其中一段流程。" },
      { id: "q1-3", label: "3. 使用者要完成的一件事。" },
      { id: "q1-4", label: "4. 其他" },
    ];
  }
  if (question === 2) {
    return [
      { id: "q2-1", label: `1. 主要就是${workshop.map.persona}。` },
      { id: "q2-2", label: "2. 好幾種人，走同一條路。" },
      { id: "q2-3", label: "3. 好幾種人，各走各的。" },
      { id: "q2-4", label: "4. 其他" },
    ];
  }
  if (question === 3) {
    return [
      { id: "q3-1", label: "1. 就用這條骨幹（建議）。活動來自故事裡系統要做的句子，從左到右，彼此不分先後。" },
      { id: "q3-2", label: "2. 拿掉其中一步，其餘順序不變。" },
      { id: "q3-3", label: "3. 順序要調整，我下一句說明。" },
      { id: "q3-4", label: "4. 其他" },
    ];
  }
  if (question === 4) {
    return [
      { id: "q4-1", label: "1. 上面的優先順序可以（建議）。最上面是最薄的一則。" },
      { id: "q4-2", label: "2. 有一則要往上或往下移。" },
      { id: "q4-3", label: "3. 邊角先不要放進來。" },
      { id: "q4-4", label: "4. 其他" },
    ];
  }
  return [
    { id: "q5-1", label: "1. 三條橫線就這樣（建議）：步行骨架、第二次釋出、第三次釋出。" },
    { id: "q5-2", label: "2. 步行骨架再薄一點。" },
    { id: "q5-3", label: "3. 地圖先不要切。" },
    { id: "q5-4", label: "4. 其他" },
  ];
}

function questionText(workshop: Workshop, question: 1 | 2 | 3 | 4 | 5): string {
  if (question === 1) return "這張地圖涵蓋哪一段？";
  if (question === 2) return "這張地圖主要是誰在用？";
  if (question === 3) {
    return `下面這條骨幹是從故事裡系統要做的活動來的，不是另外編的。從左到右是做完的順序，彼此不分誰比較重要。\n${activitiesLine(workshop)}\n要沿用這條嗎？`;
  }
  if (question === 4) {
    return `每個活動下面，越上面越先做。較細的故事放在它細化的那一句下面。\n${taskLines(workshop)}\n這樣的上下順序可以嗎？`;
  }
  return `橫線畫過整張地圖，不把單一活動做完才換下一個。切片要等地圖確認之後才定案。\n${sliceLines(workshop)}\n這三條可以嗎？`;
}

function firstOpenQuestion(session: StoryMapSession): 1 | 2 | 3 | 4 | 5 | null {
  if (!session.answers.scope) return 1;
  if (!session.answers.users) return 2;
  if (!session.answers.backbone) return 3;
  if (!session.answers.tasks) return 4;
  if (!session.answers.slices) return 5;
  return null;
}

function ask(workshop: Workshop, session: StoryMapSession, preface = ""): StoryMapTurn {
  const question = firstOpenQuestion(session);
  if (!question) return toConfirm(workshop, session, preface);
  const next: StoryMapSession = { ...session, stage: "ask", question, awaitingOther: false };
  const say = [preface, `${progressOf(next)}：${questionText(workshop, question)}`].filter(Boolean).join("\n");
  return { session: next, say, suggestions: optionsFor(workshop, question), progress: progressOf(next) };
}

function capturedLines(session: StoryMapSession): string {
  const lines = [
    session.answers.scope ? `範圍：${session.answers.scope}` : "",
    session.answers.users ? `使用者：${session.answers.users}` : "",
    session.answers.backbone ? `骨幹：${session.answers.backbone}` : "",
    session.answers.tasks ? `上下順序：${session.answers.tasks}` : "",
    session.answers.slices ? `橫線：${session.answers.slices}` : "",
  ].filter(Boolean);
  return lines.length ? lines.join("\n") : "還沒有新的回答。";
}

function openItems(session: StoryMapSession): string {
  const pending = [
    session.answers.scope ? "" : "範圍",
    session.answers.users ? "" : "使用者",
    session.answers.backbone ? "" : "骨幹",
    session.answers.tasks ? "" : "活動下面的順序",
    session.answers.slices ? "" : "三條橫線",
  ].filter(Boolean);
  return pending.length ? pending.join("、") : "沒有還沒問的題，差一次確認。";
}

function headsUp(workshop: Workshop, session: StoryMapSession): string {
  return [
    "先說一下：排故事地圖大約 10 分鐘，最多 5 題。一次只問一題。",
    "你可以換開始方式：",
    "1. 一題一題問",
    "2. 貼上已知（把文件或待辦貼上來，問過的就跳過）",
    "3. 先猜（你用一句話講，我起草，每個假設都標出來）",
    "開頭若只回 1、2 或 3，是在選方式。要回答題目，請點下面的句子。",
    `範圍已經從故事知道：${session.answers.scope}`,
    `使用者已經知道：${session.answers.users}。這兩題不會再問。`,
    `故事裡系統要做的活動：${activitiesLine(workshop)}。`,
  ].join("\n");
}

export function openStoryMap(workshop: Workshop): StoryMapTurn {
  const session: StoryMapSession = {
    stage: "ask",
    question: 3,
    opening: true,
    usedGuess: false,
    awaitingOther: false,
    answers: { scope: scopeFromStory(workshop), users: workshop.map.persona },
    assumptions: [],
    notes: [],
  };
  const opened = ask(workshop, session);
  return {
    ...opened,
    session: { ...opened.session, opening: true },
    say: `${headsUp(workshop, session)}\n\n我先一題一題問。\n${opened.say}`,
  };
}

function isPause(text: string): boolean {
  return /^(暫停|先暫停|先停一下|先停)$/.test(text);
}
function isResume(text: string): boolean {
  return /^(繼續|接著|恢復)$/.test(text);
}
function isMeta(text: string): boolean {
  return /幾題|還剩|進度|問到哪|到哪了/.test(text);
}
function isGoBack(text: string): boolean {
  return /回到上一題|回上一題|回去上一題|go back/i.test(text);
}

function parseChoice(text: string): { n?: number; other: boolean; detail: string } {
  const match = text.trim().match(/^(?:#)?([1-4])(?:\s*[.、)]\s*|\s+|$)/);
  const n = match ? Number(match[1]) : undefined;
  const other = n === 4 || /^其他/.test(text.trim()) || text.includes("其他");
  const detail = text.replace(/^(?:#)?[1-4]\s*[.、)]?\s*/, "").replace(/^其他[:：]?\s*/, "").trim();
  return { n, other: Boolean(other && (n === 4 || /^其他/.test(text.trim()))), detail };
}

function record(session: StoryMapSession, value: string): StoryMapSession {
  const answers = { ...session.answers };
  if (session.question === 1) answers.scope = value;
  if (session.question === 2) answers.users = value;
  if (session.question === 3) answers.backbone = value;
  if (session.question === 4) answers.tasks = value;
  if (session.question === 5) answers.slices = value;
  return { ...session, answers, notes: [...session.notes, value] };
}

function clearFrom(session: StoryMapSession, question: 1 | 2 | 3 | 4 | 5): StoryMapSession {
  const answers = { ...session.answers };
  if (question <= 1) delete answers.scope;
  if (question <= 2) delete answers.users;
  if (question <= 3) delete answers.backbone;
  if (question <= 4) delete answers.tasks;
  if (question <= 5) delete answers.slices;
  return { ...session, answers, question };
}

function goBack(workshop: Workshop, session: StoryMapSession): StoryMapTurn {
  const previous = (session.question > 1 ? session.question - 1 : 1) as 1 | 2 | 3 | 4 | 5;
  if ((previous === 1 && session.answers.scope && session.question === 3) || (previous < 3 && session.question === 3 && session.answers.scope && session.answers.users)) {
    return ask(workshop, session, "範圍和使用者是從故事帶過來的，沒有更早的題。要改範圍可以直接說。");
  }
  const target = previous;
  if ((target === 1 || target === 2) && session.answers.scope && session.answers.users && session.question <= 3) {
    return ask(workshop, session, "範圍和使用者是從故事帶過來的，沒有更早的題。要改範圍可以直接說。");
  }
  return ask(workshop, clearFrom(session, target), "回到這一題，選項依現在知道的重列。");
}

function brief(workshop: Workshop, session: StoryMapSession): string {
  const hints = antiPatternHints(workshop);
  const caveat = session.notes.some((note) => /拿掉|調整/.test(note))
    ? "你提到要改。沒有點名的步驟先留著，骨幹仍只採用故事裡系統要做的活動。"
    : "";
  const drafts = draftStories(workshop)
    .map((story) => `- ${story.activity}：${story.title}。${story.text}${story.placement ? ` ${story.placement}。` : ""}`)
    .join("\n");
  const splits = splitCandidates(workshop)
    .map((item) => `- ${item.title}：${item.rationale}`)
    .join("\n");
  const assumptions = session.usedGuess
    ? `\n待驗證的假設（影響大的在前）：\n${session.assumptions.map((item, index) => `${index + 1}. ［${item.impact}］${item.text}`).join("\n")}`
    : "";
  return [
    "故事地圖就這樣：",
    `骨幹（從左到右，不分先後）：${activitiesLine(workshop)}`,
    taskLines(workshop),
    sliceLines(workshop),
    "最上面那則的草稿：",
    drafts || "（還沒有）",
    "可以再拆開的：",
    splits || "（沒有）",
    hints.standing,
    caveat,
    ...hints.warnings,
    "留在人身上的活動不進骨幹。",
    assumptions,
  ]
    .filter(Boolean)
    .join("\n");
}

function toConfirm(workshop: Workshop, session: StoryMapSession, preface = ""): StoryMapTurn {
  const next: StoryMapSession = { ...session, stage: "confirm", opening: false, awaitingOther: false };
  const say = [
    preface,
    "故事地圖 確認。定稿前先對一下：",
    `已記下\n${capturedLines(next)}`,
    "從故事推得的：骨幹只用系統要做的活動；較細的故事放在它細化的句子下面。",
    session.assumptions.length ? `還待驗證\n${session.assumptions.map((item) => item.text).join("\n")}` : "還沒有互相矛盾的地方。",
    "可以定下來了嗎？定下來之後才把三條橫線當成切片。",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    session: next,
    say,
    progress: "故事地圖 確認",
    suggestions: [
      { id: "ok", label: "1. 可以，照這樣定下來（建議）。" },
      { id: "back", label: "2. 回到上一題。" },
      { id: "other", label: "4. 其他" },
    ],
  };
}

function consumeDump(workshop: Workshop, session: StoryMapSession, text: string): StoryMapTurn {
  const activities = backboneActivities(workshop);
  const known: string[] = [];
  const assumed: string[] = [];
  const missing: string[] = [];
  const conflicting: string[] = [];
  if (session.answers.scope) known.push(`範圍來自故事：${session.answers.scope}`);
  if (session.answers.users) known.push(`使用者來自故事：${session.answers.users}`);
  const named = activities.filter((activity) => text.includes(activity.title.slice(0, 4)));
  if (named.length === activities.length && activities.length) {
    known.push("你貼的內容含了目前每一個系統活動。");
  } else if (named.length) {
    known.push(`你點名了：${named.map((activity) => activity.title).join("、")}。`);
    assumed.push("沒點名的系統活動仍留在骨幹上，因為它們來自故事。");
  } else {
    assumed.push("貼文沒有改寫骨幹，所以仍用故事裡系統要做的活動。");
  }
  if (/現況|現在的做法/.test(text) && /將來|以後/.test(text)) {
    conflicting.push("同一份筆記又說現在的做法，又說將來的做法。");
  }
  if (!/釋出|切片|步行|最薄/.test(text)) missing.push("三條橫線還沒有你的決定。");
  const answers = { ...session.answers };
  if (!conflicting.length) answers.backbone = answers.backbone ?? "沿用故事裡系統要做的活動。";
  if (/釋出|切片|步行|最薄/.test(text)) answers.slices = "依你貼上的內容切。";
  if (/優先|先做|最上面/.test(text)) answers.tasks = "依你貼上的內容排上下。";
  const next: StoryMapSession = { ...session, stage: "ask", opening: false, answers, notes: [...session.notes, text] };
  const read = [
    "我從你貼的內容讀到：",
    `已知：${known.join("；") || "沒有新的。"}`,
    `假設：${assumed.join("；") || "沒有。"}`,
    `還缺：${missing.join("；") || "沒有。"}`,
    `互相矛盾：${conflicting.join("；") || "沒有。"}`,
  ].join("\n");
  if (conflicting.length) {
    return ask(workshop, { ...next, answers: { ...answers, backbone: undefined } }, `${read}\n先解這個矛盾。骨幹仍先用故事裡的活動，你要改哪裡？`);
  }
  return ask(workshop, next, read);
}

function consumeGuess(workshop: Workshop, session: StoryMapSession, text: string): StoryMapTurn {
  const activities = backboneActivities(workshop);
  const assumptions: StoryMapSession["assumptions"] = [];
  const named = activities.filter((activity) => text.includes(activity.title.slice(0, 2)));
  if (named.length < activities.length) {
    assumptions.push({
      impact: "高",
      text: `假設：骨幹仍是故事裡系統要做的活動（${activitiesLine(workshop)}）。你的句子沒有把它們改掉。`,
    });
  }
  if (!text.includes(workshop.map.persona)) {
    assumptions.push({ impact: "中", text: `假設：使用者仍是${workshop.map.persona}。` });
  }
  assumptions.push({ impact: "低", text: "假設：最上面一則進步行骨架，其餘依序放到第二次、第三次釋出。" });
  const next: StoryMapSession = {
    ...session,
    usedGuess: true,
    assumptions,
    opening: false,
    answers: {
      ...session.answers,
      backbone: session.answers.backbone ?? "沿用故事裡的系統活動（假設，尚未由你改過）。",
      tasks: session.answers.tasks ?? "越上面越先做（假設）。",
      slices: session.answers.slices ?? "三條橫線：步行骨架、第二次釋出、第三次釋出（假設）。",
    },
    notes: [...session.notes, text],
  };
  const marked = assumptions.map((item) => item.text).join("\n");
  return toConfirm(workshop, next, `你說：${text}\n我起草如下，補上的地方都標成假設。\n${brief(workshop, next)}\n${marked}`);
}

function consumeConfirm(workshop: Workshop, session: StoryMapSession, text: string): StoryMapTurn {
  if (isGoBack(text) || /^2\b/.test(text.trim())) {
    const question = (session.answers.slices ? 5 : session.question) as 1 | 2 | 3 | 4 | 5;
    return ask(workshop, clearFrom({ ...session, stage: "ask" }, question), "回到這一題。");
  }
  const choice = parseChoice(text);
  if (choice.other && !choice.detail) {
    return {
      session: { ...session, awaitingOther: true },
      say: "故事地圖 確認。請用一句話說你要改什麼。",
      suggestions: [],
      progress: "故事地圖 確認",
    };
  }
  if (session.awaitingOther) {
    return toConfirm(workshop, { ...session, notes: [...session.notes, text] }, `記下了：${text}`);
  }
  if (choice.n === 1 || /可以|定下來|就這樣|確認/.test(text)) {
    const done: StoryMapSession = { ...session, stage: "done", opening: false };
    return {
      session: done,
      say: brief(workshop, done),
      suggestions: [],
      progress: "故事地圖 完成",
    };
  }
  return toConfirm(workshop, session, "我還沒定下來。");
}

export function answerStoryMap(workshop: Workshop, session: StoryMapSession, text: string): StoryMapTurn {
  const trimmed = text.trim();
  if (!trimmed) return ask(workshop, session, "我沒有聽到內容。");

  if (session.stage === "paused") {
    if (!isResume(trimmed)) {
      return {
        session,
        say: `先停著。要繼續就說「繼續」。\n已記下\n${capturedLines(session)}\n還沒問：${openItems(session)}\n下一題是${progressOf(session)}。`,
        suggestions: [{ id: "resume", label: "繼續" }],
        progress: progressOf(session),
      };
    }
    const restored: StoryMapSession = {
      ...session,
      stage: session.pauseFrom?.stage ?? "ask",
      question: session.pauseFrom?.question ?? session.question,
      pauseFrom: undefined,
    };
    if (restored.stage === "confirm") return toConfirm(workshop, restored, `接著。已記下\n${capturedLines(restored)}\n還沒問：${openItems(restored)}`);
    if (restored.stage === "dump-wait") {
      return { session: restored, say: "接著。請貼上你已有的內容。", suggestions: [], progress: progressOf(restored) };
    }
    return ask(workshop, restored, `接著。已記下\n${capturedLines(restored)}\n還沒問：${openItems(restored)}\n下一題是${progressOf({ ...restored, stage: "ask" })}。`);
  }

  if (isPause(trimmed)) {
    const paused: StoryMapSession = {
      ...session,
      stage: "paused",
      pauseFrom: { stage: session.stage, question: session.question },
    };
    return {
      session: paused,
      say: `先停。已記下\n${capturedLines(session)}\n還沒問：${openItems(session)}\n下一題是${progressOf(session)}。`,
      suggestions: [{ id: "resume", label: "繼續" }],
      progress: progressOf(session),
    };
  }

  if (isMeta(trimmed) && session.stage !== "dump-wait" && session.stage !== "guess-wait") {
    const pending = session.stage === "confirm" ? "現在是確認，還沒有定稿。" : questionText(workshop, session.question);
    return {
      session,
      say: `${progressOf(session)}。這一題還沒往下。${pending}`,
      suggestions: session.stage === "confirm" ? toConfirm(workshop, session).suggestions : optionsFor(workshop, session.question),
      progress: progressOf(session),
    };
  }

  if (/貼上已知/.test(trimmed) && session.stage !== "dump-wait") {
    return {
      session: { ...session, stage: "dump-wait", opening: false },
      say: "把你已經有的文件、待辦或筆記貼上來。問過的我不會再問。",
      suggestions: [],
      progress: progressOf(session),
    };
  }
  if (/先猜/.test(trimmed) && session.stage !== "guess-wait") {
    return {
      session: { ...session, stage: "guess-wait", opening: false, usedGuess: true },
      say: "用一句話講這張地圖要決定什麼。我會起草，每個我補上的地方都標成假設。",
      suggestions: [],
      progress: progressOf(session),
    };
  }
  if (/一題一題/.test(trimmed)) {
    return ask(workshop, { ...session, stage: "ask", opening: false }, "好，一題一題。");
  }

  if (session.stage === "dump-wait") return consumeDump(workshop, session, trimmed);
  if (session.stage === "guess-wait") return consumeGuess(workshop, session, trimmed);
  if (session.stage === "confirm") return consumeConfirm(workshop, session, trimmed);
  if (session.stage === "done") {
    return { session, say: "地圖先到這裡。左邊的故事地圖看得到骨幹、下面的故事，和三條橫線。", suggestions: [], progress: "故事地圖 完成" };
  }

  if (session.opening && /^[123]$/.test(trimmed)) {
    if (trimmed === "1") return ask(workshop, { ...session, opening: false }, "好，一題一題。");
    if (trimmed === "2") return answerStoryMap(workshop, session, "貼上已知");
    return answerStoryMap(workshop, session, "先猜");
  }

  if (isGoBack(trimmed)) return goBack(workshop, session);

  if (session.awaitingOther) return ask(workshop, record({ ...session, awaitingOther: false }, trimmed));

  const choice = parseChoice(trimmed);
  if (choice.other && !choice.detail) {
    return {
      session: { ...session, awaitingOther: true, opening: false },
      say: `${progressOf(session)}。請用一句話說你要改成什麼。`,
      suggestions: [],
      progress: progressOf(session),
    };
  }
  const value = choice.detail || trimmed;
  return ask(workshop, record({ ...session, opening: false }, value));
}

export function mapSentenceLabel(workshop: Workshop, sentenceId: string): string {
  return sentenceCaption(workshop, sentenceId);
}
