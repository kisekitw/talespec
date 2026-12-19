import { expect, test, type Page } from "@playwright/test";

type Box = { id: string; kind: string; x: number; y: number; w: number; h: number };

function overlaps(a: Box, b: Box, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function area(a: Box, b: Box) {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return w * h;
}

async function openCinemaStory(page: Page) {
  await page.goto("/w/metropolis/story");
  await expect(page.getByTestId("story-screen")).toBeVisible();
  await page.getByRole("button", { name: "選擇故事：去看電影", exact: true }).click();
  await expect(page.getByTestId("pictogram").locator("svg[role='img']")).toBeVisible();
  await expect(page.getByTestId("pictogram-node").first()).toBeVisible();
}

async function canvasBoxes(page: Page) {
  return page.evaluate(() => {
    const figure = document.querySelector("[data-testid='pictogram']");
    const svg = figure?.querySelector("svg[role='img']");
    if (!figure || !svg) throw new Error("pictogram svg missing");
    const canvas = svg.getBoundingClientRect();
    const items: { id: string; kind: string; x: number; y: number; w: number; h: number }[] = [];
    const take = (el: Element, kind: string, id: string) => {
      const box = el.getBoundingClientRect();
      if (box.width < 1 && box.height < 1) return;
      items.push({ id, kind, x: box.x, y: box.y, w: box.width, h: box.height });
    };

    svg.querySelectorAll("[data-testid='pictogram-node']").forEach((el, index) => {
      take(el, el.getAttribute("data-kind") ?? "node", el.getAttribute("data-node-id") ?? `node-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-highlight']").forEach((el, index) => {
      take(el, "highlight", `highlight-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-edge-label']").forEach((el, index) => {
      take(el, "edge-label", el.getAttribute("data-edge-id") ?? `label-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-number']").forEach((el, index) => {
      take(el, "number", el.getAttribute("data-edge-id") ?? `number-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-note']").forEach((el, index) => {
      take(el, "note", el.getAttribute("data-node-id") ?? `note-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-group']").forEach((el, index) => {
      take(el, "group", el.getAttribute("data-group-id") ?? `group-${index}`);
    });
    svg.querySelectorAll("[data-testid='pictogram-group-label']").forEach((el, index) => {
      take(el, "group-label", el.getAttribute("data-group-id") ?? `group-label-${index}`);
    });
    const edgeHits: { noteId: string; edgeId: string }[] = [];
    const notes = [...svg.querySelectorAll("[data-testid='pictogram-note']")];
    svg.querySelectorAll("[data-testid='pictogram-drill']").forEach((el, index) => {
      take(el, "drill", el.getAttribute("data-sentence-id") ?? `drill-${index}`);
    });
    const nodeHits: { nodeId: string; edgeId: string }[] = [];
    const nodeEls = [...svg.querySelectorAll("[data-testid='pictogram-node']")];
    svg.querySelectorAll("[data-testid='pictogram-edge']").forEach((el) => {
      const edgeId = el.getAttribute("data-edge-id") ?? "";
      if (edgeId.endsWith("-note") || !(el instanceof SVGGeometryElement)) return;
      const length = el.getTotalLength();
      const ctm = el.getScreenCTM();
      if (!ctm) return;
      const ends = new Set([el.getAttribute("data-from") ?? "", el.getAttribute("data-to") ?? ""]);
      for (const node of nodeEls) {
        const nodeId = node.getAttribute("data-node-id") ?? "";
        if (ends.has(nodeId)) continue;
        const box = node.getBoundingClientRect();
        for (let distance = 0; distance <= length; distance += 4) {
          const point = el.getPointAtLength(distance);
          const screen = new DOMPoint(point.x, point.y).matrixTransform(ctm);
          if (screen.x >= box.x + 2 && screen.x <= box.x + box.width - 2 && screen.y >= box.y + 2 && screen.y <= box.y + box.height - 2) {
            nodeHits.push({ nodeId, edgeId });
            break;
          }
        }
      }
      for (const note of notes) {
        const box = note.getBoundingClientRect();
        let hit = false;
        for (let distance = 0; distance <= length; distance += 4) {
          const point = el.getPointAtLength(distance);
          const screen = new DOMPoint(point.x, point.y).matrixTransform(ctm);
          if (screen.x >= box.x + 2 && screen.x <= box.x + box.width - 2 && screen.y >= box.y + 2 && screen.y <= box.y + box.height - 2) {
            hit = true;
            break;
          }
        }
        if (hit) edgeHits.push({ noteId: note.getAttribute("data-node-id") ?? "note", edgeId });
      }
    });

    return {
      canvas: { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height },
      items,
      edgeHits,
      nodeHits,
    };
  });
}

function assertCanvas(label: string, snapshot: Awaited<ReturnType<typeof canvasBoxes>>) {
  const { canvas, items } = snapshot;
  const nodes = items.filter((item) => item.kind === "actor" || item.kind === "object" || item.kind === "highlight");
  const notes = items.filter((item) => item.kind === "note");
  const labels = items.filter((item) => item.kind === "edge-label");
  const groups = items.filter((item) => item.kind === "group" || item.kind === "group-label");

  expect(nodes.length, `${label} nodes`).toBeGreaterThan(0);

  const nodeBodies = items.filter((item) => item.kind === "actor" || item.kind === "object");
  for (let i = 0; i < nodeBodies.length; i += 1) {
    for (let j = i + 1; j < nodeBodies.length; j += 1) {
      expect(overlaps(nodeBodies[i]!, nodeBodies[j]!, 1), `${label} ${nodeBodies[i]!.id} overlaps ${nodeBodies[j]!.id}`).toBe(false);
    }
  }

  for (const highlight of items.filter((item) => item.kind === "highlight")) {
    for (const node of nodeBodies) {
      if (highlight.x >= node.x - 1 && highlight.y >= node.y - 1 && highlight.x + highlight.w <= node.x + node.w + 1 && highlight.y + highlight.h <= node.y + node.h + 1) {
        continue;
      }
      expect(area(highlight, node) < 8, `${label} highlight overlaps ${node.id}`).toBe(true);
    }
  }

  for (const note of notes) {
    for (const node of nodeBodies) {
      expect(overlaps(note, node, 1), `${label} note ${note.id} overlaps ${node.id}`).toBe(false);
    }
    for (const other of labels) {
      expect(overlaps(note, other, 1), `${label} note ${note.id} overlaps ${other.id}`).toBe(false);
    }
  }
  expect(snapshot.edgeHits, `${label} notes sit on arrows`).toEqual([]);
  expect(snapshot.nodeHits, `${label} arrows pass through nodes`).toEqual([]);

  for (const drill of items.filter((item) => item.kind === "drill")) {
    for (const node of nodeBodies) {
      expect(overlaps(drill, node, 1), `${label} drill ${drill.id} overlaps ${node.id}`).toBe(false);
    }
  }

  const clipped = [...nodeBodies, ...notes, ...groups, ...labels, ...items.filter((item) => item.kind === "number" || item.kind === "drill")];
  for (const item of clipped) {
    expect(item.x, `${label} ${item.id} clipped left`).toBeGreaterThanOrEqual(canvas.x - 1);
    expect(item.y, `${label} ${item.id} clipped top`).toBeGreaterThanOrEqual(canvas.y - 1);
    expect(item.x + item.w, `${label} ${item.id} clipped right`).toBeLessThanOrEqual(canvas.x + canvas.w + 1);
    expect(item.y + item.h, `${label} ${item.id} clipped bottom`).toBeLessThanOrEqual(canvas.y + canvas.h + 1);
  }
}

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const) {
  test(`domain story canvas stays readable at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await openCinemaStory(page);
    await page.getByTestId("pictogram").scrollIntoViewIfNeeded();
    assertCanvas(`${viewport.name} initial`, await canvasBoxes(page));

    await page.getByRole("button", { name: "適合畫面" }).click();
    assertCanvas(`${viewport.name} fit`, await canvasBoxes(page));
  });
}
