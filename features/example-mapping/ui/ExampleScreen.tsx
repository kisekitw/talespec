"use client";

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
import { sentenceCaption } from "@/features/domain-story/domain/hierarchy";
import { emCandidateStories } from "@/features/story-map/domain/plan";
import type { ExampleMap } from "@/features/example-mapping/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type DragEvent } from "react";

const MINUTES = 25;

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

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((current) => (current <= 1 ? (setRunning(false), 0) : current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!map) return <p className="text-sm text-slate-500">這場沒有標成實例對照候選的故事。</p>;

  const others = workshop.map.backbones
    .flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))
    .filter((story) => !story.emCandidate);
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
    if (undone.present === map) return;
    setHistories((current) => ({ ...current, [map.id]: undone.past }));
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
          <h1 className="text-xl font-semibold">實例對照</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">一次一則故事，大約 25 分鐘。便利貼可以改、刪、拖。句子是自動對上的，不能在這裡改。</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          <p data-testid="em-clock" className="text-2xl font-semibold tabular-nums">{clock}</p>
          <button type="button" className="text-xs text-[#175CD3]" onClick={() => { if (seconds === 0) setSeconds(MINUTES * 60); setRunning((value) => !value); }}>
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
        <Button type="button" size="sm" variant="outline" onClick={undo} disabled={(histories[map.id] ?? []).length === 0}>復原</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "add-rule", rule: { id: `rule-${Date.now()}`, text: "新規則" } })}>新增規則</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "add-question", question: { id: `q-${Date.now()}`, text: "還沒有答案的問題", tag: "OPEN" } })}>新增問題</Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => commit(proposeNote(map, `agent-${Date.now()}`))}>請主持人提議</Button>
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-100 p-4" data-testid="example-board">
        <article className="rounded-md border border-amber-300 bg-amber-100 p-4">
          <input className="w-full bg-transparent text-base font-semibold" aria-label="故事卡" value={map.story} onFocus={snapshot} onChange={(event) => apply({ type: "edit-story", story: event.target.value, storyDetail: map.storyDetail })} />
          <textarea className="mt-2 w-full bg-transparent text-sm" aria-label="故事說明" value={map.storyDetail} onFocus={snapshot} onChange={(event) => apply({ type: "edit-story", story: map.story, storyDetail: event.target.value })} />
          <div className="mt-2 flex flex-wrap gap-1">
            {map.sentenceIds.map((id) => (
              <Badge key={id} tone="neutral">{sentenceCaption(workshop, id)}</Badge>
            ))}
          </div>
        </article>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {map.rules.map((rule) => (
            <section
              key={rule.id}
              className={`rounded-md border p-3 ${rule.proposed ? "border-dashed border-blue-400 bg-blue-50" : "border-blue-200 bg-blue-100"}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropRule(rule.id, event)}
            >
              <div className="flex items-start gap-2" draggable onDragStart={(event) => event.dataTransfer.setData("application/x-note", JSON.stringify({ kind: "rule", id: rule.id }))}>
                <textarea className="min-h-16 flex-1 bg-transparent text-sm" aria-label="規則" value={rule.text} onFocus={snapshot} onChange={(event) => apply({ type: "edit-rule", id: rule.id, text: event.target.value })} />
                <button type="button" className="text-xs text-slate-500" onClick={() => commit({ type: "delete-rule", id: rule.id })}>刪除</button>
              </div>
              {rule.proposed ? (
                <div className="mt-2 flex gap-2">
                  <Badge tone="brand">主持人提議</Badge>
                  <Button type="button" size="sm" onClick={() => commit({ type: "accept", id: rule.id })}>採用</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "reject", id: rule.id })}>不採用</Button>
                </div>
              ) : null}
              <div className="mt-2 space-y-2">
                {map.examples.filter((example) => example.ruleId === rule.id).map((example) => (
                  <article
                    key={example.id}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData("application/x-note", JSON.stringify({ kind: "example", id: example.id }))}
                    className={`rounded-md border p-3 text-sm ${example.proposed ? "border-dashed border-emerald-500 bg-emerald-50" : "border-emerald-300 bg-emerald-100"}`}
                  >
                    <div className="flex justify-between gap-2">
                      <input className="flex-1 bg-transparent font-medium" aria-label="例子標題" value={example.title} onFocus={snapshot} onChange={(event) => apply({ type: "edit-example", id: example.id, patch: { title: event.target.value } })} />
                      <button type="button" className="text-xs text-slate-500" onClick={() => commit({ type: "delete-example", id: example.id })}>刪除</button>
                    </div>
                    <textarea className="mt-1 w-full bg-transparent" aria-label="例子內容" value={example.prose} onFocus={snapshot} onChange={(event) => apply({ type: "edit-example", id: example.id, patch: { prose: event.target.value } })} />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {map.sentenceIds.map((id) => <Badge key={id}>{sentenceCaption(workshop, id)}</Badge>)}
                      <button type="button" className="text-xs text-[#175CD3]" onClick={() => commit({ type: "agree-example", id: example.id, agreed: !example.agreed })}>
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
            </section>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {map.questions.map((question) => (
            <article key={question.id} className={`rounded-md border p-3 text-sm ${question.proposed ? "border-dashed border-red-400 bg-red-50" : "border-red-200 bg-red-100"}`}>
              <textarea className="w-full bg-transparent" aria-label="問題" value={question.text} onFocus={snapshot} onChange={(event) => apply({ type: "edit-question", id: question.id, text: event.target.value })} />
              <div className="mt-2 flex flex-wrap gap-2">
                {question.tag === "OPEN" ? <Badge tone="danger">還沒有答案</Badge> : null}
                {question.proposed ? <Badge tone="brand">主持人提議</Badge> : null}
                <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "question-to-rule", id: question.id, ruleId: `rule-${question.id}` })}>改成規則</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => commit({ type: "delete-question", id: question.id })}>刪除</Button>
                {question.proposed ? <Button type="button" size="sm" onClick={() => commit({ type: "accept", id: question.id })}>採用</Button> : null}
              </div>
            </article>
          ))}
        </div>
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <h2 className="text-sm font-medium text-slate-900">這一輪不談</h2>
        <p>沒有決策點的故事留在地圖上。</p>
        <ul className="mt-2 columns-2">
          {others.map((story) => <li key={story.id}>{story.title}</li>)}
        </ul>
        <p className="mt-2 text-xs">這些句子會自動寫進給開發的檔案，不能在這裡刪掉。</p>
      </section>
    </div>
  );
}
