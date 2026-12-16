"use client";

import { TalespecMark } from "@/shared/ui/TalespecMark";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import { cn } from "@/shared/ui/cn";
import {
  FileText,
  Package,
  GitBranch,
  LayoutGrid,
  Map,
  Menu,
  MessageSquare,
  Play,
  RotateCcw,
  Table2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const views = [
  { id: "sources", label: "需求資料", icon: FileText },
  { id: "facilitate", label: "引導", icon: MessageSquare },
  { id: "replay", label: "重述", icon: Play },
  { id: "map", label: "故事地圖", icon: Map },
  { id: "examples", label: "實例對照", icon: LayoutGrid },
  { id: "scenarios", label: "情境", icon: Table2 },
  { id: "trace", label: "追溯", icon: GitBranch },
  { id: "artifacts", label: "成果", icon: Package },
];

export function Chrome({ workshopId, children }: { workshopId?: string; children: ReactNode }) {
  const pathname = usePathname();
  const { workshops, reset, unsaved } = useWorkshops();
  const current = workshops.find((workshop) => workshop.id === workshopId) ?? workshops[0];
  const viewId = pathname.split("/").at(-1);
  const view = views.find((item) => item.id === viewId);
  const [navOpen, setNavOpen] = useState(false);
  const [navPath, setNavPath] = useState(pathname);
  if (pathname !== navPath) {
    setNavPath(pathname);
    setNavOpen(false);
  }

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      {navOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
          aria-label="關閉選單"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <aside
        className={cn(
          "w-60 shrink-0 flex-col border-r border-slate-200 bg-white",
          navOpen ? "flex max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40" : "hidden md:flex",
        )}
      >
        <Link href="/" className="flex items-center gap-2 border-b border-slate-200 px-4 py-4" onClick={() => setNavOpen(false)}>
          <TalespecMark className="h-8 w-8 shrink-0" />
          <span>
            <span className="block text-sm font-semibold leading-4">Talespec</span>
            <span className="text-xs text-slate-500">領域故事</span>
          </span>
        </Link>
        <nav id="workspace-nav" className="flex flex-1 flex-col gap-0.5 p-2" aria-label="工作區">
          {views.map((item) => {
            const href = current ? `/w/${current.id}/${item.id}` : "/";
            const active = pathname === href;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setNavOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 py-2 text-sm",
                  active ? "bg-blue-50 font-medium text-[#175CD3]" : "text-slate-700 hover:bg-slate-100",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-400">示範模式 · 不需金鑰</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 max-md:h-auto max-md:flex-wrap max-md:py-2">
          <button
            type="button"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-700 md:hidden"
            aria-label="選單"
            aria-expanded={navOpen}
            aria-controls="workspace-nav"
            onClick={() => setNavOpen((open) => !open)}
          >
            <Menu className="h-4 w-4" />
          </button>
          <nav className="flex min-w-0 items-center gap-1 text-sm text-slate-500 max-md:flex-1 max-md:overflow-hidden" aria-label="麵包屑">
            <Link href="/" className="hover:text-slate-800 max-md:shrink-0">Talespec</Link>
            {current ? (
              <>
                <span className="max-md:shrink-0">/</span>
                <span className="truncate text-slate-800 max-md:min-w-0">{current.title}</span>
              </>
            ) : null}
            {view ? (
              <>
                <span className="max-md:shrink-0">/</span>
                <span className="text-slate-800 max-md:shrink-0 max-md:whitespace-nowrap">{view.label}</span>
              </>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-2 max-md:ml-0 max-md:w-full max-md:min-w-0">
            <label className="text-xs text-slate-500 max-md:shrink-0 max-md:whitespace-nowrap" htmlFor="workspace">
              工作區
            </label>
            <select
              id="workspace"
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm max-md:min-w-0 max-md:flex-1"
              value={current?.id ?? ""}
              onChange={(event) => {
                const next = event.target.value;
                const target = view ? `/w/${next}/${view.id}` : `/w/${next}/facilitate`;
                window.location.assign(target);
              }}
            >
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.titleEn} · {workshop.title}
                </option>
              ))}
            </select>
            <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50 max-md:shrink-0 max-md:whitespace-nowrap">
              <RotateCcw className="h-3.5 w-3.5" />
              重設
            </button>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto p-6">
          {unsaved ? (
            <p role="alert" data-testid="unsaved-warning" className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              這個瀏覽器的儲存空間滿了，最近的修改還在畫面上，但重新整理就會不見。先移除用不到的需求資料，或清掉其他網站的資料。
            </p>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
