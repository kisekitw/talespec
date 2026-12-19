import { expect, test } from "@playwright/test";

const node = (page: import("@playwright/test").Page, state: string) =>
  page.locator(`[data-testid='trace-node'][data-state='${state}']`);

test.describe("trace", () => {
  test("selects the sentence in the URL and lights up what depends on it", async ({ page }) => {
    // M2-3 is not the default selection, so this fails if the screen ignores the URL.
    await page.goto("/w/metropolis/trace?node=sentence:M2-3");
    await expect(node(page, "selected")).toHaveCount(1);
    await expect(node(page, "selected")).toContainText("第 3 句");
    await expect(node(page, "related").and(page.locator("[data-kind='story']")).first()).toBeVisible();
    await expect(node(page, "dim").first()).toBeVisible();
  });

  test("clicking a card moves the selection and updates the URL", async ({ page }) => {
    await page.goto("/w/metropolis/trace?node=sentence:M2-6");
    const scenario = page.locator("[data-testid='trace-node'][data-kind='scenario']").filter({ hasText: "想買 3 張，只剩 2 席" });
    await scenario.click();
    await expect(page).toHaveURL(/node=scenario%3A|node=scenario:/);
    await expect(scenario).toHaveAttribute("aria-pressed", "true");
    await expect(node(page, "selected")).toHaveCount(1);
  });

  test("an unknown node selects nothing", async ({ page }) => {
    await page.goto("/w/metropolis/trace?node=sentence:does-not-exist");
    await expect(page.getByTestId("trace-screen")).toBeVisible();
    await expect(node(page, "selected")).toHaveCount(0);
  });
});
