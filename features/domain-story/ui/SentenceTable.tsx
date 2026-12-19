import { actorOf, objectOf, sentenceGloss } from "@/features/domain-story/domain/grammar";
import type { DomainStory } from "@/features/domain-story/domain/model";

export type PendingSentenceRow = {
  id: string;
  actorName: string;
  verb: string;
  objectName: string;
  receiverName?: string;
  natural: string;
};

export function SentenceTable({
  story,
  pending = [],
  selectedNumber = null,
  onSelect,
}: {
  story: DomainStory;
  pending?: PendingSentenceRow[];
  selectedNumber?: number | null;
  onSelect?: (number: number) => void;
}) {
  return (
    <div>
      <table className="w-full border-collapse text-left text-base leading-6 max-md:block">
        <caption className="mb-2 text-left text-sm leading-6 text-[#555464] max-md:block">句子表是依據。圖是從這張表畫出來的。</caption>
        <thead className="max-md:hidden">
          <tr className="border-b border-[#DBDAF1] text-[#555464]">
            <th className="py-2 pr-3 font-medium">編號</th>
            <th className="py-2 pr-3 font-medium">行為者</th>
            <th className="py-2 pr-3 font-medium">活動</th>
            <th className="py-2 pr-3 font-medium">工作物件</th>
            <th className="py-2 pr-3 font-medium">給／跟誰</th>
            <th className="py-2 font-medium">註記</th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {story.sentences.map((sentence) => {
            const work = objectOf(story, sentence.objectId);
            const extras = sentence.links
              .map((link) => `${link.preposition} ${objectOf(story, link.objectId)?.name ?? ""}`)
              .join("、");
            const receiver = sentence.receiverId ? actorOf(story, sentence.receiverId)?.name : "";
            const actor = actorOf(story, sentence.actorId)?.name;
            return (
              <tr
                key={sentence.id}
                data-sentence={sentence.id}
                aria-selected={selectedNumber === sentence.number}
                onClick={() => onSelect?.(sentence.number)}
                className={`border-b border-[#EFF2F4] max-md:mb-3 max-md:block max-md:rounded-md max-md:border max-md:border-[#DBDAF1] max-md:p-3 ${
                  selectedNumber === sentence.number ? "bg-[#E9EBFA]" : ""
                } ${onSelect ? "cursor-pointer" : ""}`}
              >
                <td className="py-2 pr-3 max-md:block max-md:py-0 max-md:text-sm max-md:text-[#555464]">
                  <span className="md:hidden">第 </span>
                  {sentence.number}
                  <span className="md:hidden"> 句</span>
                </td>
                <td className="py-2 pr-3 max-md:mt-1 max-md:block max-md:py-0">
                  <span className="rounded bg-[#E9EBFA] px-1.5 py-0.5 font-semibold text-[#10069F]">{actor}</span>
                </td>
                <td className="py-2 pr-3 max-md:mt-1 max-md:inline max-md:py-0">{sentence.verb}</td>
                <td className="py-2 pr-3 max-md:mt-1 max-md:inline max-md:py-0">
                  {" "}
                  {work?.name}
                  {extras ? `（${extras}）` : ""}
                </td>
                <td className="py-2 pr-3 max-md:mt-1 max-md:inline max-md:py-0">
                  {receiver ? ` ${sentence.receiverPrep ?? "給"} ${receiver}` : <span className="max-md:hidden">—</span>}
                </td>
                <td className="py-2 max-md:mt-1 max-md:block max-md:py-0 max-md:text-[#555464]">
                  {sentence.annotation ?? <span className="max-md:hidden">—</span>}
                  {sentence.emCandidate ? " 〔實例對照候選〕" : ""}
                </td>
              </tr>
            );
          })}
          {pending.map((sentence) => (
            <tr key={sentence.id} data-testid="pending-sentence" data-state="proposed" className="border-b border-[#EFF2F4] bg-[#F6F5FC] text-[#555464] max-md:mb-3 max-md:block max-md:rounded-md max-md:p-3">
              <td className="py-2 pr-3 max-md:hidden">—</td>
              <td className="py-2 pr-3 max-md:block max-md:py-0">
                <span className="rounded bg-[#E9EBFA] px-1.5 py-0.5 font-semibold text-[#10069F]">{sentence.actorName}</span>
              </td>
              <td className="py-2 pr-3 max-md:inline max-md:py-0">{sentence.verb}</td>
              <td className="py-2 pr-3 max-md:inline max-md:py-0"> {sentence.objectName}</td>
              <td className="py-2 pr-3 max-md:inline max-md:py-0">{sentence.receiverName ? ` 給 ${sentence.receiverName}` : <span className="max-md:hidden">—</span>}</td>
              <td className="py-2 max-md:mt-1 max-md:block max-md:py-0">{sentence.natural}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm leading-6 text-[#555464]">{story.sentences.map((sentence) => sentenceGloss(story, sentence)).join(" ／ ")}</p>
    </div>
  );
}
