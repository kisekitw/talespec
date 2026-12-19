import { expect, test } from "@playwright/test";
import { runDemoFacilitation } from "./support/workshop";

test.describe("facilitation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/w/metropolis/facilitate");
    await expect(page.getByTestId("facilitate-screen")).toBeVisible();
  });

  test("moves through the workshop phases in order", async ({ page }) => {
    await runDemoFacilitation(page, 4);
    const phases = page.getByTestId("phase-indicator");
    await expect(phases).toContainText("約定範圍");
    await expect(phases).toContainText("故事地圖");
  });

  test("writing helpers rewrite the draft and can be dismissed", async ({ page }) => {
    await runDemoFacilitation(page, 4);
    const input = page.getByLabel("跟主持人說");
    await page.getByRole("button", { name: "說白話" }).first().click();
    await page.getByRole("button", { name: "怎麼說比較好" }).click();
    await expect(input).toHaveValue(/接下來/);
    await page.getByRole("button", { name: "說深一點" }).click();
    await expect(page.getByTestId("sharpen-preview")).toContainText("具體例子");
    await page.getByRole("button", { name: "先不要" }).click();
    await expect(page.getByTestId("sharpen-preview")).toHaveCount(0);
  });

  test("voice without a microphone model inserts a labelled demo transcript", async ({ page }) => {
    await page.getByTestId("voice-mic").click();
    await expect(page.getByTestId("voice-time")).toBeVisible();
    await page.getByTestId("voice-stop").click();
    await expect(page.getByLabel("跟主持人說")).toHaveValue(/示範辨識/);
  });
});

test.describe("facilitator API in demo mode", () => {
  test("reports demo mode and refuses live facilitation", async ({ request }) => {
    const status = await request.get("/api/ai-status");
    expect(status.ok()).toBe(true);
    expect(await status.json()).toMatchObject({ mode: "demo" });

    const live = await request.post("/api/facilitate", {
      data: { workshopTitle: "w", storyTitle: "s", sentences: [], phase: "happy", messages: [] },
    });
    expect(live.status()).toBe(409);
    expect(await live.json()).toMatchObject({ mode: "demo" });
  });
});

test.describe("live facilitator (model replaced at the API)", () => {
  test("moves to the next phase only when the expert accepts the facilitator's offer", async ({ page }) => {
    const sentPhases: string[] = [];
    const sentMessages: { role: string; text: string }[][] = [];
    const replies = [
      { mode: "live", say: "範圍約好了：細的、現在的做法、先不畫軟體。可以進到主要情境了嗎？", proposals: [], advance: "happy" },
      {
        mode: "live",
        say: "第 1 句：收銀員賣票給客人。這是你們用的詞嗎？",
        proposals: [{ actorName: "收銀員", verb: "賣", objectName: "票", receiverName: "客人", natural: "收銀員賣票給客人。" }],
      },
    ];
    await page.route("**/api/ai-status", (route) => route.fulfill({ json: { mode: "live", provider: "test", note: "" } }));
    await page.route("**/api/facilitate", async (route) => {
      const body = route.request().postDataJSON() as { phase: string; messages: { role: string; text: string }[] };
      sentPhases.push(body.phase);
      sentMessages.push(body.messages);
      await route.fulfill({ json: replies[Math.min(sentPhases.length - 1, replies.length - 1)] });
    });
    await page.goto("/w/metropolis/facilitate");
    const liveToggle = page.getByLabel("改由模型主持");
    await expect(liveToggle).toBeEnabled();
    await liveToggle.check();

    const input = page.getByLabel("跟主持人說");
    const current = page.getByTestId("phase-indicator").locator('[aria-current="step"]');
    await input.fill("細的、現在的做法，先不畫軟體。");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    await expect(page.getByTestId("chat-log")).toContainText("可以進到主要情境了嗎");
    await expect(current).toContainText("約定範圍");

    const offer = page.getByTestId("advance-phase");
    await expect(offer).toHaveText("進入下一階段：主要情境");
    await offer.click();
    await expect(current).toContainText("主要情境");
    await expect(offer).toHaveCount(0);

    await input.fill("我是收銀員，客人來了我就賣票給他。");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    await expect(page.getByTestId("chat-log")).toContainText("第 1 句：收銀員賣票給客人");
    expect(sentPhases).toEqual(["scope", "happy"]);
    // A new session starts from the facilitator's opening and the expert's own words, never the sample's old transcript.
    expect(sentMessages[0]!.map((message) => message.role)).toEqual(["assistant", "user"]);
    expect(sentMessages[0]![1]!.text).toBe("細的、現在的做法，先不畫軟體。");
    expect(JSON.stringify(sentMessages[0])).not.toContain("座位表");
    await expect(offer).toHaveCount(0);
    await expect(page.getByTestId("sentence-proposal")).toHaveAttribute("data-state", "proposed");
    await expect(page.getByTestId("pictogram")).not.toContainText("賣票給客人");
  });

  test("a short reply accepts the latest sentence and a qualified reply does not", async ({ page }) => {
    const ticket = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };
    let calls = 0;
    await page.route("**/api/ai-status", (route) => route.fulfill({ json: { mode: "live", provider: "test", note: "" } }));
    await page.route("**/api/facilitate", (route) => {
      calls += 1;
      return route.fulfill({
        json:
          calls === 1
            ? { mode: "live", say: "第 1 句：收銀員印出電影票。這樣對嗎？可以進主要情境嗎？", proposals: [ticket], advance: "happy" }
            : { mode: "live", say: "好。", proposals: [] },
      });
    });
    await page.goto("/w/metropolis/facilitate");
    await page.getByLabel("改由模型主持").check();
    const input = page.getByLabel("跟主持人說");
    const current = page.getByTestId("phase-indicator").locator('[aria-current="step"]');
    await input.fill("客人來買票。");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    const pending = page.getByTestId("sentence-proposal");
    await expect(pending).toHaveAttribute("data-state", "proposed");
    await expect(pending.getByRole("button", { name: ticket.natural })).toHaveClass(/text-\[#555464\]/);
    await expect(page.getByRole("button", { name: "全部畫上" })).toHaveCount(0);
    await expect(page.getByTestId("pictogram")).not.toContainText("印出");

    await input.fill("對，但是不要");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    await expect(pending).toHaveCount(1);
    await expect(page.getByTestId("pictogram")).not.toContainText("印出");

    await input.fill("好");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    await expect(current).toContainText("約定範圍");
    await expect(page.getByTestId("advance-phase")).toHaveCount(0);
    await expect(pending).toHaveCount(0);
    await expect(page.getByTestId("pictogram")).toContainText("印出");
  });

  test("the expert can dismiss, edit, and draw every pending sentence", async ({ page }) => {
    const ticket = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };
    const seat = { actorName: "收銀員", verb: "尋找", objectName: "空位", natural: "收銀員尋找空位。" };
    const hand = { actorName: "收銀員", verb: "交給", objectName: "電影票", natural: "收銀員把電影票交給觀眾。" };
    const replies = [
      { say: "先記印票。", proposals: [ticket] },
      { say: "還有兩句。", proposals: [seat, hand] },
    ];
    let calls = 0;
    await page.route("**/api/ai-status", (route) => route.fulfill({ json: { mode: "live", provider: "test", note: "" } }));
    await page.route("**/api/facilitate", (route) => {
      const reply = replies[Math.min(calls, replies.length - 1)]!;
      calls += 1;
      return route.fulfill({ json: { mode: "live", ...reply } });
    });
    await page.goto("/w/metropolis/facilitate");
    await page.getByLabel("改由模型主持").check();
    const input = page.getByLabel("跟主持人說");
    await input.fill("開始。");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    await page.getByRole("button", { name: "先不畫" }).click();
    await expect(page.getByTestId("sentence-proposal")).toHaveCount(0);
    await expect(page.getByTestId("pictogram")).not.toContainText("印出");

    await input.fill("繼續。");
    await page.getByRole("button", { name: "送出", exact: true }).click();
    const rows = page.getByTestId("sentence-proposal");
    await expect(rows).toHaveCount(2);
    await expect(page.getByRole("button", { name: "全部畫上" })).toBeVisible();
    await rows.nth(0).getByRole("button", { name: seat.natural }).click();
    await page.getByLabel("修改這句").fill("如果有票就賣。");
    await rows.nth(0).getByRole("button", { name: "畫上這句" }).click();
    await expect(rows.nth(0)).toContainText("G5");
    await expect(page.getByTestId("pictogram")).not.toContainText("尋找");

    await page.getByLabel("修改這句").fill(seat.natural);
    await page.getByRole("button", { name: "全部畫上" }).click();
    await expect(page.getByTestId("sentence-proposal")).toHaveCount(0);
    await page.locator("summary").filter({ hasText: "句子表（依據）" }).click();
    const body = page.getByRole("table").getByRole("row");
    await expect(body.nth(1)).toContainText("尋找");
    await expect(body.nth(2)).toContainText("交給");
  });
});
