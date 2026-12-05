"use client";

import { PhaseBar } from "@/components/PhaseBar";
import { Pictogram } from "@/components/Pictogram";
import { SentenceTable } from "@/components/SentenceTable";
import { useWorkshops } from "@/components/workshop-context";
import { hardGrammarNotes, reviewGrammar, sentenceGloss } from "@/lib/domain/grammar";
import type { ProposedSentence } from "@/lib/ai/facilitator";
import { blankStory, guideOpening, guideReply, type FacilitationPhase, type Suggestion } from "@/lib/facilitation/guide";
import type { DomainStory, IconName, Workshop } from "@/lib/domain/types";
import { useEffect, useMemo, useState } from "react";

type Bubble = { id: string; role: "moderator" | "expert"; text: string };

function appendProposal(story: DomainStory, proposal: ProposedSentence): DomainStory {
  const number = (story.sentences.at(-1)?.number ?? 0) + 1;
  const existing = story.actors.find((actor) => actor.name === proposal.actorName);
  const actor = existing ?? {
    id: `${story.id}-live-actor-${number}`,
    name: proposal.actorName,
    nameEn: proposal.actorName,
    kind: "person" as const,
    icon: "person" as IconName,
  };
  const objectId = `${story.id}-live-object-${number}`;
  const sentence = {
    id: `${story.id}-${number}`,
    storyId: story.id,
    number,
    actorId: actor.id,
    verb: proposal.verb,
    verbEn: proposal.verb,
    objectId,
    links: [],
    natural: proposal.natural,
    annotation: proposal.annotation,
    annotationTag: proposal.annotation ? ("AGENT" as const) : undefined,
    emCandidate: Boolean(proposal.emCandidate),
  };
  const next: DomainStory = {
    ...story,
    actors: existing ? story.actors : [...story.actors, actor],
    objects: [...story.objects, { id: objectId, name: proposal.objectName, nameEn: proposal.objectName, icon: "document" }],
    sentences: [...story.sentences, sentence],
  };
  if (hardGrammarNotes(reviewGrammar(next)).length) return story;
  return next;
}

export function FacilitateScreen({ workshop }: { workshop: Workshop }) {
  const { updateWorkshop } = useWorkshops();
  const focus = workshop.stories.find((story) => story.id === workshop.focusStoryId) ?? workshop.stories[0]!;
  const [storyId, setStoryId] = useState(focus.id);
  const selected = workshop.stories.find((story) => story.id === storyId) ?? focus;
  const [guiding, setGuiding] = useState(false);
  const [step, setStep] = useState(0);
  const [picture, setPicture] = useState<DomainStory>(selected);
  const [bubbles, setBubbles] = useState<Bubble[]>(
    workshop.transcript.map((message) => ({ id: message.id, role: message.role, text: message.text })),
  );
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [draft, setDraft] = useState("");
  const [live, setLive] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<FacilitationPhase>("map");

  useEffect(() => {
    fetch("/api/ai-status")
      .then((response) => response.json())
      .then((status: { mode?: string }) => setLiveAvailable(status.mode === "live"))
      .catch(() => setLiveAvailable(false));
  }, []);

  const shown = guiding ? picture : selected;
  const notes = useMemo(() => reviewGrammar(shown), [shown]);

  function startGuide() {
    const opening = guideOpening(workshop.id);
    setGuiding(true);
    setStep(0);
    setPhase(opening.phase);
    setPicture(blankStory(focus));
    setStoryId(focus.id);
    setSuggestions(opening.suggestions);
    setBubbles([{ id: "open", role: "moderator", text: opening.say }]);
  }

  function stopGuide() {
    setGuiding(false);
    setPicture(selected);
    setSuggestions([]);
    setBubbles(workshop.transcript.map((message) => ({ id: message.id, role: message.role, text: message.text })));
  }

  async function speak(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setDraft("");
    const expertBubble: Bubble = { id: `e-${Date.now()}`, role: "expert", text: trimmed };
    if (!guiding) startGuide();
    const base = guiding ? picture : blankStory(focus);
    const currentStep = guiding ? step : 0;
    setBubbles((current) => [...(guiding ? current : []), expertBubble]);

    if (live && liveAvailable) {
      setBusy(true);
      try {
        const response = await fetch("/api/facilitate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            workshopTitle: workshop.title,
            storyTitle: shown.title,
            sentences: shown.sentences.map((sentence) => sentenceGloss(shown, sentence)),
            phase,
            messages: [...bubbles, expertBubble].map((bubble) => ({
              role: bubble.role === "expert" ? "user" : "assistant",
              text: bubble.text,
            })),
          }),
        });
        if (response.ok) {
          const payload = (await response.json()) as { say: string; proposals?: ProposedSentence[] };
          let next = base;
          for (const proposal of payload.proposals ?? []) next = appendProposal(next, proposal);
          setPicture(next);
          setGuiding(true);
          setBubbles((current) => [...current, { id: `m-${Date.now()}`, role: "moderator", text: payload.say }]);
          setSuggestions([]);
          return;
        }
      } catch {
        // Fall through to the deterministic host.
      } finally {
        setBusy(false);
      }
    }

    const reply = guideReply(workshop, currentStep, trimmed, focus);
    setGuiding(true);
    setStep(reply.step);
    setPhase(reply.phase);
    setPicture(reply.story);
    setSuggestions(reply.suggestions);
    setBubbles((current) => [...current, { id: `m-${Date.now()}`, role: "moderator", text: reply.say }]);
    if (reply.done) {
      updateWorkshop(workshop.id, (item) => item);
    }
  }

  return (
    <div data-testid="facilitate-screen" className="space-y-4">
      <PhaseBar phase={guiding ? phase : "map"} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(300px,380px)_1fr]">
      <section className="flex h-[calc(100vh-7.5rem)] flex-col rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="font-semibold text-3xl">引導</h1>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-[#6a4b2b]">主持人兼建模</span>
        </div>
        <p className="mb-3 text-sm leading-6 text-slate-600">
          領域專家用自己的話講。主持人只問工作坊裡該問的問題，並把句子畫上去。不確定的事先標成假設，規則留到實例對照。
        </p>
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" onClick={startGuide} className="rounded-full bg-[#1570EF] px-3 py-1.5 text-sm text-white">
            從頭示範引導
          </button>
          {guiding ? (
            <button type="button" onClick={stopGuide} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm">
              回到完成的示範
            </button>
          ) : null}
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={live}
              disabled={!liveAvailable}
              onChange={(event) => setLive(event.target.checked)}
            />
            {liveAvailable ? "改由模型主持" : "目前是示範模式，不需要金鑰"}
          </label>
        </div>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1" data-testid="chat-log">
          {bubbles.map((bubble) => (
            <p
              key={bubble.id}
              className={`max-w-[95%] rounded-2xl px-3 py-2 text-sm leading-6 ${
                bubble.role === "moderator" ? "bg-slate-50 text-slate-800" : "ml-auto bg-blue-50 text-slate-800"
              }`}
            >
              <span className="mb-1 block text-xs text-slate-500">{bubble.role === "moderator" ? "主持人" : "領域專家"}</span>
              {bubble.text}
            </p>
          ))}
        </div>
        {suggestions.length ? (
          <div className="mt-3 flex flex-col gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                onClick={() => speak(suggestion.label)}
                data-testid="suggestion"
                className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:border-[#1570EF]"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void speak(draft);
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="用自己的話接下去…"
            aria-label="跟主持人說"
            className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-[#1570EF] px-4 py-2 text-sm text-white" disabled={busy}>
            送出
          </button>
        </form>
      </section>
      <section className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-auto">
        <div className="flex flex-wrap gap-2">
          {workshop.stories.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => {
                setStoryId(story.id);
                if (!guiding) setPicture(story);
              }}
              className={`rounded-md px-3 py-1 text-sm ${story.id === (guiding ? focus.id : storyId) ? "bg-[#1570EF] text-white" : "bg-slate-100 text-slate-800"}`}
              disabled={guiding && story.id !== focus.id}
            >
              {story.code}
            </button>
          ))}
        </div>
        <Pictogram story={shown} activeNumber={shown.sentences.at(-1)?.number ?? null} />
        <div className="rounded-3xl border border-slate-200 bg-white p-4" data-testid="grammar-notes">
          <h2 className="font-semibold text-xl">文法小提醒</h2>
          <ul className="mt-2 space-y-1 text-sm leading-6">
            {notes.map((note, index) => (
              <li key={`${note.rule}-${index}`} className={note.severity === "attention" ? "text-[#175CD3]" : "text-slate-700"}>
                {note.rule}　{note.message}
              </li>
            ))}
          </ul>
        </div>
        <details className="rounded-3xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-sm">句子表（依據）</summary>
          <div className="mt-3">
            <SentenceTable story={shown} />
          </div>
        </details>
      </section>
      </div>
    </div>
  );
}
