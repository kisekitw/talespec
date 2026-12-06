import { describe, expect, it } from "vitest";
import { guideOpening, guideReply } from "@/features/facilitation/application/demo-host";
import {
  answerStoryMap,
  antiPatternHints,
  backboneActivities,
  openStoryMap,
} from "@/features/story-map/application/map-facilitation";
import { planWorkshop } from "@/features/story-map/domain/plan";
import { workshops } from "@/features/workshop/domain/catalog";

const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;
const leasing = workshops.find((workshop) => workshop.id === "alphorn")!;

describe("story map facilitation", () => {
  it("opens in one-question mode, offers three starts, and does not re-ask the story's scope", () => {
    const opened = openStoryMap(cinema);
    expect(opened.progress).toBe("故事地圖 3/5");
    expect(opened.say).toContain("一題一題問");
    expect(opened.say).toContain("貼上已知");
    expect(opened.say).toContain("先猜");
    expect(opened.say).toContain("不會再問");
    expect(opened.say).not.toContain("這張地圖涵蓋哪一段");
    expect(opened.suggestions).toHaveLength(4);
    expect(opened.suggestions[0]?.label).toContain("建議");
    expect(backboneActivities(cinema).map((activity) => activity.title)).toEqual([
      "拿出這一場的座位表",
      "尋找還有的位子",
      "把位子標成已售",
    ]);
  });

  it("asks one question at a time and keeps an answered backbone", () => {
    const opened = openStoryMap(leasing);
    const next = answerStoryMap(leasing, opened.session, opened.suggestions[0]!.label);
    expect(next.progress).toBe("故事地圖 4/5");
    expect(next.say).toContain("上下順序");
    expect(next.say).not.toContain("要沿用這條嗎");
    const again = answerStoryMap(leasing, next.session, "還剩幾題？");
    expect(again.session.question).toBe(4);
    expect(again.progress).toBe("故事地圖 4/5");
    expect(again.say).toContain("上下順序");
  });

  it("replays the previous question, and pause then resume recaps", () => {
    const opened = openStoryMap(cinema);
    const fourth = answerStoryMap(cinema, opened.session, "1. 就用這條骨幹");
    const back = answerStoryMap(cinema, fourth.session, "回到上一題");
    expect(back.progress).toBe("故事地圖 3/5");
    expect(back.suggestions.some((item) => item.label.includes("建議"))).toBe(true);
    const paused = answerStoryMap(cinema, fourth.session, "暫停");
    expect(paused.say).toContain("已記下");
    expect(paused.say).toContain("還沒問");
    const resumed = answerStoryMap(cinema, paused.session, "繼續");
    expect(resumed.progress).toBe("故事地圖 4/5");
    expect(resumed.say).toContain("已記下");
    expect(resumed.say).toContain("下一題");
  });

  it("reads a paste as known, assumed, missing, and conflicting without repeating users", () => {
    const opened = openStoryMap(cinema);
    const waiting = answerStoryMap(cinema, opened.session, "貼上已知");
    expect(waiting.say).toContain("貼上來");
    const read = answerStoryMap(cinema, waiting.session, "現在的做法先維持，將來要全部改成系統。拿出這一場的座位表可以。");
    expect(read.say).toContain("已知");
    expect(read.say).toContain("假設");
    expect(read.say).toContain("還缺");
    expect(read.say).toContain("互相矛盾");
    expect(read.say).not.toContain("這張地圖主要是誰在用");
  });

  it("labels every guessed part and ranks what to validate", () => {
    const opened = openStoryMap(leasing);
    const waiting = answerStoryMap(leasing, opened.session, "3");
    expect(waiting.say).toContain("一句話");
    const draft = answerStoryMap(leasing, waiting.session, "先讓客戶簽得下一份合約");
    expect(draft.say).toContain("假設");
    expect(draft.say).toContain("待驗證的假設");
    expect(draft.session.assumptions[0]?.impact).toBe("高");
    expect(draft.session.assumptions[0]?.text).toContain("選車");
    expect(draft.say).toContain("選車");
  });

  it("names three release lines and warns when the backbone looks like system layers", () => {
    const names = planWorkshop(leasing).slices.map((slice) => slice.name);
    expect(names).toEqual(["步行骨架", "第二次釋出", "第三次釋出"]);
    const weird = {
      ...cinema,
      map: { ...cinema.map, backbones: [{ ...cinema.map.backbones[0]!, title: "資料庫層" }] },
    };
    expect(antiPatternHints(weird).warnings.some((hint) => hint.includes("系統分層"))).toBe(true);
    expect(antiPatternHints(cinema).warnings).toEqual([]);
  });

  it("reaches the map session from the domain-story script without skipping the happy path", () => {
    const full = cinema.stories.find((story) => story.id === cinema.focusStoryId)!;
    let step = 0;
    let text = guideOpening(cinema.id).suggestions[0]!.label;
    let sawSentence = false;
    let entered = false;
    for (let i = 0; i < 30 && !entered; i += 1) {
      const reply = guideReply(cinema, step, text, full);
      expect(reply.held).toBe(false);
      if (reply.say.includes("第 4 句")) sawSentence = true;
      entered = reply.enterStoryMap;
      step = reply.step;
      text = reply.suggestions[0]?.label ?? text;
    }
    expect(sawSentence).toBe(true);
    expect(entered).toBe(true);
  });
});
