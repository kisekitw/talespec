import { expect, test } from "@playwright/test";

test.describe("example mapping", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/w/alphorn/examples?story=US-calc");
    await expect(page.getByTestId("example-board")).toBeVisible();
  });

  test("shows the story's rules with concrete examples", async ({ page }) => {
    await page.getByRole("button", { name: "開始這一輪" }).click();
    await expect(page.getByLabel("例子標題").first()).toHaveValue(/中型車/);
    await expect(page.getByLabel("例子內容").first()).toHaveValue(/897\.80/);
  });

  test("adding a rule can be undone", async ({ page }) => {
    // The US-calc board starts with two rules.
    const rules = page.getByRole("textbox", { name: "規則", exact: true });
    await expect(rules).toHaveCount(2);
    await page.getByRole("button", { name: "新增規則" }).click();
    await expect(rules).toHaveCount(3);
    await expect(rules.last()).toHaveValue("新規則");
    await page.getByRole("button", { name: "復原" }).click();
    await expect(rules).toHaveCount(2);
  });

  test("edits survive a reload", async ({ page }) => {
    const story = page.getByRole("textbox", { name: "故事卡" });
    await story.fill("改過的故事卡");
    await expect(story).toHaveValue("改過的故事卡");
    await page.reload();
    await expect(page.getByRole("textbox", { name: "故事卡" })).toHaveValue("改過的故事卡");
  });
});
