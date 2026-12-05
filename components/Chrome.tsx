"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWorkshops } from "@/components/workshop-context";

const views = [
  { id: "facilitate", label: "引導" },
  { id: "replay", label: "重述" },
  { id: "map", label: "故事地圖" },
  { id: "examples", label: "實例對照" },
  { id: "scenarios", label: "情境" },
  { id: "trace", label: "追溯" },
];

export function Chrome({
  workshopId,
  children,
}: {
  workshopId?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { workshops, reset } = useWorkshops();
  const current = workshops.find((workshop) => workshop.id === workshopId);

  return (
    <div className="min-h-screen">
      <header className="border-b border-[#e4d3b8] bg-[#fffaf3]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/" className="font-serif text-2xl text-[#2a2118]">
            說書桌
          </Link>
          <p className="text-sm text-[#6d6256]">把領域故事說給聽得懂的人，再一路帶到可以驗收的例子。</p>
          <div className="ml-auto flex items-center gap-2">
            {workshops.map((workshop) => (
              <Link
                key={workshop.id}
                href={`/w/${workshop.id}/facilitate`}
                className={`rounded-full px-3 py-1 text-sm ${
                  workshop.id === workshopId ? "bg-[#2a2118] text-[#fffaf3]" : "bg-[#f3e6d2] text-[#3d3328]"
                }`}
              >
                {workshop.title}
              </Link>
            ))}
            <button type="button" onClick={reset} className="text-sm text-[#6d6256] underline-offset-2 hover:underline">
              重設示範
            </button>
          </div>
        </div>
        {current ? (
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3" aria-label="工作坊步驟">
            {views.map((view, index) => {
              const href = `/w/${current.id}/${view.id}`;
              const active = pathname === href;
              return (
                <Link
                  key={view.id}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${
                    active ? "bg-[#9c4a24] text-white" : "text-[#3d3328] hover:bg-[#f6ecdf]"
                  }`}
                >
                  {index + 1}. {view.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
