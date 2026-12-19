import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { workshops } from "@/features/workshop/domain/catalog";
import Link from "next/link";

export function HomeScreen() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold leading-8 tracking-tight">工作區</h1>
        <p className="mt-1 max-w-2xl text-base leading-6 text-[#555464]">
          句子表是依據。圖、故事地圖、實例對照和驗收例子都從句子來。沒有金鑰也能把示範走完。
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {workshops.map((workshop) => (
          <article key={workshop.id} className="rounded-lg border border-[#DBDAF1] bg-white p-5">
            <div className="flex items-center gap-2">
              <Badge tone="brand">{workshop.titleEn}</Badge>
              <Badge>示範</Badge>
            </div>
            <h2 className="mt-3 text-lg font-semibold leading-7">{workshop.title}</h2>
            <p className="mt-1 text-base leading-6 text-[#555464]">{workshop.blurb}</p>
            <Button asChild className="mt-4">
              <Link href={`/w/${workshop.id}/facilitate`}>打開</Link>
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}
