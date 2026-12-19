"use client";

import { exportArtifacts } from "@/features/artifacts/application/export-artifacts";
import { buildArtifacts, openItems } from "@/features/artifacts/domain/documents";
import { useArtifactServices } from "@/features/artifacts/ui/artifact-services";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { Button } from "@/shared/ui/button";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";

function download(fileName: string, data: Uint8Array | string, type: string) {
  const blob = new Blob([typeof data === "string" ? data : data.slice().buffer], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function mediaType(path: string): string {
  if (path.endsWith(".csv")) return "text/csv;charset=utf-8";
  if (path.endsWith(".md")) return "text/markdown;charset=utf-8";
  return "text/plain;charset=utf-8";
}

export function ArtifactsScreen({ workshop }: { workshop: Workshop }) {
  const services = useArtifactServices();
  const files = useMemo(() => buildArtifacts(workshop, services.now()), [workshop, services]);
  const open = useMemo(() => openItems(workshop), [workshop]);
  const [shown, setShown] = useState(files[0]!.path);
  const current = files.find((file) => file.path === shown) ?? files[0]!;

  return (
    <div data-testid="artifacts-screen" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold leading-8">成果</h1>
          <div className="mt-1">
            <ScreenTip
              id="artifacts"
              summary="工作坊結束時，一次下載全部成果；每一項都標著它從哪一句來。"
              more="內容都從句子表推出，改了句子、地圖或實例對照，這裡會跟著變。規劃文件給會議貼上。CSV 可以直接用試算表打開，或匯入議題追蹤工具。"
            />
          </div>
        </div>
        <Button
          type="button"
          title="下載全部（.zip）"
          onClick={() => {
            const result = exportArtifacts(workshop, services);
            download(result.fileName, result.bytes, "application/zip");
          }}
        >
          <Download className="mr-1 h-4 w-4" aria-hidden />
          下載全部（.zip）
        </Button>
      </div>

      {open.length ? (
        <section role="status" data-testid="open-items" className="rounded-md border border-[#DBDAF1] bg-[#F6F5FC] px-4 py-3 text-base leading-6 text-[#2B2A3E]">
          <p className="font-medium">還有 {open.length} 件事沒有決定，成果裡會標成待確認：</p>
          <ul className="mt-1 list-disc pl-5">
            {open.slice(0, 5).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {open.length > 5 ? <p className="mt-1 text-sm">其餘 {open.length - 5} 件列在摘要的「還沒決定的事」。</p> : null}
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <nav aria-label="成果檔案" className="space-y-1">
          {files.map((file) => (
            <button
              key={file.path}
              type="button"
              aria-current={file.path === current.path ? "true" : undefined}
              data-testid="artifact-file"
              onClick={() => setShown(file.path)}
              className={`block min-h-11 w-full rounded-md px-3 py-2 text-left text-base leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10069F] ${
                file.path === current.path ? "bg-[#E9EBFA] font-semibold text-[#10069F]" : "hover:bg-[#EFF2F4]"
              }`}
            >
              <span className="block font-medium">{file.title}</span>
              <span className="block text-sm text-[#555464]">{file.path}</span>
            </button>
          ))}
        </nav>
        <section aria-label={current.title} className="min-w-0 rounded-lg border border-[#DBDAF1] bg-white">
          <header className="flex items-center justify-between gap-2 border-b border-[#DBDAF1] px-4 py-2">
            <h2 className="text-sm font-medium leading-6">{current.title}</h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => download(current.path.split("/").pop()!, current.content, mediaType(current.path))}
            >
              只下載這一份
            </Button>
          </header>
          <pre data-testid="artifact-preview" className="max-h-[60vh] overflow-auto whitespace-pre-wrap p-4 text-sm leading-6">
            {current.content.replace(/^﻿/, "")}
          </pre>
        </section>
      </div>
    </div>
  );
}
