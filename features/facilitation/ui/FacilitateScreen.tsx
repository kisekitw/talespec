"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { PhaseBar } from "@/features/facilitation/ui/PhaseBar";
import { Pictogram } from "@/features/domain-story/ui/Pictogram";
import { StoryNavigator } from "@/features/domain-story/ui/StoryNavigator";
import { SentenceTable } from "@/features/domain-story/ui/SentenceTable";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import { reviewGrammar, sentenceGloss } from "@/features/domain-story/domain/grammar";
import { linksFrom } from "@/features/domain-story/domain/hierarchy";
import { facilitatorContext } from "@/features/requirement-sources/domain/review";
import { decideProposal, receiveLiveProposals, type ProposalDecision } from "@/features/facilitation/application/guide-session";
import type { GuideSession, SentenceProposal } from "@/features/facilitation/domain/guide-session";
import { blankStory, guideOpening, guideReply } from "@/features/facilitation/application/demo-host";
import { FACILITATION_PHASES, type FacilitationPhase, type Suggestion } from "@/features/facilitation/domain/phase";
import {
  helpPhrase,
  plainLanguage,
  sharpen,
  type SharpenResult,
} from "@/features/facilitation/application/writing-helpers";
import { answerStoryMap, openStoryMap, type StoryMapSession } from "@/features/story-map/application/map-facilitation";
import { PendingProposals } from "@/features/facilitation/ui/PendingProposals";
import { VoiceControl } from "@/features/facilitation/ui/VoiceControl";
import { useFacilitatorGateway } from "@/features/facilitation/ui/facilitation-services";
import type { DomainStory } from "@/features/domain-story/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { useEffect, useMemo, useRef, useState } from "react";

type Bubble = { id: string; role: "moderator" | "expert"; text: string };

export function FacilitateScreen({ workshop }: { workshop: Workshop }) {
  const { updateWorkshop } = useWorkshops();
  const gateway = useFacilitatorGateway();
  const focus = workshop.stories.find((story) => story.id === workshop.focusStoryId) ?? workshop.stories[0]!;
  const [storyId, setStoryId] = useState(focus.id);
  const selected = workshop.stories.find((story) => story.id === storyId) ?? focus;
  const [guiding, setGuiding] = useState(false);
  const [step, setStep] = useState(0);
  const [picture, setPicture] = useState<DomainStory>(selected);
  const [proposals, setProposals] = useState<SentenceProposal[]>([]);
  const sessionRef = useRef<GuideSession>({ story: selected, proposals: [] });
  const [bubbles, setBubbles] = useState<Bubble[]>(
    workshop.transcript.map((message) => ({ id: message.id, role: message.role, text: message.text })),
  );
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [draft, setDraft] = useState("");
  const [live, setLive] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<FacilitationPhase>("map");
  /** A phase the live facilitator offered; the expert moves there by accepting it. */
  const [offeredPhase, setOfferedPhase] = useState<FacilitationPhase | null>(null);
  const [drillFor, setDrillFor] = useState<string | null>(null);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [mapSession, setMapSession] = useState<StoryMapSession | null>(null);
  const [mapProgress, setMapProgress] = useState("");
  const [plainIds, setPlainIds] = useState<Record<string, boolean>>({});
  const [sharpened, setSharpened] = useState<SharpenResult | null>(null);
  const [autoSend, setAutoSend] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [listenArm, setListenArm] = useState(0);

  useEffect(() => {
    let active = true;
    void gateway.liveAvailable().then((available) => {
      if (active) setLiveAvailable(available);
    });
    return () => {
      active = false;
    };
  }, [gateway]);

  useEffect(() => {
    sessionRef.current = { story: picture, proposals };
  }, [picture, proposals]);

  function remember(next: GuideSession) {
    sessionRef.current = next;
    setPicture(next.story);
    setProposals(next.proposals);
  }

  function apply(decision: ProposalDecision) {
    remember(decideProposal(sessionRef.current, decision));
  }

  const shown = guiding ? picture : selected;
  const pending = proposals.filter((proposal) => proposal.status === "proposed");

  const lastSentence = shown.sentences.at(-1)?.number ?? null;
  useEffect(() => {
    setSelectedNumber(lastSentence);
  }, [shown.id, lastSentence]);
  const notes = useMemo(() => reviewGrammar(shown), [shown]);

  /**
   * Starts a guided session. Returns the phase and the conversation it opens
   * with, because state set here is not visible until the next render.
   */
  function startGuide(): { phase: FacilitationPhase; history: Bubble[] } {
    const opening = guideOpening(workshop.id);
    const history: Bubble[] = [{ id: "open", role: "moderator", text: opening.say }];
    setGuiding(true);
    setStep(0);
    setPhase(opening.phase);
    setPicture(blankStory(focus));
    setProposals([]);
    setStoryId(focus.id);
    setSuggestions(opening.suggestions);
    setMapSession(null);
    setMapProgress("");
    setOfferedPhase(null);
    setBubbles(history);
    return { phase: opening.phase, history };
  }

  function acceptPhase(next: FacilitationPhase) {
    setOfferedPhase(null);
    if (next === "map") {
      startMap();
      return;
    }
    setPhase(next);
    const label = FACILITATION_PHASES.find((item) => item.id === next)?.label ?? next;
    setBubbles((current) => [...current, { id: `p-${Date.now()}`, role: "moderator", text: `好，進入「${label}」。` }]);
  }

  function showMapTurn(session: StoryMapSession, say: string, nextSuggestions: Suggestion[], progress: string) {
    setGuiding(true);
    setPhase("map");
    setMapSession(session);
    setMapProgress(progress);
    setSuggestions(nextSuggestions);
    setBubbles((current) => [...current, { id: `m-${Date.now()}`, role: "moderator", text: say }]);
    if (handsFree) setListenArm((value) => value + 1);
    if (session.stage === "done") {
      updateWorkshop(workshop.id, (item) => ({
        ...item,
        map: {
          ...item.map,
          status: "confirmed",
          statusNote: "這張地圖已在引導裡確認。三條橫線可以當切片。",
        },
      }));
    }
  }

  function stopGuide() {
    setGuiding(false);
    setPicture(selected);
    setProposals([]);
    setSuggestions([]);
    setMapSession(null);
    setMapProgress("");
    setOfferedPhase(null);
    setBubbles(workshop.transcript.map((message) => ({ id: message.id, role: message.role, text: message.text })));
  }

  function startMap() {
    const opened = openStoryMap(workshop);
    setPicture(selected);
    setProposals([]);
    showMapTurn(opened.session, opened.say, opened.suggestions, opened.progress);
  }

  async function speak(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setDraft("");
    setOfferedPhase(null);
    const expertBubble: Bubble = { id: `e-${Date.now()}`, role: "expert", text: trimmed };
    // A new session must not carry the sample workshop's old transcript or the wrong phase:
    // state set by startGuide is not visible until the next render, so use what it returns.
    const started = guiding ? null : startGuide();
    const activePhase = started ? started.phase : phase;
    const history = started ? started.history : bubbles;
    let story = guiding ? picture : blankStory(focus);
    let pendingNow = guiding ? proposals : [];
    const currentStep = guiding ? step : 0;
    setBubbles((current) => [...(started ? history : current), expertBubble]);

    if (live && liveAvailable && activePhase !== "map" && !mapSession) {
      const decided = decideProposal({ story, proposals: pendingNow }, { kind: "acceptReply", text: trimmed });
      story = decided.story;
      pendingNow = decided.proposals;
      remember(decided);
    }

    if (mapSession) {
      const next = answerStoryMap(workshop, mapSession, trimmed);
      showMapTurn(next.session, next.say, next.suggestions, next.progress);
      return;
    }

    if (live && liveAvailable && activePhase !== "map") {
      setBusy(true);
      try {
        const turn = await gateway.facilitate({
          workshopTitle: workshop.title,
          storyTitle: shown.title,
          sentences: story.sentences.map((sentence) => sentenceGloss(story, sentence)),
          phase: activePhase,
          messages: [...history, expertBubble].map((bubble) => ({
            role: bubble.role === "expert" ? ("user" as const) : ("assistant" as const),
            text: bubble.text,
          })),
          sources: facilitatorContext(workshop),
        });
        if (turn) {
          remember(receiveLiveProposals({ story, proposals: pendingNow }, turn.proposals, () => crypto.randomUUID()));
          setGuiding(true);
          setBubbles((current) => [...current, { id: `m-${Date.now()}`, role: "moderator", text: turn.say }]);
          setSuggestions([]);
          setOfferedPhase(turn.advance ?? null);
          return;
        }
      } catch {
        // Fall through to the deterministic host.
      } finally {
        setBusy(false);
      }
    }

    const reply = guideReply(workshop, currentStep, trimmed, focus);
    if (reply.enterStoryMap) {
      const opened = openStoryMap(workshop);
      setStep(reply.step);
      setPicture(reply.story);
      setProposals([]);
      showMapTurn(opened.session, opened.say, opened.suggestions, opened.progress);
      return;
    }
    setGuiding(true);
    setStep(reply.step);
    setPhase(reply.phase);
    setPicture(reply.story);
    setProposals([]);
    setSuggestions(reply.suggestions);
    setBubbles((current) => [...current, { id: `m-${Date.now()}`, role: "moderator", text: reply.say }]);
    if (reply.done) {
      updateWorkshop(workshop.id, (item) => item);
    }
  }

  const shownPhase: FacilitationPhase = guiding ? phase : "map";

  return (
    <div data-testid="facilitate-screen" className="space-y-4">
      <PhaseBar phase={shownPhase} />
      <ScreenTip
        id="facilitate"
        summary={FACILITATION_PHASES.find((item) => item.id === shownPhase)?.tip ?? FACILITATION_PHASES[0]!.tip}
        more="領域專家用自己的話講。主持人只問工作坊裡該問的問題，並把句子畫上去。不確定的事先標成假設，規則留到實例對照。"
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(300px,380px)_1fr]">
      <section className="flex h-[calc(100vh-12rem)] flex-col rounded-lg border border-[#DBDAF1] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="font-semibold text-3xl">引導</h1>
          <span className="rounded-full bg-[#EFF2F4] px-2 py-0.5 text-xs text-[#6a4b2b]">主持人兼建模</span>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => startGuide()} className="min-h-11 rounded-full bg-[#10069F] px-3 py-1.5 text-sm text-white">
            從頭示範引導
          </button>
          <button type="button" onClick={startMap} className="rounded-full border border-[#DBDAF1] px-3 py-1.5 text-sm">
            用這則故事排地圖
          </button>
          {guiding ? (
            <button type="button" onClick={stopGuide} className="rounded-full border border-[#DBDAF1] px-3 py-1.5 text-sm">
              回到完成的示範
            </button>
          ) : null}
          <label className="flex items-center gap-2 text-sm text-[#555464]">
            <input
              type="checkbox"
              checked={live}
              disabled={!liveAvailable}
              onChange={(event) => setLive(event.target.checked)}
            />
            {liveAvailable ? "改由模型主持" : "目前是示範模式，不需要金鑰"}
          </label>
        </div>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1" data-testid="chat-log" ref={(node) => node?.scrollTo({ top: node.scrollHeight })}>
          {bubbles.map((bubble) => (
            <p
              key={bubble.id}
              className={`max-w-[95%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-6 ${
                bubble.role === "moderator" ? "bg-[#F6F8F9] text-[#2B2A3E]" : "ml-auto bg-[#E9EBFA] text-[#2B2A3E]"
              }`}
            >
              <span className="mb-1 block text-xs text-[#555464]">{bubble.role === "moderator" ? "主持人" : "領域專家"}</span>
              {plainIds[bubble.id] ? plainLanguage(bubble.text) : bubble.text}
              <button
                type="button"
                className="mt-1 block text-xs text-[#10069F]"
                onClick={() => setPlainIds((current) => ({ ...current, [bubble.id]: !current[bubble.id] }))}
              >
                {plainIds[bubble.id] ? "看原話" : "說白話"}
              </button>
            </p>
          ))}
        </div>
        <PendingProposals
          proposals={proposals}
          onAccept={(id) => apply({ kind: "accept", proposalId: id })}
          onReject={(id) => apply({ kind: "reject", proposalId: id })}
          onEdit={(id, natural) => {
            const current = sessionRef.current.proposals.find((proposal) => proposal.id === id);
            if (!current) return;
            apply({ kind: "edit", proposalId: id, draft: { ...current.draft, natural } });
          }}
          onAcceptAll={() => apply({ kind: "acceptAll" })}
        />
        {suggestions.length ? (
          <div className="mt-3 flex flex-col gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                onClick={() => speak(suggestion.label)}
                data-testid="suggestion"
                className="rounded-2xl border border-[#DBDAF1] bg-white px-3 py-2 text-left text-sm hover:border-[#10069F]"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        ) : null}
        {offeredPhase ? (
          <button
            type="button"
            data-testid="advance-phase"
            onClick={() => acceptPhase(offeredPhase)}
            className="mt-3 self-start rounded-full bg-[#10069F] px-3 py-1.5 text-sm text-white"
          >
            進入下一階段：{FACILITATION_PHASES.find((item) => item.id === offeredPhase)?.label}
          </button>
        ) : null}
        {mapProgress ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p data-testid="map-progress" className="text-xs font-medium text-[#10069F]">{mapProgress}</p>
            {mapSession && mapSession.stage !== "done" ? (
              <>
                <button type="button" className="rounded-full border border-[#DBDAF1] px-2 py-0.5 text-xs" onClick={() => void speak("一題一題問")}>一題一題問</button>
                <button type="button" className="rounded-full border border-[#DBDAF1] px-2 py-0.5 text-xs" onClick={() => void speak("貼上已知")}>貼上已知</button>
                <button type="button" className="rounded-full border border-[#DBDAF1] px-2 py-0.5 text-xs" onClick={() => void speak("先猜")}>先猜</button>
              </>
            ) : null}
          </div>
        ) : null}
        {sharpened ? (
          <div data-testid="sharpen-preview" className="mt-3 rounded-lg border border-[#DBDAF1] bg-[#F6F8F9] p-3 text-sm leading-6">
            <p>{sharpened.missed}</p>
            <p>{sharpened.material}</p>
            <p>{sharpened.method}</p>
            <p>{sharpened.check}</p>
            <p className="mt-2 whitespace-pre-wrap text-[#555464]">{draft}</p>
            <p className="whitespace-pre-wrap">{sharpened.rewrite}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded-md bg-[#10069F] px-2 py-1 text-xs text-white" onClick={() => { setDraft(sharpened.rewrite); setSharpened(null); }}>採用這版</button>
              <button type="button" className="rounded-md border border-[#DBDAF1] px-2 py-1 text-xs" onClick={() => setSharpened(null)}>先不要</button>
            </div>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-md border border-[#DBDAF1] px-2 py-1 text-xs" onClick={() => setSharpened(sharpen(draft))}>說深一點</button>
          <button
            type="button"
            className="rounded-md border border-[#DBDAF1] px-2 py-1 text-xs"
            onClick={() => {
              const last = [...bubbles].reverse().find((bubble) => bubble.role === "moderator");
              setDraft(helpPhrase(phase, last?.text ?? "").phrase);
            }}
          >
            怎麼說比較好
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#555464]">
          <VoiceControl
            fallback={suggestions[0]?.label ?? "觀眾告訴收銀員想看的場次。"}
            autoSend={autoSend}
            handsFree={handsFree}
            arm={listenArm}
            onTranscript={(text, send) => {
              setDraft(text);
              if (send) void speak(text);
            }}
          />
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={autoSend} onChange={(event) => setAutoSend(event.target.checked)} />
            說完就送出
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={handsFree} onChange={(event) => setHandsFree(event.target.checked)} />
            放手也繼續聽
          </label>
        </div>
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
            className="min-h-11 flex-1 rounded-full border border-[#DBDAF1] bg-white px-4 py-2 text-base"
          />
          <button type="submit" className="min-h-11 rounded-md bg-[#10069F] px-4 py-2 text-sm text-white" disabled={busy}>
            送出
          </button>
        </form>
      </section>
      <section className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-12rem)] lg:overflow-auto">
        <div className="flex flex-wrap gap-2" role="group" aria-label="選擇故事">
          {workshop.stories.map((story) => (
            <button
              key={story.id}
              type="button"
              aria-label={`選擇故事：${story.title}`}
              aria-current={story.id === (guiding ? focus.id : storyId) ? "true" : undefined}
              onClick={() => {
                setStoryId(story.id);
                if (!guiding) setPicture(story);
              }}
              className={`rounded-md px-3 py-1 text-sm ${story.id === (guiding ? focus.id : storyId) ? "bg-[#10069F] text-white" : "bg-[#EFF2F4] text-[#2B2A3E]"}`}
              disabled={guiding && story.id !== focus.id}
            >
              {story.title}
            </button>
          ))}
        </div>
        <StoryNavigator
          workshop={workshop}
          storyId={guiding ? focus.id : storyId}
          onOpen={(next) => {
            setStoryId(next);
            setDrillFor(null);
            if (!guiding) setPicture(workshop.stories.find((item) => item.id === next) ?? selected);
          }}
        />
        {drillFor ? (
          <div className="flex flex-wrap gap-2">
            {linksFrom(workshop, shown.id, drillFor).map((link) => {
              const child = workshop.stories.find((item) => item.id === link.childStoryId);
              return (
                <button
                  key={link.childStoryId}
                  type="button"
                  className="rounded-md border border-[#DBDAF1] bg-white px-3 py-1 text-sm"
                  onClick={() => {
                    if (!child) return;
                    setStoryId(child.id);
                    setPicture(child);
                    setDrillFor(null);
                  }}
                >
                  打開：{child?.title}
                </button>
              );
            })}
          </div>
        ) : null}
        <Pictogram
          story={shown}
          activeNumber={selectedNumber ?? shown.sentences.at(-1)?.number ?? null}
          drillSentenceIds={shown.sentences.filter((sentence) => linksFrom(workshop, shown.id, sentence.id).length > 0).map((sentence) => sentence.id)}
          onDrill={setDrillFor}
          onSelect={setSelectedNumber}
        />
        <div className="rounded-3xl border border-[#DBDAF1] bg-white p-4" data-testid="grammar-notes">
          <h2 className="font-semibold text-xl">文法小提醒</h2>
          <ul className="mt-2 space-y-1 text-sm leading-6">
            {notes.map((note, index) => (
              <li key={`${note.rule}-${index}`} className={note.severity === "attention" ? "text-[#10069F]" : "text-[#2B2A3E]"}>
                {note.message}
              </li>
            ))}
          </ul>
        </div>
        <details className="rounded-3xl border border-[#DBDAF1] bg-white p-4">
          <summary className="cursor-pointer text-sm">句子表（依據）</summary>
          <div className="mt-3">
            <SentenceTable
              story={shown}
              selectedNumber={selectedNumber ?? shown.sentences.at(-1)?.number ?? null}
              onSelect={setSelectedNumber}
              pending={pending.map((proposal) => ({
                id: proposal.id,
                actorName: proposal.draft.actorName,
                verb: proposal.draft.verb,
                objectName: proposal.draft.objectName,
                receiverName: proposal.draft.receiverName,
                natural: proposal.draft.natural,
              }))}
            />
          </div>
        </details>
      </section>
      </div>
    </div>
  );
}
