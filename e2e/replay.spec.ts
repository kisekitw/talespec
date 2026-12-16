import { expect, test } from "@playwright/test";

test("replay reads one sentence at a time and advances on confirmation", async ({ page }) => {
  await page.goto("/w/metropolis/replay?story=M2&n=4");
  const line = page.getByTestId("replay-line");
  await expect(line).toContainText("收銀員");
  await expect(page.getByRole("button", { name: "選擇故事：售票，順利的一條路", exact: true })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("button", { name: "故事大綱：售票，順利的一條路", exact: true })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("button", { name: "故事層級：售票，順利的一條路", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "對", exact: true }).click();
  await expect(line).toContainText("選定");
});
