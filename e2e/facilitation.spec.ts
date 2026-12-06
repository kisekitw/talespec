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
