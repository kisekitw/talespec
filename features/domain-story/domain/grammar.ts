import type { Actor, DomainStory, GrammarNote, ObjectUse, Sentence } from "@/features/domain-story/domain/model";

const UI_WORDS = [/點擊/, /按鈕/, /\bclick\b/i, /\bbutton\b/i];
const CONDITIONAL = [/如果/, /若是/, /假如/, /\bif\b/i];
const PERSONAL = [/Matthew/i, /Anna\b/i, /Sandy/i, /馬修/, /安娜/, /珊迪/];

export function diagramTitle(story: DomainStory): string {
  const { scope } = story;
  return `${story.code}：${story.scenario} · ${scope.pointInTime} · ${scope.purity} · ${scope.granularityLabel}`;
}

export function objectOf(story: DomainStory, id: string): ObjectUse | undefined {
  return story.objects.find((object) => object.id === id);
}

export function actorOf(story: DomainStory, id: string) {
  return story.actors.find((actor) => actor.id === id);
}

/** Gloss that reads who / does what / with what / with whom (G5). */
export function sentenceGloss(story: DomainStory, sentence: Sentence): string {
  const actor = actorOf(story, sentence.actorId);
  const work = objectOf(story, sentence.objectId);
  const parts = [
    actor?.name ?? "？",
    `—${sentence.verb}→`,
    work?.name ?? "？",
  ];
  for (const link of sentence.links) {
    const linked = objectOf(story, link.objectId);
    parts.push(`—${link.preposition}→`, linked?.name ?? "？");
  }
  if (sentence.receiverId) {
    const receiver = actorOf(story, sentence.receiverId);
    parts.push(`—${sentence.receiverPrep ?? "給"}→`, receiver?.name ?? "？");
  }
  return parts.join(" ");
}

export function integrityIssues(story: DomainStory): string[] {
  const issues: string[] = [];
  const actors = new Set(story.actors.map((actor) => actor.id));
  const objects = new Set(story.objects.map((object) => object.id));
  const seenObjects = new Set<string>();
  for (const sentence of story.sentences) {
    if (sentence.storyId !== story.id) {
      issues.push(`${sentence.id} 的 storyId 不是 ${story.id}`);
    }
    if (!actors.has(sentence.actorId)) issues.push(`${sentence.id} 缺少行為者`);
    if (!objects.has(sentence.objectId)) issues.push(`${sentence.id} 缺少工作物件`);
    if (seenObjects.has(sentence.objectId)) {
      issues.push(`${sentence.id} 重用了同一個工作物件節點 ${sentence.objectId}`);
    }
    seenObjects.add(sentence.objectId);
    for (const link of sentence.links) {
      if (!objects.has(link.objectId)) issues.push(`${sentence.id} 的連接物件不存在`);
      if (seenObjects.has(link.objectId)) {
        issues.push(`${sentence.id} 重用了工作物件節點 ${link.objectId}`);
      }
      seenObjects.add(link.objectId);
    }
    if (sentence.receiverId && !actors.has(sentence.receiverId)) {
      issues.push(`${sentence.id} 的接收者不是這則故事的行為者`);
    }
  }
  const labels = story.actors.map((actor) => actor.name);
  if (new Set(labels).size !== labels.length) {
    issues.push("行為者名稱重複，圖上會畫成兩個圖示");
  }
  return issues;
}

function namesInSentence(story: DomainStory, sentence: Sentence): string[] {
  const names = [objectOf(story, sentence.objectId)?.name ?? ""];
  for (const link of sentence.links) names.push(objectOf(story, link.objectId)?.name ?? "");
  return names.filter(Boolean);
}

/** G1: an actor is a role, not a person. */
export function actorGrammarNotes(actor: Pick<Actor, "name" | "nameEn">): GrammarNote[] {
  if (!PERSONAL.some((pattern) => pattern.test(actor.name) || pattern.test(actor.nameEn))) return [];
  return [
    {
      rule: "G1",
      severity: "gentle",
      message: `「${actor.name}」像是人名。行為者用角色就好，例如收銀員、業務員。`,
    },
  ];
}

/** The rules one sentence can break on its own: G4, G5, G8. */
export function sentenceGrammarNotes(
  sentence: Pick<Sentence, "id" | "actorId" | "verb" | "objectId" | "natural">,
  work: Pick<ObjectUse, "name"> | undefined,
): GrammarNote[] {
  const notes: GrammarNote[] = [];
  if (!sentence.actorId || !sentence.verb.trim() || !sentence.objectId || (work && !work.name.trim())) {
    notes.push({
      rule: "G5",
      severity: "attention",
      sentenceId: sentence.id,
      message: "這一句還缺人、動作或工作物件。先別畫上去。",
    });
  }
  if (CONDITIONAL.some((pattern) => pattern.test(sentence.verb) || pattern.test(sentence.natural))) {
    notes.push({
      rule: "G5",
      severity: "attention",
      sentenceId: sentence.id,
      message: "領域故事裡不放「如果」。先把最常見的一條路說完，另一種情況另開一則故事。",
    });
  }
  if (UI_WORDS.some((pattern) => pattern.test(sentence.verb) || pattern.test(sentence.natural))) {
    notes.push({
      rule: "G8",
      severity: "gentle",
      sentenceId: sentence.id,
      message: "這一句講到按鈕或點擊了。粒度可能太細，回到這個人要完成的事。",
    });
  }
  if (work && work.name.trim() && sentence.verb.includes(work.name)) {
    notes.push({
      rule: "G4",
      severity: "gentle",
      sentenceId: sentence.id,
      message: "動作箭頭上只放動詞。工作物件用自己的圖示，不要寫進箭頭裡。",
    });
  }
  return notes;
}

/** G1–G12, spoken gently. Attention means "don't draw this yet". */
export function reviewGrammar(story: DomainStory): GrammarNote[] {
  const notes: GrammarNote[] = [];
  if (!story.code || !story.scenario || !story.scope.pointInTime || !story.scope.purity) {
    notes.push({
      rule: "G11",
      severity: "attention",
      message: "圖的標題要有故事編號、情境，以及時間、純度、粗細。",
    });
  }
  if (!story.setting.trim()) {
    notes.push({
      rule: "G7",
      severity: "gentle",
      message: "整則故事還沒有場景註記。可以問：這件事通常在什麼時候、什麼地方發生？",
    });
  }
  if (story.sentences.length === 0) {
    notes.push({
      rule: "G5",
      severity: "gentle",
      message: "還沒有句子。先請對方講故事，再一句一句畫。",
    });
  }
  if (story.sentences.length > 20) {
    notes.push({
      rule: "G9",
      severity: "gentle",
      message: "這則故事超過大約 20 句了。要不要拆開，或把粒度放粗一點？",
    });
  }

  for (const actor of story.actors) notes.push(...actorGrammarNotes(actor));

  const numbers = story.sentences.map((sentence) => sentence.number);
  const max = numbers.length ? Math.max(...numbers) : 0;
  for (let n = 1; n <= max; n += 1) {
    const group = story.sentences.filter((sentence) => sentence.number === n);
    if (group.length === 0) {
      notes.push({
        rule: "G6",
        severity: "gentle",
        message: `編號跳過了第 ${n} 句。故事是照發生順序編號的。`,
      });
    } else if (group.length > 1 && group.some((sentence) => !sentence.parallel)) {
      notes.push({
        rule: "G6",
        severity: "attention",
        sentenceId: group[0]?.id,
        message: `第 ${n} 句有兩個編號。只有真的同時發生時才共用編號，而且要說明白。`,
      });
    }
  }

  const sorted = [...story.sentences].sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  sorted.forEach((sentence, index) => {
    notes.push(...sentenceGrammarNotes(sentence, objectOf(story, sentence.objectId)));
    if (index > 0) {
      const previous = sorted[index - 1];
      if (!previous) return;
      const shared = namesInSentence(story, previous).some((name) =>
        namesInSentence(story, sentence).includes(name),
      );
      const handed =
        previous.actorId === sentence.actorId ||
        previous.receiverId === sentence.actorId ||
        sentence.receiverId === previous.actorId;
      if (!shared && !handed) {
        notes.push({
          rule: "G10",
          severity: "gentle",
          sentenceId: sentence.id,
          message: `第 ${previous.number} 句和第 ${sentence.number} 句好像沒接上。可以問：這個東西是怎麼交到下一個人手上的？`,
        });
      }
    }
  });

  const coloured = story.sentences.some((sentence) => sentence.differs) || Boolean(story.referenceStoryId);
  if (coloured && !story.colorLegend?.trim()) {
    notes.push({
      rule: "G12",
      severity: "attention",
      message: "顏色有意義時要有圖例。替代故事裡，跟原故事不同的部分用同一個顏色標出來。",
    });
  }

  if (!notes.some((note) => note.severity !== "ok")) {
    notes.unshift({
      rule: "G1–G12",
      severity: "ok",
      message: "行為者各出現一次，句子都有編號，箭頭上是動詞。這樣讀得下去。",
    });
  }
  return notes;
}

export function hardGrammarNotes(notes: GrammarNote[]): GrammarNote[] {
  return notes.filter((note) => note.severity === "attention");
}
