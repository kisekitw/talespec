import { expect, test } from "@playwright/test";

test.describe("scenarios", () => {
  test("shows the concrete case first and the Gherkin only on request", async ({ page }) => {
    await page.goto("/w/alphorn/scenarios?scenario=SC-midsize");
    await expect(page.getByTestId("scenario-prose")).toContainText("897.80");
    await expect(page.getByTestId("gherkin")).toHaveCount(0);
    await page.getByRole("button", { name: "打開 Gherkin" }).click();
    const gherkin = page.getByTestId("gherkin");
    await expect(gherkin).toBeVisible();
    await expect(gherkin).toContainText(/Scenario|情境/);
  });

  test("every sentence link opens the trace for that sentence", async ({ page }) => {
    await page.goto("/w/alphorn/scenarios?scenario=SC-midsize");
    const links = page.getByTestId("scenario-screen").getByRole("link").filter({ hasText: /句/ });
    await expect(links.first()).toBeVisible();
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", /^\/w\/alphorn\/trace\?node=sentence:[^&]+$/);
    }
  });
});
