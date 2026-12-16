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

export function SentenceTable({ story, pending = [] }: { story: DomainStory; pending?: PendingSentenceRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <caption className="mb-2 text-left text-slate-500">句子表是依據。圖是從這張表畫出來的。</caption>
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="py-2 pr-3 font-medium">編號</th>
            <th className="py-2 pr-3 font-medium">行為者</th>
            <th className="py-2 pr-3 font-medium">活動</th>
            <th className="py-2 pr-3 font-medium">工作物件</th>
            <th className="py-2 pr-3 font-medium">給／跟誰</th>
            <th className="py-2 font-medium">註記</th>
          </tr>
        </thead>
        <tbody>
          {story.sentences.map((sentence) => {
            const work = objectOf(story, sentence.objectId);
            const extras = sentence.links
              .map((link) => `${link.preposition} ${objectOf(story, link.objectId)?.name ?? ""}`)
              .join("、");
            const receiver = sentence.receiverId ? actorOf(story, sentence.receiverId)?.name : "";
            return (
              <tr key={sentence.id} className="border-b border-slate-100">
                <td className="py-2 pr-3">{sentence.number}</td>
                <td className="py-2 pr-3">{actorOf(story, sentence.actorId)?.name}</td>
                <td className="py-2 pr-3">{sentence.verb}</td>
                <td className="py-2 pr-3">
                  {work?.name}
                  {extras ? `（${extras}）` : ""}
                </td>
                <td className="py-2 pr-3">{receiver ? `${sentence.receiverPrep ?? "給"} ${receiver}` : "—"}</td>
                <td className="py-2">
                  {sentence.annotation ?? "—"}
                  {sentence.emCandidate ? " 〔實例對照候選〕" : ""}
                </td>
              </tr>
            );
          })}
          {pending.map((sentence) => (
            <tr key={sentence.id} data-testid="pending-sentence" data-state="proposed" className="border-b border-slate-100 text-slate-400">
              <td className="py-2 pr-3">—</td>
              <td className="py-2 pr-3">{sentence.actorName}</td>
              <td className="py-2 pr-3">{sentence.verb}</td>
              <td className="py-2 pr-3">{sentence.objectName}</td>
              <td className="py-2 pr-3">{sentence.receiverName ? `給 ${sentence.receiverName}` : "—"}</td>
              <td className="py-2">{sentence.natural}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-slate-500">{story.sentences.map((sentence) => sentenceGloss(story, sentence)).join(" ／ ")}</p>
    </div>
  );
}
