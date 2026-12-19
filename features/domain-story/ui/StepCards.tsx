"use client";

import { Glyph } from "@/features/domain-story/ui/icons";
import { actorOf, objectOf } from "@/features/domain-story/domain/grammar";
import type { DomainStory } from "@/features/domain-story/domain/model";

export function StepCards({
  story,
  activeNumber,
  drillSentenceIds,
  onSelect,
  onDrill,
}: {
  story: DomainStory;
  activeNumber: number | null;
  drillSentenceIds: string[];
  onSelect?: (number: number) => void;
  onDrill?: (sentenceId: string) => void;
}) {
  const groupOf = (sentenceId: string) => story.groups?.find((group) => group.sentenceIds.includes(sentenceId))?.label;

  return (
    <ol className="flex flex-col gap-3 p-3" data-testid="step-cards">
      {story.sentences.map((sentence) => {
        const actor = actorOf(story, sentence.actorId);
        const work = objectOf(story, sentence.objectId);
        const receiver = sentence.receiverId ? actorOf(story, sentence.receiverId) : undefined;
        const selected = activeNumber === sentence.number;
        const group = groupOf(sentence.id);
        return (
          <li key={sentence.id}>
            <button
              type="button"
              data-testid="step-card"
              data-sentence={sentence.id}
              aria-pressed={selected}
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect?.(sentence.number)}
              className={`flex w-full min-w-0 flex-col gap-2 rounded-lg border px-3 py-3 text-left ${
                selected ? "border-[#10069F] bg-[#E9EBFA]" : "border-[#DBDAF1] bg-white"
              }`}
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-[#10069F] px-2 text-sm font-semibold text-[#10069F]">
                  {sentence.number}
                </span>
                {group ? <span className="rounded bg-[#EFF2F4] px-2 py-0.5 text-xs text-[#555464]">{group}</span> : null}
              </span>
              <span className="flex min-w-0 flex-wrap items-center gap-2 text-base text-[#2B2A3E]">
                {actor?.icon ? <Glyph name={actor.icon} size={28} /> : null}
                <span className="font-semibold text-[#10069F]">{actor?.name}</span>
                <span className="text-[#555464]">→</span>
                <span className="font-medium">{sentence.verb}</span>
                <span className="text-[#555464]">→</span>
                {work?.icon ? <Glyph name={work.icon} size={28} /> : null}
                <span>{work?.name}</span>
                {receiver ? (
                  <>
                    <span className="text-[#555464]">→</span>
                    <span>{sentence.receiverPrep ?? "給"}</span>
                    {receiver.icon ? <Glyph name={receiver.icon} size={28} /> : null}
                    <span className="font-semibold text-[#10069F]">{receiver.name}</span>
                  </>
                ) : null}
              </span>
              {sentence.links.length ? (
                <span className="text-sm text-[#555464]">
                  {sentence.links.map((link) => `${link.preposition} ${objectOf(story, link.objectId)?.name ?? ""}`).join("、")}
                </span>
              ) : null}
              {sentence.annotation ? <span className="rounded-md bg-[#fffbeb] px-2 py-1 text-sm text-[#334155]">{sentence.annotation}</span> : null}
            </button>
            {drillSentenceIds.includes(sentence.id) ? (
              <button
                type="button"
                className="mt-2 min-h-11 rounded-md border border-[#10069F] bg-white px-3 text-sm text-[#10069F]"
                onClick={() => onDrill?.(sentence.id)}
              >
                更細
              </button>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
