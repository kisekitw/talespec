import { expect, test } from "@playwright/test";
import { downloadExport, openView, runDemoFacilitation } from "./support/workshop";

/**
 * The whole product path in demo mode:
 * facilitate → story map → example mapping → scenario → trace back to the sentence → export.
 */
test("a facilitator walks from the story to a traceable scenario", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();
  await page.getByRole("article").filter({ hasText: "電影院" }).getByRole("link", { name: "打開" }).click();
  await expect(page).toHaveURL(/\/w\/metropolis\/facilitate$/);

  await test.step("facilitate: the expert's sentences are drawn", async () => {
    await runDemoFacilitation(page, 4);
    await expect(page.getByTestId("phase-indicator")).toContainText("約定範圍");
    await expect(page.getByTestId("pictogram")).toBeVisible();
  });

  await test.step("story map: the facilitator offers three ways to start", async () => {
    await page.getByRole("button", { name: "用這則故事排地圖" }).click();
    await expect(page.getByTestId("map-progress")).toContainText("故事地圖");
    const chat = page.getByTestId("chat-log");
    await expect(chat).toContainText("一題一題問");
    await expect(chat).toContainText("貼上已知");
    await expect(chat).toContainText("先猜");
  });

  await test.step("story map screen: backbone left to right, not a Gantt chart", async () => {
    await openView(page, "故事地圖");
    await expect(page.getByTestId("map-screen")).toContainText("去看電影");
  });

  // Demo facilitation does not yet write its sentences back to the workshop (see AGENTS.md, Known gaps),
  // so the rest of the path continues on the car-rental demo, which carries a full example map.
  await page.goto("/w/alphorn/map");
  await expect(page.getByTestId("map-screen")).toContainText("步行骨架");
  await expect(page.getByTestId("map-screen")).toContainText("第二次釋出");

  await test.step("example mapping: one story at a time, with rules and examples", async () => {
    await openView(page, "實例對照");
    await expect(page.getByTestId("example-board")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "故事卡" })).not.toHaveValue("");
  });

  await test.step("scenario: concrete first, Gherkin on demand", async () => {
    await page.goto("/w/alphorn/scenarios?scenario=SC-midsize");
    await expect(page.getByTestId("scenario-prose")).toContainText("897.80");
    await expect(page.getByTestId("gherkin")).toHaveCount(0);
    await page.getByRole("button", { name: "打開 Gherkin" }).click();
    await expect(page.getByTestId("gherkin")).toBeVisible();
  });

  await test.step("trace: the scenario points back to its own sentence", async () => {
    const sentenceLink = page.getByTestId("scenario-screen").getByRole("link").filter({ hasText: /句/ }).first();
    await expect(sentenceLink).toHaveAttribute("href", /node=sentence:/);
    const href = await sentenceLink.getAttribute("href");
    const sentenceId = /node=sentence:([^&]+)/.exec(href ?? "")?.[1];
    expect(sentenceId, "scenario links to a sentence").toBeTruthy();
    await sentenceLink.click();
    await expect(page).toHaveURL(new RegExp(`/w/alphorn/trace\\?node=sentence:${sentenceId}`));
    const selected = page.locator("[data-testid='trace-node'][aria-pressed='true']");
    await expect(selected).toHaveCount(1);
    await expect(selected).toHaveAttribute("data-kind", "sentence");
    // The scenario we came from lights up as related to that sentence.
    await expect(
      page.locator("[data-testid='trace-node'][data-kind='scenario'][data-state='related']").filter({ hasText: "中型車合約的月付" }),
    ).toHaveCount(1);
  });

  await test.step("export: one click hands over every artifact, each traceable", async () => {
    await openView(page, "成果");
    const { fileName, files } = await downloadExport(page);
    expect(fileName).toMatch(/^talespec-alphorn-\d{8}\.zip$/);
    expect(Object.keys(files).sort()).toEqual(
      ["backlog.csv", "backlog.md", "features/alphorn.feature", "glossary.md", "planning.md", "summary.md", "trace.csv"].sort(),
    );
    expect(files["features/alphorn.feature"]).toContain("@A6-2");
    expect(files["trace.csv"]).toContain("SC-midsize");
  });
});
