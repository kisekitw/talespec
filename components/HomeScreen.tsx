import { workshops } from "@/lib/domain/workshops";
import Link from "next/link";

export function HomeScreen() {
  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <p className="text-sm text-[#9c4a24]">領域故事工作臺</p>
        <h1 className="mt-2 font-serif text-5xl leading-tight text-[#2a2118]">把故事畫在桌上，不要畫成工程圖。</h1>
        <p className="mt-4 text-lg leading-8 text-[#4d453c]">
          跟客戶討論時，Mermaid 不好指著講，Egon.io 又不好操作，Given／When／Then 業務也看不進去。這裡從一句領域故事開始：畫出來、重述、排成故事地圖、只把有決策的故事送進實例對照，再寫成看得懂的例子。
        </p>
      </section>
      <ol className="grid gap-3 md:grid-cols-3">
        {[
          ["1", "說", "主持人聽故事，一句一句畫上行為者、工作物件和編號箭頭。"],
          ["2", "對", "從頭重述。領域專家只要回答：這樣對嗎？"],
          ["3", "切", "句子變成故事地圖。步行骨架先走完一筆，規則才進實例對照。"],
        ].map(([index, title, body]) => (
          <li key={index} className="rounded-[28px] border border-[#e4d3b8] bg-[#fffaf3] p-5">
            <p className="font-serif text-3xl text-[#9c4a24]">{title}</p>
            <p className="mt-2 text-sm leading-6 text-[#4d453c]">{body}</p>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 md:grid-cols-2">
        {workshops.map((workshop) => (
          <article key={workshop.id} className="rounded-[28px] border border-[#e4d3b8] bg-[#fffaf3] p-5">
            <p className="text-sm text-[#6d6256]">{workshop.titleEn}</p>
            <h2 className="font-serif text-3xl">{workshop.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#4d453c]">{workshop.blurb}</p>
            <Link href={`/w/${workshop.id}/facilitate`} className="mt-4 inline-block rounded-full bg-[#9c4a24] px-4 py-2 text-sm text-white">
              打開這場
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
