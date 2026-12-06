import type { DomainStory, RefinementLink, Sentence } from "@/features/domain-story/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type Crumb = { storyId: string; label: string };

export type Coverage = {
  finerStories: number;
  requirements: number;
  rules: number;
  examples: number;
  scenarios: number;
  gaps: string[];
};

export type Rollup = {
  parentSentence: Sentence | null;
  parentStoryTitle: string | null;
  kiteTitles: string[];
  path: string[];
};

function storyOf(workshop: Workshop, id: string): DomainStory | undefined {
  return workshop.stories.find((story) => story.id === id);
}

function sentenceOf(workshop: Workshop, id: string): Sentence | undefined {
  for (const story of workshop.stories) {
    const found = story.sentences.find((sentence) => sentence.id === id);
    if (found) return found;
  }
  return undefined;
}

export function sentenceCaption(workshop: Workshop, sentenceId: string): string {
  for (const story of workshop.stories) {
    const sentence = story.sentences.find((item) => item.id === sentenceId);
    if (sentence) return `${story.title} · 第 ${sentence.number} 句`;
  }
  return "句子";
}

/** The coarse activity a finer story hangs under. Uses the whole parent range, not only the first sentence. */
export function parentPhrase(workshop: Workshop, link: RefinementLink): string {
  const story = storyOf(workshop, link.parentStoryId);
  const group = story?.groups?.find((item) => link.parentSentenceIds.every((id) => item.sentenceIds.includes(id)));
  if (group) return group.label;
  const sentences = link.parentSentenceIds
    .map((id) => sentenceOf(workshop, id))
    .filter((sentence): sentence is Sentence => Boolean(sentence));
  if (!sentences.length) return "上一句";
  return sentences.map((sentence) => sentence.natural.replace(/。$/, "")).join("、");
}

/** Where a finer sentence sits under the coarse sentence it refines. */
export function refinementCaption(workshop: Workshop, sentenceId: string): string | null {
  const child = workshop.stories.find((story) => story.sentences.some((sentence) => sentence.id === sentenceId));
  if (!child) return null;
  const parent = parentLink(workshop, child.id);
  if (!parent) return null;
  return `放在「${parentPhrase(workshop, parent)}」下面`;
}

export function linksFrom(workshop: Workshop, parentStoryId: string, sentenceId?: string): RefinementLink[] {
  return workshop.refinements.filter(
    (link) => link.parentStoryId === parentStoryId && (!sentenceId || link.parentSentenceIds.includes(sentenceId)),
  );
}

export function parentLink(workshop: Workshop, childStoryId: string): RefinementLink | undefined {
  return workshop.refinements.find((link) => link.childStoryId === childStoryId);
}

export function siblingStories(workshop: Workshop, childStoryId: string): DomainStory[] {
  const parent = parentLink(workshop, childStoryId);
  if (!parent) return [];
  return workshop.refinements
    .filter(
      (link) =>
        link.parentStoryId === parent.parentStoryId &&
        link.parentSentenceIds.join() === parent.parentSentenceIds.join() &&
        link.childStoryId !== childStoryId,
    )
    .map((link) => storyOf(workshop, link.childStoryId))
    .filter((story): story is DomainStory => Boolean(story));
}

export function breadcrumb(workshop: Workshop, storyId: string): Crumb[] {
  const story = storyOf(workshop, storyId);
  if (!story) return [];
  const parent = parentLink(workshop, storyId);
  if (!parent) return [{ storyId, label: story.title }];
  const parentStory = storyOf(workshop, parent.parentStoryId);
  return [
    { storyId: parent.parentStoryId, label: parentStory?.title ?? "上一層" },
    { storyId: parent.parentStoryId, label: parentPhrase(workshop, parent) },
    { storyId, label: story.title },
  ];
}

/** Auto-generated path such as M1-1/M2-4. Not shown as the main label. */
export function hierarchicalTraceId(workshop: Workshop, storyId: string, sentenceId: string): string {
  const parent = parentLink(workshop, storyId);
  if (!parent) return sentenceId;
  return `${parent.parentSentenceIds.join("+")}/${sentenceId}`;
}

export function coverageOf(workshop: Workshop, sentenceId: string): Coverage {
  const sentence = sentenceOf(workshop, sentenceId);
  const story = workshop.stories.find((item) => item.sentences.some((entry) => entry.id === sentenceId));
  const links = story ? linksFrom(workshop, story.id, sentenceId) : [];
  const childIds = new Set(links.map((link) => link.childStoryId));
  const childSentenceIds = new Set(
    workshop.stories.filter((item) => childIds.has(item.id)).flatMap((item) => item.sentences.map((entry) => entry.id)),
  );
  const requirements = workshop.map.backbones
    .flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))
    .filter((userStory) => userStory.sourceSentenceIds.some((id) => childSentenceIds.has(id) || id === sentenceId));
  const scopedMaps = workshop.exampleMaps.filter((map) => map.sentenceIds.some((id) => childSentenceIds.has(id) || id === sentenceId));
  const examples = scopedMaps.flatMap((map) => map.examples);
  const scenarios = workshop.scenarios.filter((scenario) => scenario.sentenceIds.some((id) => childSentenceIds.has(id) || id === sentenceId));
  const gaps: string[] = [];
  if (links.length === 0 && story && story.scope.granularity === "coarse") {
    gaps.push(`「${sentence?.natural ?? "這一句"}」還沒有更細的故事。`);
  }
  if (links.length > 0 && scenarios.length === 0) {
    gaps.push("底下有更細的故事，但還沒有對上的具體例子。");
  }
  return {
    finerStories: links.length,
    requirements: requirements.length,
    rules: scopedMaps.reduce((sum, map) => sum + map.rules.length, 0),
    examples: examples.length,
    scenarios: scenarios.length,
    gaps,
  };
}

export function rollupOf(workshop: Workshop, storyId: string, sentenceId: string): Rollup {
  const parent = parentLink(workshop, storyId);
  const parentSentence = parent ? sentenceOf(workshop, parent.parentSentenceIds[0] ?? "") ?? null : null;
  const parentStory = parent ? storyOf(workshop, parent.parentStoryId) : undefined;
  const kiteTitles = workshop.map.backbones
    .flatMap((backbone) => backbone.steps)
    .filter((step) => step.sourceSentenceIds.some((id) => parent?.parentSentenceIds.includes(id) || id === sentenceId))
    .map((step) => step.title);
  return {
    parentSentence,
    parentStoryTitle: parentStory?.title ?? null,
    kiteTitles: [...new Set(kiteTitles.length ? kiteTitles : workshop.map.backbones.map((backbone) => backbone.title))],
    path: breadcrumb(workshop, storyId).map((crumb) => crumb.label),
  };
}

function namesFor(story: DomainStory, actorId: string): string {
  return story.actors.find((actor) => actor.id === actorId)?.name ?? "";
}

export function consistencyHints(workshop: Workshop, link: RefinementLink): string[] {
  const parent = storyOf(workshop, link.parentStoryId);
  const child = storyOf(workshop, link.childStoryId);
  if (!parent || !child || child.sentences.length === 0) return [];
  const hints: string[] = [];
  const parentSentences = parent.sentences.filter((sentence) => link.parentSentenceIds.includes(sentence.id));
  const parentActorIds = new Set(parentSentences.flatMap((sentence) => [sentence.actorId, sentence.receiverId].filter(Boolean) as string[]));
  const parentNames = new Set([...parentActorIds].map((id) => namesFor(parent, id)));
  const declaredChildIds = new Set(link.actorSplits.flatMap((split) => split.childActorIds));
  const first = child.sentences[0]!;
  const last = child.sentences[child.sentences.length - 1]!;
  const firstName = namesFor(child, first.actorId);
  if (firstName && !parentNames.has(firstName)) {
    hints.push(`細故事的開頭是「${firstName}」，和上一句裡的人不一樣。請說明這個人是從誰分出來的。`);
  }
  const lastNames = [namesFor(child, last.actorId), last.receiverId ? namesFor(child, last.receiverId) : ""].filter(Boolean);
  if (lastNames.length && lastNames.every((name) => !parentNames.has(name))) {
    hints.push("細故事的結尾沒有回到上一句裡的人。看一下是不是同一件事。");
  }
  const parentObjectNames = new Set(
    parentSentences.flatMap((sentence) => [sentence.objectId, ...sentence.links.map((item) => item.objectId)]).map((id) => parent.objects.find((object) => object.id === id)?.name ?? ""),
  );
  const childObjectNames = new Set(child.objects.map((object) => object.name));
  const sharedObject = [...parentObjectNames].filter(Boolean).some((name) => childObjectNames.has(name));
  if (!sharedObject) {
    const sample = [...parentObjectNames].find(Boolean) ?? "上一句的東西";
    hints.push(`細故事裡沒有出現「${sample}」。若這是沒完成的另一種走法，可以留著。`);
  }
  for (const actor of child.actors) {
    if (!declaredChildIds.has(actor.id)) {
      hints.push(`「${actor.name}」沒有說明是從上一層的哪個角色分出來的。`);
    }
  }
  for (const split of link.actorSplits) {
    if (!parentActorIds.has(split.parentActorId)) {
      hints.push("有一個角色對應指向上一句裡沒有的人。");
    }
  }
  return hints;
}
