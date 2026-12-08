"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { IMPORT_PROBLEM_COPY, SourceImportError } from "@/features/requirement-sources/application/import-source";
import {
  dismissPassage,
  linkPassage,
  removeSource,
  restorePassage,
  reviewPassages,
  sourcesOf,
  unlinkPassage,
  addSource,
  type PassageReview,
} from "@/features/requirement-sources/domain/review";
import { useSourceImporter } from "@/features/requirement-sources/ui/source-services";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type SentenceOption = { id: string; label: string };

function sentenceOptions(workshop: Workshop): SentenceOption[] {
  return workshop.stories.flatMap((story) =>
    story.sentences.map((sentence) => ({
      id: sentence.id,
      label: `${story.title} 第 ${sentence.number} 句：${sentence.natural}`,
    })),
  );
}

export function SourcesScreen({ workshop }: { workshop: Workshop }) {
  const { updateWorkshop } = useWorkshops();
  const importFile = useSourceImporter();
  const params = useSearchParams();
  const focusPassage = params.get("passage");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const sources = sourcesOf(workshop);
  const reviews = useMemo(() => reviewPassages(workshop), [workshop]);
  const options = useMemo(() => sentenceOptions(workshop), [workshop]);

  useEffect(() => {
    if (focusPassage) document.getElementById(`passage-${focusPassage}`)?.scrollIntoView({ block: "center" });
  }, [focusPassage]);

  const change = (recipe: (item: Workshop) => Workshop) => updateWorkshop(workshop.id, recipe);
  /** Keep keyboard focus on the passage the person just decided about. */
  const decide = (passageId: string, recipe: (item: Workshop) => Workshop) => {
    change(recipe);
    requestAnimationFrame(() => document.getElementById(`passage-${passageId}`)?.focus());
  };

  async function upload(file: File) {
    setError("");
    setBusy(true);
    try {
      const source = await importFile({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }, sources);
      change((item) => addSource(item, source));
    } catch (problem) {
      setError(problem instanceof SourceImportError ? IMPORT_PROBLEM_COPY[problem.problem] : IMPORT_PROBLEM_COPY.unreadable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="sources-screen" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">需求資料</h1>
          <div className="mt-1">
            <ScreenTip
              id="sources"
              summary="上傳你們已經有的需求文件。主持人會猜每一段在講哪一句，你確認了才會連起來。"
              more="收 Markdown（.md）和 PowerPoint（.pptx）。文件裡的內容只是線索，要問過領域專家才算數。"
            />
          </div>
        </div>
        <label
          className={`inline-flex h-9 cursor-pointer items-center rounded-md bg-[#1570EF] px-3 text-sm font-medium text-white hover:bg-[#175CD3] focus-within:ring-2 focus-within:ring-[#1570EF] focus-within:ring-offset-2 ${busy ? "pointer-events-none opacity-50" : ""}`}
        >
          {busy ? "正在讀取…" : "上傳需求資料"}
          <input
            type="file"
            className="sr-only"
            accept=".md,.markdown,.pptx"
            aria-label="上傳需求資料"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" data-testid="source-error" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {sources.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          還沒有需求資料。可以上傳 Markdown（.md）或 PowerPoint（.pptx）。
        </p>
      ) : null}

      {sources.map((source) => {
        const own = reviews.filter((review) => review.source.id === source.id);
        const linked = own.filter((review) => review.status === "linked").length;
        return (
          <section key={source.id} data-testid="source" aria-label={source.name} className="rounded-lg border border-slate-200 bg-white">
            <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
              <h2 className="font-semibold">{source.name}</h2>
              <Badge tone="brand">{source.kind === "slides" ? "簡報" : "Markdown"}</Badge>
              <span className="text-xs text-slate-500" data-testid="source-progress">
                {own.length} 段，已對應 {linked} 段
              </span>
              <span className="flex-1" />
              {confirmRemove === source.id ? (
                <>
                  <span className="text-xs text-slate-600">移除後，這份資料和句子的對應也會一起拿掉。</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => setConfirmRemove(null)}>
                    先不要
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setConfirmRemove(null);
                      change((item) => removeSource(item, source.id));
                    }}
                  >
                    確定移除
                  </Button>
                </>
              ) : (
                <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmRemove(source.id)}>
                  移除
                </Button>
              )}
            </header>
            {source.truncatedFrom ? (
              <p role="status" data-testid="source-truncated" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                這份檔案有 {source.truncatedFrom} 段，只收了前 {source.passages.length} 段。後面的內容請拆成另一份檔案上傳。
              </p>
            ) : null}
            <ol className="divide-y divide-slate-100">
              {own.map((review) => (
                <PassageRow
                  key={review.passage.id}
                  review={review}
                  options={options}
                  focused={review.passage.id === focusPassage}
                  onLink={(sentenceId) => decide(review.passage.id, (item) => linkPassage(item, review.passage.id, sentenceId))}
                  onUnlink={(sentenceId) => decide(review.passage.id, (item) => unlinkPassage(item, review.passage.id, sentenceId))}
                  onDismiss={() => decide(review.passage.id, (item) => dismissPassage(item, review.passage.id))}
                  onRestore={() => decide(review.passage.id, (item) => restorePassage(item, review.passage.id))}
                />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function PassageRow({
  review,
  options,
  focused,
  onLink,
  onUnlink,
  onDismiss,
  onRestore,
}: {
  review: PassageReview;
  options: SentenceOption[];
  focused: boolean;
  onLink: (sentenceId: string) => void;
  onUnlink: (sentenceId: string) => void;
  onDismiss: () => void;
  onRestore: () => void;
}) {
  const [choice, setChoice] = useState(review.suggestion?.sentenceId ?? "");
  useEffect(() => setChoice(review.suggestion?.sentenceId ?? ""), [review.suggestion?.sentenceId]);
  const labelOf = (id: string) => options.find((option) => option.id === id)?.label ?? id;
  const suggested = Boolean(review.suggestion && choice === review.suggestion.sentenceId);

  return (
    <li
      id={`passage-${review.passage.id}`}
      role="group"
      aria-label={review.label}
      tabIndex={-1}
      data-testid="passage"
      data-state={review.status}
      aria-current={focused ? "true" : undefined}
      className={`space-y-2 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1570EF] ${focused ? "bg-amber-50" : ""} ${review.status === "dismissed" ? "opacity-60" : ""}`}
    >
      <p className="text-xs text-slate-500">{review.label}</p>
      <p data-testid="passage-text" className="text-sm leading-6">{review.passage.text}</p>

      {review.status === "linked" ? (
        <ul className="flex flex-wrap gap-2">
          {review.linkedSentenceIds.map((id) => (
            <li key={id} data-testid="passage-link" className="flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
              已對應：{labelOf(id)}
              <button type="button" className="ml-1 underline" onClick={() => onUnlink(id)}>
                取消對應
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {review.status === "open" ? (
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="h-8 max-w-xl flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs"
            aria-label={`這一段在講哪一句（${review.label}）`}
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
          >
            <option value="">選一句…</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          {suggested ? (
            <Badge tone="warning" data-testid="passage-suggestion">
              主持人猜的，請確認
            </Badge>
          ) : null}
          <Button type="button" size="sm" disabled={!choice} onClick={() => onLink(choice)}>
            對應這一句
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
            跟故事無關
          </Button>
        </div>
      ) : null}

      {review.status === "dismissed" ? (
        <Button type="button" size="sm" variant="ghost" onClick={onRestore}>
          放回來
        </Button>
      ) : null}
    </li>
  );
}
