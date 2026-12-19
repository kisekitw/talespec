import { expect, test, type Locator, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box, gap = 1) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

async function boxesOf(locator: Locator) {
  const boxes: { id: string; box: Box }[] = [];
  for (const item of await locator.all()) {
    const box = await item.boundingBox();
    if (!box) continue;
    const id = (await item.getAttribute("data-node")) ?? (await item.getAttribute("data-edge")) ?? (await item.getAttribute("data-label")) ?? (await item.getAttribute("data-number")) ?? (await item.getAttribute("data-group")) ?? "item";
    boxes.push({ id, box });
  }
  return boxes;
}

async function assertDiagramClean(page: Page) {
  const pictogram = page.getByTestId("pictogram");
  await expect(pictogram).toHaveAttribute("data-view", "diagram");
  await expect(page.getByTestId("diagram-canvas")).toBeVisible();
  await expect(page.getByTestId("diagram-node").first()).toBeVisible();

  const nodes = await boxesOf(page.getByTestId("diagram-node"));
  const notes = await boxesOf(page.getByTestId("diagram-note"));
  const labels = await boxesOf(page.getByTestId("diagram-edge-label"));
  const numbers = await boxesOf(page.getByTestId("diagram-number"));
  const drills = await boxesOf(page.getByTestId("diagram-drill"));
  const groups = await boxesOf(page.getByTestId("diagram-group"));
  const solids = [...nodes, ...notes];

  for (let i = 0; i < solids.length; i += 1) {
    for (let j = i + 1; j < solids.length; j += 1) {
      expect(overlaps(solids[i]!.box, solids[j]!.box), `${solids[i]!.id} overlaps ${solids[j]!.id}`).toBe(false);
    }
  }
  for (const label of [...labels, ...numbers, ...drills]) {
    for (const node of solids) {
      if (label.id && node.id && drills.includes(label) && node.box.x <= label.box.x && node.box.y <= label.box.y) continue;
      expect(overlaps(label.box, node.box, 0), `${label.id} overlaps ${node.id}`).toBe(false);
    }
  }
  for (let i = 0; i < labels.length; i += 1) {
    for (let j = i + 1; j < labels.length; j += 1) {
      expect(overlaps(labels[i]!.box, labels[j]!.box), `${labels[i]!.id} overlaps ${labels[j]!.id}`).toBe(false);
    }
  }

  const canvas = await page.getByTestId("diagram-canvas").boundingBox();
  expect(canvas).not.toBeNull();
  for (const item of [...solids, ...labels, ...numbers, ...drills, ...groups]) {
    expect(item.box.x, `${item.id} clipped left`).toBeGreaterThanOrEqual(canvas!.x - 2);
    expect(item.box.y, `${item.id} clipped top`).toBeGreaterThanOrEqual(canvas!.y - 2);
    expect(item.box.x + item.box.width, `${item.id} clipped right`).toBeLessThanOrEqual(canvas!.x + canvas!.width + 2);
    expect(item.box.y + item.box.height, `${item.id} clipped bottom`).toBeLessThanOrEqual(canvas!.y + canvas!.height + 2);
  }

  const crossings = await page.getByTestId("diagram-canvas").evaluate((svg) => {
    const nodes = [...svg.querySelectorAll("[data-testid='diagram-node'], [data-testid='diagram-note']")].map((node) => {
      const box = (node as SVGGElement).getBBox();
      return { id: node.getAttribute("data-node") ?? "", x: box.x, y: box.y, w: box.width, h: box.height };
    });
    const hits: string[] = [];
    for (const edge of svg.querySelectorAll("[data-testid='diagram-edge'] path")) {
      const path = edge as SVGPathElement;
      const length = path.getTotalLength();
      const owner = path.parentElement?.getAttribute("data-sentence") ?? "";
      for (let distance = 8; distance < length - 8; distance += 8) {
        const point = path.getPointAtLength(distance);
        for (const node of nodes) {
          if (point.x > node.x + 4 && point.x < node.x + node.w - 4 && point.y > node.y + 4 && point.y < node.y + node.h - 4) {
            hits.push(`${owner} through ${node.id}`);
          }
        }
      }
    }
    return hits;
  });
  expect(crossings, crossings.join("; ")).toEqual([]);

  const displaced = await page.getByTestId("diagram-canvas").evaluate((svg) => {
    const far: string[] = [];
    for (const edge of svg.querySelectorAll("[data-testid='diagram-edge']")) {
      const path = edge.querySelector("path") as SVGPathElement | null;
      const label = edge.querySelector("[data-testid='diagram-edge-label'] rect") as SVGRectElement | null;
      const badge = edge.querySelector("[data-testid='diagram-number'] circle") as SVGCircleElement | null;
      if (!path) continue;
      const length = path.getTotalLength();
      const near = (x: number, y: number) => {
        let best = Number.POSITIVE_INFINITY;
        for (let distance = 0; distance <= length; distance += 6) {
          const point = path.getPointAtLength(distance);
          best = Math.min(best, Math.hypot(point.x - x, point.y - y));
        }
        return best;
      };
      if (label) {
        const x = Number(label.getAttribute("x")) + Number(label.getAttribute("width")) / 2;
        const y = Number(label.getAttribute("y")) + Number(label.getAttribute("height")) / 2;
        if (near(x, y) > 48) far.push(label.parentElement?.getAttribute("data-label") ?? "label");
      }
      if (badge) {
        const x = Number(badge.getAttribute("cx"));
        const y = Number(badge.getAttribute("cy"));
        if (near(x, y) > 48) far.push(badge.parentElement?.getAttribute("data-number") ?? "number");
      }
    }
    return far;
  });
  expect(displaced, displaced.join("; ")).toEqual([]);
}

test("desktop domain story draws an ELK diagram without overlaps", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/w/metropolis/story");
  await expect(page.getByTestId("story-screen")).toBeVisible();
  await page.getByRole("button", { name: "選擇故事：去看電影", exact: true }).click();
  await assertDiagramClean(page);
  await page.getByRole("button", { name: "適合畫面" }).click();
  await assertDiagramClean(page);

  await page.getByTestId("diagram-number").filter({ hasText: "6" }).click();
  await expect(page.locator("tr[data-sentence='M1-6']")).toHaveAttribute("aria-selected", "true");
});

test("phone defaults to step cards and can open the full diagram", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/w/metropolis/story");
  await expect(page.getByTestId("story-screen")).toBeVisible();
  await page.getByRole("button", { name: "選擇故事：去看電影", exact: true }).click();

  const pictogram = page.getByTestId("pictogram");
  await expect(pictogram).toHaveAttribute("data-view", "cards");
  await expect(page.getByTestId("step-cards")).toBeVisible();
  await expect(page.getByTestId("step-card")).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  const first = page.getByTestId("step-card").nth(0);
  await expect(first).toContainText("買");
  await expect(first).toContainText("觀眾");
  await page.getByTestId("step-card").nth(5).click();
  await expect(page.getByTestId("step-card").nth(5)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("tr[data-sentence='M1-6']")).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "更細" }).click();
  await expect(page.getByRole("button", { name: "打開：售票，順利的一條路" })).toBeVisible();

  await page.getByRole("button", { name: "檢視全圖" }).click();
  await expect(pictogram).toHaveAttribute("data-view", "diagram");
  await expect(page.getByTestId("diagram-canvas")).toBeVisible();
  await expect(page.getByTestId("diagram-node").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
