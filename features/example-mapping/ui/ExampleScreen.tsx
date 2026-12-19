"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import {
  applyBoardToWorkshop,
  proposeNote,
  syncScenarios,
  undoBoard,
  type BoardAction,
} from "@/features/example-mapping/domain/board";
import { keptRules, proposeSplit, ruleNumbers } from "@/features/example-mapping/domain/board-health";
import { sentenceCaption } from "@/features/domain-story/domain/hierarchy";
import { emCandidateStories } from "@/features/story-map/domain/plan";
import type { ExampleMap } from "@/features/example-mapping/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { useSearchParams } from "next/navigation";
import { ChevronRight, HelpCircle, Plus, RotateCcw, Scale, Trash2 } from "lucide-react";
import { useEffect, useState, type DragEvent, type ReactNode } from "react";

const MINUTES = 25;

function IconAction({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#DBDAF1] bg-white text-[#2B2A3E] hover:bg-[#EFF2F4] disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function ExampleScreen({ workshop }: { workshop: Workshop }) {
  const params = useSearchParams();
  const { updateWorkshop } = useWorkshops();
  const candidates = emCandidateStories(workshop);
  const requested = params.get("story");
  const initial = candidates.find((story) => story.id === requested) ?? candidates[0];
  const [storyId, setStoryId] = useState(initial?.id ?? "");
  const map = workshop.exampleMaps.find((item) => item.userStoryId === storyId) ?? workshop.exampleMaps[0];
  const [histories, setHistories] = useState<Record<string, ExampleMap[]>>({});
  const [seconds, setSeconds] = useState(MINUTES * 60);
  const [running, setRunning] = useState(false);
  const [openRules, setOpenRules] = useState<string[]>([]);
  const [focusRule, setFocusRule] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((current) => (current <= 1 ? (setRunning(false), 0) : current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!map) return <p className="text-base leading-6 text-[#555464]">這場沒有標成實例對照候選的故事。</p>;

  const others = workshop.map.backbones
    .flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))
    .filter((story) => !story.emCandidate);
  const split = proposeSplit(map);
  const numbers = ruleNumbers(map);
  const canUndo = (histories[map.id] ?? []).some((board) => board !== map);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  function apply(action: BoardAction) {
    updateWorkshop(workshop.id, (item) => applyBoardToWorkshop(item, map.id, action));
  }
  function snapshot() {
    setHistories((current) => ({ ...current, [map.id]: [...(current[map.id] ?? []), map] }));
  }
  function commit(action: BoardAction) {
    snapshot();
    apply(action);
  }

  function undo() {
    const history = { past: histories[map.id] ?? [], present: map };
    const undone = undoBoard(history);
    setHistories((current) => ({ ...current, [map.id]: undone.past }));
    if (undone.present === map) return;
    updateWorkshop(workshop.id, (item) => ({
      ...item,
      exampleMaps: item.exampleMaps.map((board) => (board.id === map.id ? undone.present : board)),
      scenarios: syncScenarios(
        item.scenarios,
        item.exampleMaps.map((board) => (board.id === map.id ? undone.present : board)),
      ),
    }));
  }

  function onDropRule(targetId: string, event: DragEvent) {
    event.preventDefault();
    const raw = event.dataTransfer.getData("application/x-note");
    if (!raw) return;
    const payload = JSON.parse(raw) as { kind: string; id: string };
    if (payload.kind === "example") commit({ type: "move-example", id: payload.id, ruleId: targetId });
    if (payload.kind === "rule") {
      const ids = map.rules.map((rule) => rule.id);
      const from = ids.indexOf(payload.id);
      const to = ids.indexOf(targetId);
      if (from < 0 || to < 0 || from === to) return;
      ids.splice(from, 1);
      ids.splice(to, 0, payload.id);
      commit({ type: "reorder-rules", ids });
    }
  }

  return (
    <div data-testid="examples-screen" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold leading-8">實例對照</h1>
          <div className="mt-1">
            <ScreenTip
              id="examples"
              summary="一次一則故事，大約 25 分鐘。"
              more="故事卡在上面，規則各自成欄，例子寫在所屬規則底下，還沒有答案的問題放在最下面。便利貼可以改、刪、拖；句子是自動對上的，不能在這裡改。規則太多時，通常代表故事太大。"
            />
          </div>
        </div>
        <div className="rounded-lg border border-[#DBDAF1] bg-white px-3 py-2">
          <p data-testid="em-clock" className="text-2xl font-semibold tabular-nums">{clock}</p>
          <button type="button" className="min-h-11 text-sm text-[#10069F]" onClick={() => { if (seconds === 0) setSeconds(MINUTES * 60); setRunning((value) => !value); }}>
            {running ? "暫停" : seconds === 0 ? "再來一輪" : "開始這一輪"}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {candidates.map((story) => (
          <Button key={story.id} type="button" size="sm" variant={story.id === map.userStoryId ? "default" : "outline"} onClick={() => { setStoryId(story.id); setRunning(false); setSeconds(MINUTES * 60); }}>
            {story.title}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <IconAction label="復原" onClick={undo} disabled={!canUndo}>
          <RotateCcw className="h-4 w-4" aria-hidden />
        </IconAction>
        <IconAction
          label="新增規則"
          onClick={() => {
            const id = `rule-${Date.now()}`;
            commit({ type: "add-rule", rule: { id, text: "新規則" } });
            setOpenRules((current) => [...current, id]);
            setFocusRule(id);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </IconAction>
        <IconAction label="新增問題" onClick={() => commit({ type: "add-question", question: { id: `q-${Date.now()}`, text: "還沒有答案的問題", tag: "OPEN" } })}>
          <HelpCircle className="h-4 w-4" aria-hidden />
        </IconAction>
        <Button type="button" size="sm" variant="secondary" onClick={() => commit(proposeNote(map, `agent-${Date.now()}`))}>請主持人提議</Button>
      </div>
      <div className="min-w-0 rounded-lg border border-[#DBDAF1] bg-[#F6F8F9] p-3 md:p-4" data-testid="example-board">
        <article className="rounded-md border border-[#DBDAF1] bg-white p-4">
          <input className="w-full bg-transparent text-base font-semibold leading-6" aria-label="故事卡" value={map.story} onFocus={snapshot} onChange={(event) => apply({ type: "edit-story", story: event.target.value, storyDetail: map.storyDetail })} />
          <textarea className="mt-2 w-full bg-transparent text-base leading-6" aria-label="故事說明" value={map.storyDetail} onFocus={snapshot} onChange={(event) => apply({ type: "edit-story", story: map.story, storyDetail: event.target.value })} />
          <div className="mt-2 flex flex-wrap gap-1">
            {map.sentenceIds.map((id) => (
              <Badge key={id} tone="neutral">{sentenceCaption(workshop, id)}</Badge>
            ))}
          </div>
        </article>
        {split ? (
          <div role="status" data-testid="split-proposal" className="mt-4 rounded-md border border-[#DBDAF1] bg-[#F6F5FC] p-3 text-base leading-6">
            <p>
              <span className="font-medium">主持人提議：</span>
              {split.question}
            </p>
            <p className="mt-1 text-sm leading-6 text-[#555464]">規則一多，通常代表故事太大。可以先記成問題，之後和產品負責人一起決定。</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  commit({
                    type: "ask-split",
                    question: { id: `q-split-${Date.now()}`, text: split.question, tag: "OPEN" },
                    atRules: keptRules(map).length,
                  })
                }
              >
                記成問題
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "decline-split", atRules: keptRules(map).length })}>
                先不拆
              </Button>
            </div>
          </div>
        ) : null}
        <div className="mt-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium leading-6 text-[#555464]">規則 {map.rules.length} 條</h2>
          <div className="flex gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpenRules(map.rules.map((rule) => rule.id))}>
              全部展開
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpenRules([])}>
              全部收起
            </Button>
          </div>
        </div>
        <div className="mt-2 grid min-w-0 items-start gap-2 lg:grid-cols-2">
          {map.rules.map((rule) => {
            const examples = map.examples.filter((example) => example.ruleId === rule.id);
            const open = openRules.includes(rule.id) || Boolean(rule.proposed);
            const bodyId = `rule-body-${rule.id}`;
            const number = numbers.get(rule.id);
            return (
            <section
              key={rule.id}
              data-testid="rule-card"
              data-state={open ? "open" : "closed"}
              aria-label={number ? `規則 ${number}` : "主持人提議的規則"}
              className={`min-w-0 rounded-md border ${rule.proposed ? "border-dashed border-[#10069F] bg-[#F6F5FC]" : "border-[#DBDAF1] bg-white"}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropRule(rule.id, event)}
            >
              {rule.proposed ? (
                <div
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm leading-6"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("application/x-note", JSON.stringify({ kind: "rule", id: rule.id }))}
                >
                  <span className="min-w-0 flex-1 truncate" data-testid="rule-title">{rule.text}</span>
                  <Badge tone="brand">主持人提議，請採用或不採用</Badge>
                  <Badge tone="success" className="shrink-0">{examples.length} 個例子</Badge>
                </div>
              ) : (
                <button
                  type="button"
                  className="flex min-h-11 w-full min-w-0 items-center gap-2 px-2 py-2 text-left text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#10069F] md:px-3"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("application/x-note", JSON.stringify({ kind: "rule", id: rule.id }))}
                  onClick={() => setOpenRules((current) => (current.includes(rule.id) ? current.filter((id) => id !== rule.id) : [...current, rule.id]))}
                >
                  <ChevronRight className={`h-4 w-4 shrink-0 text-[#10069F] transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
                  <span className="shrink-0 rounded bg-[#E9EBFA] px-1.5 text-xs font-medium text-[#10069F]" data-testid="rule-number">規則 {number}</span>
                  <span className="min-w-0 flex-1 truncate" data-testid="rule-title">{rule.text}</span>
                  <Badge tone="success" className="shrink-0">{examples.length} 個例子</Badge>
                </button>
              )}
              {open ? (
              <div id={bodyId} className="border-t border-[#DBDAF1] p-3">
              <div className="flex items-start gap-2">
                <textarea
                  className="min-h-16 flex-1 bg-transparent text-base leading-6"
                  aria-label="規則"
                  value={rule.text}
                  autoFocus={rule.id === focusRule}
                  onFocus={snapshot}
                  onChange={(event) => apply({ type: "edit-rule", id: rule.id, text: event.target.value })}
                />
                <IconAction label="刪除" onClick={() => commit({ type: "delete-rule", id: rule.id })}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </IconAction>
              </div>
              {rule.proposed ? (
                <div className="mt-2 flex gap-2">
                  <Button type="button" size="sm" onClick={() => commit({ type: "accept", id: rule.id })}>採用</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "reject", id: rule.id })}>不採用</Button>
                </div>
              ) : null}
              <div className="mt-2 space-y-2">
                {examples.map((example) => (
                  <article
                    key={example.id}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData("application/x-note", JSON.stringify({ kind: "example", id: example.id }))}
                    className={`rounded-md border p-3 text-base leading-6 ${example.proposed ? "border-dashed border-[#10069F] bg-[#F6F5FC]" : "border-[#DBDAF1] bg-[#F6F8F9]"}`}
                  >
                    <div className="flex justify-between gap-2">
                      <input className="min-h-11 flex-1 bg-transparent font-medium" aria-label="例子標題" value={example.title} onFocus={snapshot} onChange={(event) => apply({ type: "edit-example", id: example.id, patch: { title: event.target.value } })} />
                      <IconAction label="刪除" onClick={() => commit({ type: "delete-example", id: example.id })}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </IconAction>
                    </div>
                    <textarea className="mt-1 w-full bg-transparent text-base leading-6" aria-label="例子內容" value={example.prose} onFocus={snapshot} onChange={(event) => apply({ type: "edit-example", id: example.id, patch: { prose: event.target.value } })} />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {map.sentenceIds.map((id) => <Badge key={id}>{sentenceCaption(workshop, id)}</Badge>)}
                      <button type="button" className="min-h-11 text-sm text-[#10069F]" onClick={() => commit({ type: "agree-example", id: example.id, agreed: !example.agreed })}>
                        {example.agreed ? "已同意" : "標成已同意"}
                      </button>
                      {example.proposed ? (
                        <>
                          <Button type="button" size="sm" onClick={() => commit({ type: "accept", id: example.id })}>採用</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "reject", id: example.id })}>不採用</Button>
                        </>
                      ) : null}
                    </div>
                  </article>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    commit({
                      type: "add-example",
                      example: {
                        id: `ex-${Date.now()}`,
                        ruleId: rule.id,
                        title: "新例子",
                        prose: "寫一個具體的例子。",
                        given: ["一個具體的前提"],
                        when: "做這件事",
                        then: [],
                      },
                    })
                  }
                >
                  在這條規則下加例子
                </Button>
              </div>
              </div>
              ) : null}
            </section>
            );
          })}
        </div>
        <section className="mt-4">
          <h2 className="text-base font-semibold leading-6">還沒有答案的問題</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {map.questions.map((question) => (
              <article key={question.id} className={`rounded-md border p-3 text-base leading-6 ${question.proposed ? "border-dashed border-[#10069F] bg-[#F6F5FC]" : "border-[#DBDAF1] bg-white"}`}>
                <textarea className="w-full bg-transparent" aria-label="問題" value={question.text} onFocus={snapshot} onChange={(event) => apply({ type: "edit-question", id: question.id, text: event.target.value })} />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {question.tag === "OPEN" ? <Badge tone="danger">還沒有答案</Badge> : null}
                  {question.proposed ? <Badge tone="brand">主持人提議</Badge> : null}
                  <IconAction label="改成規則" onClick={() => commit({ type: "question-to-rule", id: question.id, ruleId: `rule-${question.id}` })}>
                    <Scale className="h-4 w-4" aria-hidden />
                  </IconAction>
                  <IconAction label="刪除" onClick={() => commit({ type: "delete-question", id: question.id })}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconAction>
                  {question.proposed ? <Button type="button" size="sm" onClick={() => commit({ type: "accept", id: question.id })}>採用</Button> : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className="rounded-lg border border-[#DBDAF1] bg-white p-4 text-base leading-6 text-[#555464]">
        <h2 className="text-sm font-medium text-[#2B2A3E]">這一輪不談</h2>
        <p>沒有決策點的故事留在地圖上。</p>
        <ul className="mt-2 columns-2">
          {others.map((story) => <li key={story.id}>{story.title}</li>)}
        </ul>
        <p className="mt-2 text-sm">這些句子會自動寫進給開發的檔案，不能在這裡刪掉。</p>
      </section>
    </div>
  );
}
