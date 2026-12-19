"use client";

import { TalespecMark } from "@/shared/ui/TalespecMark";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import { MapPreview } from "@/features/story-map/ui/MapPreview";
import { cn } from "@/shared/ui/cn";
import {
  BookOpen,
  FileText,
  GitBranch,
  LayoutGrid,
  Map,
  MessageSquare,
  MoreHorizontal,
  Package,
  PanelLeft,
  Play,
  RotateCcw,
  Table2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const primarySteps = [
  { id: "story", label: "領域故事", icon: BookOpen },
  { id: "map", label: "故事地圖", icon: Map },
  { id: "examples", label: "實例對照", icon: LayoutGrid },
  { id: "scenarios", label: "情境", icon: Table2 },
  { id: "artifacts", label: "成果", icon: Package },
] as const;

const supportingTools = [
  { id: "sources", label: "需求資料", icon: FileText },
  { id: "facilitate", label: "引導", icon: MessageSquare },
  { id: "replay", label: "重述", icon: Play },
  { id: "trace", label: "追溯", icon: GitBranch },
] as const;

const viewLabels: Record<string, string> = {
  story: "領域故事",
  sources: "需求資料",
  facilitate: "引導",
  replay: "重述",
  map: "故事地圖",
  examples: "實例對照",
  scenarios: "情境",
  trace: "追溯",
  artifacts: "成果",
};

export function Chrome({ workshopId, children }: { workshopId?: string; children: ReactNode }) {
  const pathname = usePathname();
  const { workshops, reset, unsaved } = useWorkshops();
  const current = workshops.find((workshop) => workshop.id === workshopId) ?? workshops[0];
  const viewId = pathname.split("/").at(-1) ?? "";
  const [panelOpen, setPanelOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [navPath, setNavPath] = useState(pathname);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);

  if (pathname !== navPath) {
    setNavPath(pathname);
    setPanelOpen(false);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!panelOpen && !menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPanelOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [menuOpen]);

  const workshopHref = (view: string) => (current ? `/w/${current.id}/${view}` : "/");

  return (
    <div className="flex h-screen flex-col bg-white text-[#2B2A3E]">
      <header className="relative z-50 shrink-0 bg-[#10069F] text-white">
        <div className="flex min-h-14 items-center gap-2 px-3 py-2 md:px-4">
          <Link
            href="/"
            title="回到工作區"
            aria-label="回到工作區"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <TalespecMark className="h-8 w-8" />
          </Link>
          <p className="min-w-0 flex-1 truncate text-base font-semibold leading-6">
            {current ? current.title : "工作區"}
          </p>
          <button
            type="button"
            title="輔助工具"
            aria-label="輔助工具"
            aria-expanded={panelOpen}
            aria-controls="support-panel"
            onClick={() => setPanelOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <PanelLeft className="h-5 w-5" aria-hidden />
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              title="更多"
              aria-label="更多"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </button>
            {menuOpen ? (
              <div
                id={menuId}
                role="menu"
                className="absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-md border border-[#DBDAF1] bg-white p-3 text-[#2B2A3E] shadow-lg"
              >
                <label className="block text-sm leading-6 text-[#555464]" htmlFor="workspace">
                  工作區
                </label>
                <select
                  id="workspace"
                  className="mt-1 h-11 w-full rounded-md border border-[#DBDAF1] bg-white px-2 text-base text-[#2B2A3E]"
                  value={current?.id ?? ""}
                  onChange={(event) => {
                    const next = event.target.value;
                    const target = viewLabels[viewId] ? `/w/${next}/${viewId}` : `/w/${next}/facilitate`;
                    window.location.assign(target);
                  }}
                >
                  {workshops.map((workshop) => (
                    <option key={workshop.id} value={workshop.id}>
                      {workshop.titleEn} · {workshop.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  role="menuitem"
                  title="重設示範"
                  aria-label="重設示範"
                  onClick={() => {
                    reset();
                    setMenuOpen(false);
                  }}
                  className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-[#DBDAF1] text-sm text-[#2B2A3E] hover:bg-[#EFF2F4]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden />
                  重設示範
                </button>
                <p className="mt-2 text-sm leading-6 text-[#555464]">示範模式 · 不需金鑰</p>
              </div>
            ) : null}
          </div>
        </div>
        <nav className="grid grid-cols-5 gap-1 px-2 pb-2 md:flex md:justify-center md:gap-2 md:px-4" aria-label="工作區">
          {primarySteps.map((item) => {
            const href = workshopHref(item.id);
            const active = pathname === href;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={href}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-center text-xs font-medium leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:flex-row md:gap-1.5 md:px-3 md:text-sm md:leading-6",
                  active ? "bg-white font-bold text-[#10069F]" : "text-[#D6DEFC] hover:bg-white/10",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <div className="flex min-h-0 flex-1">
        {panelOpen ? (
          <button
            type="button"
            className="fixed inset-x-0 bottom-0 top-28 z-30 bg-[#2B2A3E]/40 md:hidden"
            title="關閉輔助工具"
            aria-label="關閉輔助工具"
            onClick={() => setPanelOpen(false)}
          />
        ) : null}
        <aside
          id="support-panel"
          hidden={!panelOpen}
          className={cn(
            "w-72 shrink-0 flex-col overflow-auto border-r border-[#DBDAF1] bg-[#F6F8F9]",
            panelOpen ? "flex max-md:fixed max-md:bottom-0 max-md:left-0 max-md:top-28 max-md:z-40" : "hidden",
          )}
        >
          <div className="flex items-center justify-between border-b border-[#DBDAF1] px-4 py-3">
            <p className="text-sm font-semibold leading-6">輔助工具</p>
            <button
              type="button"
              title="關閉輔助工具"
              aria-label="關閉輔助工具"
              onClick={() => setPanelOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-[#EFF2F4]"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <nav className="flex flex-col gap-1 p-2" aria-label="輔助工具">
            {supportingTools.map((item) => {
              const href = workshopHref(item.id);
              const active = pathname === href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setPanelOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-md px-3 text-base leading-6",
                    active ? "bg-[#E9EBFA] font-semibold text-[#10069F]" : "text-[#2B2A3E] hover:bg-[#EFF2F4]",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {current ? <MapPreview workshop={current} onOpen={() => setPanelOpen(false)} /> : null}
        </aside>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto bg-white p-4 md:p-6">
          {unsaved ? (
            <p role="alert" data-testid="unsaved-warning" className="mb-4 rounded-md border border-[#DBDAF1] bg-[#F6F5FC] px-3 py-2 text-base leading-6 text-[#2B2A3E]">
              這個瀏覽器的儲存空間滿了，最近的修改還在畫面上，但重新整理就會不見。先移除用不到的需求資料，或清掉其他網站的資料。
            </p>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
