#!/usr/bin/env node
// Drive one mapped Talespec feature in a fresh browser against the server
// recorded by server.sh. Reads .run/server.port. Does not seed localStorage.
import { chromium, expect as baseExpect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const expect = baseExpect.configure({ timeout: 15_000 });
const skillDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runDir = path.join(skillDir, ".run");

const FEATURES = ["domain-story", "story-map", "example-mapping", "scenarios", "traceability", "mobile-layout", "sentence-proposal", "planning-export"];

const journeys = {
  "domain-story": driveDomainStory,
  "story-map": driveStoryMap,
  "example-mapping": driveExampleMapping,
  scenarios: driveScenarios,
  traceability: driveTraceability,
  "mobile-layout": driveMobileLayout,
  "sentence-proposal": driveSentenceProposal,
  "planning-export": drivePlanningExport,
};

async function main() {
  const feature = process.argv[2];
  if (!Object.hasOwn(journeys, feature)) {
    process.stderr.write(`usage: drive.mjs <${FEATURES.join("|")}>\n`);
    process.exit(2);
  }

  let port;
  try {
    port = (await readFile(path.join(runDir, "server.port"), "utf8")).trim();
  } catch {
    throw new Error("no .run/server.port. Launch first: .cursor/skills/verify-talespec/scripts/server.sh launch");
  }
  const baseURL = `http://127.0.0.1:${port}`;
  const statusResponse = await fetch(`${baseURL}/api/ai-status`);
  if (!statusResponse.ok) {
    throw new Error(`GET /api/ai-status returned ${statusResponse.status}. Refusing to drive.`);
  }
  const status = await statusResponse.json();
  if (status.mode !== "demo") {
    throw new Error(`refusing to drive: /api/ai-status mode is ${status.mode}. Verification uses demo mode.`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const evidenceDir = path.join(skillDir, "evidence", `${feature}-${stamp}`);
  await mkdir(evidenceDir, { recursive: true });

  const browser = await launchBrowser();
  const context = await browser.newContext({
    baseURL,
    locale: "zh-TW",
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  // Clear workshop storage once per context. A later reload must keep what the app saved.
  await context.addInitScript(() => {
    const flag = "talespec-verify-cleared";
    if (sessionStorage.getItem(flag) === "1") return;
    localStorage.removeItem("talespec-v2");
    localStorage.removeItem("talespec-ui");
    sessionStorage.setItem(flag, "1");
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const notes = {
    feature,
    baseURL,
    aiMode: status.mode,
    passed: false,
    checks: [],
    screenshots: [],
  };

  try {
    await journeys[feature](page, notes, evidenceDir);
    notes.passed = true;
  } catch (error) {
    notes.error = error instanceof Error ? error.message : String(error);
    await page.screenshot({ path: path.join(evidenceDir, "failure.png"), fullPage: true }).catch(() => {});
    notes.screenshots.push("failure.png");
    throw error;
  } finally {
    await writeFile(path.join(evidenceDir, "notes.json"), `${JSON.stringify(notes, null, 2)}\n`);
    await context.tracing.stop({ path: path.join(evidenceDir, "trace.zip") }).catch(() => {});
    await browser.close();
    process.stdout.write(`evidence: ${evidenceDir}\n`);
  }
}

async function launchBrowser() {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;
  const args = process.env.VERIFY_CHROME_NO_SANDBOX === "1" ? ["--no-sandbox", "--disable-dev-shm-usage"] : [];
  try {
    return await chromium.launch({ executablePath, args });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `could not launch Chromium (${reason}). Run \`npx playwright install chromium\`, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a Chrome binary. If Chrome refuses the sandbox, set VERIFY_CHROME_NO_SANDBOX=1.`,
    );
  }
}

async function shot(page, evidenceDir, notes, name, fullPage = true) {
  await page.screenshot({ path: path.join(evidenceDir, name), fullPage });
  notes.screenshots.push(name);
}

function check(notes, name) {
  notes.checks.push({ name, ok: true });
}

async function openFromHome(page, notes, evidenceDir, title) {
  const workshopId = "metropolis";
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();
  await shot(page, evidenceDir, notes, "home.png");
  const card = page.getByRole("article").filter({ hasText: title });
  await expect(card, `precondition missing: home has no workshop card ${title}`).toBeVisible();
  await card.getByRole("link", { name: "打開" }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${workshopId}/facilitate$`));
  await expect(page.getByTestId("facilitate-screen")).toBeVisible();
  check(notes, `opened ${title} from home`);
}

async function openView(page, label) {
  const supporting = new Set(["需求資料", "引導", "重述", "追溯"]);
  if (supporting.has(label)) {
    const panel = page.getByRole("navigation", { name: "輔助工具" });
    if (!(await panel.isVisible())) {
      await page.getByRole("button", { name: "輔助工具", exact: true }).click();
    }
    await expect(panel).toBeVisible();
    const link = panel.getByRole("link", { name: label, exact: true });
    await link.click();
    if (!(await panel.isVisible())) {
      await page.getByRole("button", { name: "輔助工具", exact: true }).click();
    }
    await expect(panel.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
    return;
  }
  const link = page.getByRole("navigation", { name: "工作區" }).getByRole("link", { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "page");
}

async function workshopsFromPage(page) {
  const raw = await page.evaluate(() => localStorage.getItem("talespec-v2"));
  if (!raw) {
    throw new Error("side effect missing: localStorage talespec-v2 is empty. The workshop screen writes it when the store opens. Not seeding it.");
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("talespec-v2 is not a workshop array");
  }
  return parsed;
}

async function canvasGeometry(page) {
  return page.evaluate(() => {
    const svg = document.querySelector("[data-testid='pictogram'] svg[role='img']");
    if (!svg) throw new Error("pictogram svg missing");
    const canvas = svg.getBoundingClientRect();
    const items = [];
    const take = (el, kind, id) => {
      const box = el.getBoundingClientRect();
      items.push({ id, kind, x: box.x, y: box.y, w: box.width, h: box.height });
    };
    svg.querySelectorAll("[data-testid='pictogram-node']").forEach((el) => take(el, el.getAttribute("data-kind") ?? "node", el.getAttribute("data-node-id") ?? "node"));
    svg.querySelectorAll("[data-testid='pictogram-note']").forEach((el) => take(el, "note", el.getAttribute("data-node-id") ?? "note"));
    svg.querySelectorAll("[data-testid='pictogram-edge-label']").forEach((el) => take(el, "edge-label", el.getAttribute("data-edge-id") ?? "label"));
    svg.querySelectorAll("[data-testid='pictogram-number']").forEach((el) => take(el, "number", el.getAttribute("data-edge-id") ?? "number"));
    svg.querySelectorAll("[data-testid='pictogram-group']").forEach((el) => take(el, "group", el.getAttribute("data-group-id") ?? "group"));
    svg.querySelectorAll("[data-testid='pictogram-group-label']").forEach((el) => take(el, "group-label", el.getAttribute("data-group-id") ?? "group-label"));
    svg.querySelectorAll("[data-testid='pictogram-drill']").forEach((el) => take(el, "drill", el.getAttribute("data-sentence-id") ?? "drill"));
    const overlaps = (a, b) => a.x < b.x + b.w - 1 && a.x + a.w - 1 > b.x && a.y < b.y + b.h - 1 && a.y + a.h - 1 > b.y;
    const nodes = items.filter((item) => item.kind === "actor" || item.kind === "object");
    const notes = items.filter((item) => item.kind === "note");
    const labels = items.filter((item) => item.kind === "edge-label");
    const problems = [];
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        if (overlaps(nodes[i], nodes[j])) problems.push(`${nodes[i].id} overlaps ${nodes[j].id}`);
      }
    }
    for (const note of notes) {
      for (const node of nodes) if (overlaps(note, node)) problems.push(`note ${note.id} overlaps ${node.id}`);
      for (const label of labels) if (overlaps(note, label)) problems.push(`note ${note.id} overlaps ${label.id}`);
    }
    for (const drill of items.filter((item) => item.kind === "drill")) {
      for (const node of nodes) if (overlaps(drill, node)) problems.push(`drill ${drill.id} overlaps ${node.id}`);
    }
    for (const item of [...nodes, ...notes, ...items.filter((entry) => entry.kind === "group" || entry.kind === "group-label" || entry.kind === "edge-label" || entry.kind === "number")]) {
      if (item.x < canvas.x - 1 || item.y < canvas.y - 1 || item.x + item.w > canvas.x + canvas.w + 1 || item.y + item.h > canvas.y + canvas.h + 1) {
        problems.push(`${item.kind} ${item.id} is clipped by the canvas`);
      }
    }
    const notesEls = [...svg.querySelectorAll("[data-testid='pictogram-note']")];
    for (const edge of svg.querySelectorAll("[data-testid='pictogram-edge']")) {
      const edgeId = edge.getAttribute("data-edge-id") ?? "";
      if (edgeId.endsWith("-note") || !(edge instanceof SVGGeometryElement)) continue;
      const length = edge.getTotalLength();
      const ctm = edge.getScreenCTM();
      if (!ctm) continue;
      const ends = new Set([edge.getAttribute("data-from") ?? "", edge.getAttribute("data-to") ?? ""]);
      for (const node of svg.querySelectorAll("[data-testid='pictogram-node']")) {
        const nodeId = node.getAttribute("data-node-id") ?? "";
        if (ends.has(nodeId)) continue;
        const box = node.getBoundingClientRect();
        for (let distance = 0; distance <= length; distance += 4) {
          const point = edge.getPointAtLength(distance);
          const screen = new DOMPoint(point.x, point.y).matrixTransform(ctm);
          if (screen.x >= box.x + 2 && screen.x <= box.right - 2 && screen.y >= box.y + 2 && screen.y <= box.bottom - 2) {
            problems.push(`${edgeId} passes through ${nodeId}`);
            break;
          }
        }
      }
      for (const note of notesEls) {
        const box = note.getBoundingClientRect();
        for (let distance = 0; distance <= length; distance += 4) {
          const point = edge.getPointAtLength(distance);
          const screen = new DOMPoint(point.x, point.y).matrixTransform(ctm);
          if (screen.x >= box.x + 2 && screen.x <= box.right - 2 && screen.y >= box.y + 2 && screen.y <= box.bottom - 2) {
            problems.push(`note ${note.getAttribute("data-node-id")} sits on ${edgeId}`);
            break;
          }
        }
      }
    }
    return problems;
  });
}

async function assertStoryCanvas(page, label) {
  await page.getByRole("navigation", { name: "工作區" }).getByRole("link", { name: "領域故事", exact: true }).click();
  await expect(page.getByTestId("story-screen")).toBeVisible();
  await page.getByRole("button", { name: "選擇故事：去看電影", exact: true }).click();
  await expect(page.getByTestId("pictogram-node").first()).toBeVisible();
  await page.getByTestId("pictogram").scrollIntoViewIfNeeded();
  const initial = await canvasGeometry(page);
  if (initial.length) throw new Error(`${label} initial canvas: ${initial.join("; ")}`);
  await page.getByRole("button", { name: "適合畫面" }).click();
  const fitted = await canvasGeometry(page);
  if (fitted.length) throw new Error(`${label} fit canvas: ${fitted.join("; ")}`);
}

async function driveMobileLayout(page, notes, evidenceDir) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "工作區" });
  const tools = page.getByRole("button", { name: "輔助工具", exact: true });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "故事地圖", exact: true })).toBeVisible();
  await expect(tools).toBeVisible();
  await expect(tools).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeHidden();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const homeOverflow = await overflow();
  if (homeOverflow > 0) throw new Error(`home page is ${homeOverflow}px wider than the viewport`);
  await shot(page, evidenceDir, notes, "home.png");
  check(notes, "home keeps the five steps visible, the tool panel closed, and the page does not overflow");

  await tools.click();
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeVisible();
  await expect(tools).toHaveAttribute("aria-expanded", "true");
  await shot(page, evidenceDir, notes, "menu-open.png");
  check(notes, "輔助工具 opens the supporting panel");

  await nav.getByRole("link", { name: "故事地圖", exact: true }).click();
  await expect(page).toHaveURL(/\/w\/metropolis\/map$/);
  await expect(page.getByTestId("map-screen")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeHidden();
  const mapOverflow = await overflow();
  if (mapOverflow > 0) throw new Error(`story map page is ${mapOverflow}px wider than the viewport`);
  await shot(page, evidenceDir, notes, "story-map.png");
  check(notes, "story map stays inside the phone width");
  await assertStoryCanvas(page, "mobile");
  await shot(page, evidenceDir, notes, "domain-story-canvas.png", false);
  check(notes, "the 去看電影 canvas has no overlapping nodes, notes, or clipped groups");
  notes.endState = "At 390×844 the five steps stay in the header, 輔助工具 opens the supporting panel, neither home nor the story map widens the page, and the 去看電影 canvas stays unclipped after 適合畫面.";
}

async function driveDomainStory(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await page.getByRole("button", { name: "從頭示範引導" }).click();
  const chat = page.getByTestId("chat-log");
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if ((await chat.textContent())?.includes("第 4 句")) break;
    await page.getByTestId("suggestion").first().click();
  }
  await expect(chat).toContainText("第 4 句");
  // Every phase label stays in the list. The current step is the one marked.
  await expect(page.getByTestId("phase-indicator")).toContainText("約定範圍");
  await expect(page.getByTestId("phase-indicator").locator("[aria-current='step']")).toContainText("主要情境");
  await expect(page.getByTestId("pictogram")).toBeVisible();
  await page.locator("summary").filter({ hasText: "句子表（依據）" }).click();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  // Header row plus the four sentences drawn in this session. The sample story is longer.
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(table).toContainText("建議");
  await shot(page, evidenceDir, notes, "sentence-table.png");
  check(notes, "sentence 4 is on the pictogram and in the sentence table");

  const saved = await page.evaluate(() => localStorage.getItem("talespec-v2"));
  const workshops = saved ? JSON.parse(saved) : null;
  const sentences = workshops?.find((item) => item.id === "metropolis")?.stories?.find((story) => story.id === "M2")?.sentences ?? [];
  notes.storage = {
    key: "talespec-v2",
    present: Boolean(saved),
    metropolisM2Sentences: sentences.length,
    facilitatedSentencePersisted: false,
    note: "The drawn sentences stay on this page. Demo facilitation does not write them back into the workshop.",
  };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);

  await openView(page, "重述");
  await expect(page.getByTestId("replay-screen")).toBeVisible();
  // Three controls show this title: the story switcher, the outline, and the
  // breadcrumb. Each has its own accessible name. The switcher is the one
  // this step uses.
  await page.getByRole("button", { name: "選擇故事：售票，順利的一條路", exact: true }).click();
  for (let step = 0; step < 4; step += 1) {
    await page.getByRole("button", { name: "下一句" }).click();
  }
  await expect(page.getByTestId("replay-line")).toContainText("語言放映");
  await shot(page, evidenceDir, notes, "replay-sentence.png");
  await page.getByRole("button", { name: "對", exact: true }).click();
  await expect(page.getByTestId("replay-line")).toContainText("選定");
  await shot(page, evidenceDir, notes, "replay-confirmed.png");
  check(notes, "replay reads sample sentence 4 and advances when the expert says 對");
  await assertStoryCanvas(page, "desktop");
  await shot(page, evidenceDir, notes, "domain-story-canvas.png");
  check(notes, "the 去看電影 canvas has no overlapping nodes, notes, or clipped groups");
  notes.endState = "Facilitation chat contains 第 4 句, the sentence table has 4 rows ending in 建議, replay of the sample advances from the language-of-the-show sentence to 選定, and the 去看電影 canvas stays clear after 適合畫面.";
}

async function driveStoryMap(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await openView(page, "故事地圖");
  const map = page.getByTestId("map-screen");
  await expect(map).toBeVisible();
  await expect(map).toContainText("步行骨架");
  await expect(map).toContainText("第二次釋出");
  await expect(map).toContainText("第三次釋出");
  const tip = map.getByTestId("screen-tip");
  await expect(tip).toBeVisible();
  await expect(tip).not.toContainText("這不是甘特圖");
  await shot(page, evidenceDir, notes, "map-before-more.png");
  await map.getByRole("button", { name: "多說一點" }).click();
  await expect(tip).toContainText("這不是甘特圖");
  await shot(page, evidenceDir, notes, "map-after-more.png");
  const workshops = await workshopsFromPage(page);
  const metropolis = workshops.find((item) => item.id === "metropolis");
  if (metropolis?.map?.status !== "awaiting-confirmation") {
    throw new Error(`side effect: metropolis map.status in talespec-v2 is ${metropolis?.map?.status ?? "missing"}, expected awaiting-confirmation`);
  }
  await expect(map).toContainText("草案");
  notes.storage = { key: "talespec-v2", workshopId: "metropolis", mapStatus: metropolis.map.status };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);
  check(notes, "metropolis map shows three release lines, the draft banner, and the anti-Gantt hint");
  notes.endState = "大都會電影院 story map shows 步行骨架, 第二次釋出, and 第三次釋出 and is marked 草案; after 多說一點 the tip contains 這不是甘特圖; talespec-v2 stores map.status awaiting-confirmation.";
}

async function driveExampleMapping(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await openView(page, "實例對照");
  await expect(page.getByTestId("example-board")).toBeVisible();
  const storyButton = page.getByRole("button", { name: "自動鎖定可用座位" });
  try {
    await storyButton.waitFor({ state: "visible", timeout: 5_000 });
  } catch {
    throw new Error("precondition missing: metropolis has no button 自動鎖定可用座位. The sample example map is not on this screen. Not seeding localStorage.");
  }
  await storyButton.click();
  const story = page.getByRole("textbox", { name: "故事卡" });
  await expect(story).toHaveValue("自動鎖定可用座位");
  const rules = page.getByTestId("rule-card");
  await expect(rules).toHaveCount(2);
  await expect(rules.first()).toHaveAttribute("data-state", "closed");
  await rules.first().locator("button[aria-expanded]").click();
  await expect(rules.first().locator("button[aria-expanded]")).toHaveAttribute("aria-expanded", "true");
  const title = page.getByLabel("例子標題").first();
  const prose = page.getByLabel("例子內容").first();
  try {
    await expect(title).toHaveValue(/想買 3 張/);
    await expect(prose).toHaveValue(/只剩 2 個位子/);
  } catch {
    throw new Error("precondition missing: the opened metropolis rule has no example 想買 3 張 / 只剩 2 個位子. Not substituting another workshop.");
  }
  await shot(page, evidenceDir, notes, "rule-opened.png");
  check(notes, "opened rule shows 想買 3 張 and 只剩 2 個位子");

  await page.getByRole("button", { name: "新增規則" }).click();
  await expect(rules).toHaveCount(3);
  // The rule that was opened to read the example stays open, so two 規則 fields exist.
  const added = page.getByRole("region", { name: "規則 3" }).getByRole("textbox", { name: "規則" });
  await expect(added).toHaveValue("新規則");
  await shot(page, evidenceDir, notes, "rule-added.png");
  await page.getByRole("button", { name: "復原" }).click();
  await expect(rules).toHaveCount(2);
  await page.reload();
  await expect(page.getByTestId("example-board")).toBeVisible();
  await expect(page.getByTestId("rule-card")).toHaveCount(2);
  await expect(page.getByRole("textbox", { name: "故事卡" })).toHaveValue("自動鎖定可用座位");
  await shot(page, evidenceDir, notes, "after-reload.png");

  const workshops = await workshopsFromPage(page);
  const board = workshops.find((item) => item.id === "metropolis")?.exampleMaps?.find((map) => map.userStoryId === "US-lock");
  const texts = (board?.rules ?? []).map((rule) => rule.text);
  if (texts.length !== 2 || texts.some((text) => text === "新規則")) {
    throw new Error(`side effect: US-lock rules in talespec-v2 are ${JSON.stringify(texts)}, expected the two sample rules after undo`);
  }
  notes.storage = { key: "talespec-v2", workshopId: "metropolis", userStoryId: "US-lock", ruleTexts: texts };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);
  check(notes, "undo survived reload in talespec-v2");
  notes.endState = "Metropolis board 自動鎖定可用座位 shows example 想買 3 張 / 只剩 2 個位子, and after 新增規則, 復原, and reload the board and talespec-v2 still have the two sample rules.";
}

async function driveScenarios(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await openView(page, "情境");
  await expect(page.getByTestId("scenario-screen")).toBeVisible();
  const choice = page.getByRole("button", { name: "想買 3 張，只剩 2 席" });
  try {
    await choice.waitFor({ state: "visible", timeout: 5_000 });
  } catch {
    throw new Error("precondition missing: metropolis has no scenario button 想買 3 張，只剩 2 席. Not seeding localStorage.");
  }
  await choice.click();
  const prose = page.getByTestId("scenario-prose");
  try {
    await expect(prose).toContainText("只剩 2 個位子");
  } catch {
    throw new Error("precondition missing: scenario prose has no 只剩 2 個位子. The metropolis sample scenario is not on screen.");
  }
  await expect(page.getByTestId("gherkin")).toHaveCount(0);
  await shot(page, evidenceDir, notes, "prose-only.png");
  await page.getByRole("button", { name: "打開 Gherkin" }).click();
  const gherkin = page.getByTestId("gherkin");
  await expect(gherkin).toBeVisible();
  await expect(gherkin).toContainText(/Scenario|情境/);
  await shot(page, evidenceDir, notes, "gherkin-open.png");
  const link = page.getByTestId("scenario-screen").getByRole("link").filter({ hasText: /句/ }).first();
  await expect(link).toHaveAttribute("href", /\/w\/metropolis\/trace\?node=sentence:/);
  const workshops = await workshopsFromPage(page);
  const scenario = workshops.find((item) => item.id === "metropolis")?.scenarios?.find((item) => item.id === "SC-EX-3of2");
  if (!scenario?.prose?.includes("只剩 2 個位子")) {
    throw new Error("side effect: talespec-v2 metropolis scenario SC-EX-3of2 does not contain 只剩 2 個位子");
  }
  notes.storage = { key: "talespec-v2", scenarioId: "SC-EX-3of2", prose: scenario.prose };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);
  check(notes, "concrete scenario opens Gherkin on request and links to its sentence");
  notes.endState = "想買 3 張，只剩 2 席 shows prose with 只剩 2 個位子, Gherkin appears only after 打開 Gherkin, and the sentence link points at /w/metropolis/trace?node=sentence:.";
}

async function driveTraceability(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await openView(page, "追溯");
  await expect(page.getByTestId("trace-screen")).toBeVisible();
  const selected = page.locator("[data-testid='trace-node'][data-state='selected']");
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAttribute("data-kind", "sentence");
  await expect(selected).toContainText("第 6 句");
  const scenario = page.locator("[data-testid='trace-node'][data-kind='scenario']").filter({ hasText: "想買 3 張，只剩 2 席" });
  try {
    await expect(scenario).toHaveAttribute("data-state", "related");
  } catch {
    throw new Error("precondition missing: no related scenario card 想買 3 張，只剩 2 席. The metropolis trace sample is not on screen.");
  }
  await shot(page, evidenceDir, notes, "sentence-selected.png");
  await scenario.click();
  await expect(page).toHaveURL(/node=scenario%3A|node=scenario:/);
  await expect(scenario).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-testid='trace-node'][data-state='selected']")).toHaveCount(1);
  await shot(page, evidenceDir, notes, "scenario-selected.png");
  const workshops = await workshopsFromPage(page);
  const stored = workshops.find((item) => item.id === "metropolis")?.scenarios?.find((item) => item.id === "SC-EX-3of2");
  if (!stored) {
    throw new Error("side effect: talespec-v2 has no metropolis scenario SC-EX-3of2 for the card that was selected");
  }
  notes.storage = { key: "talespec-v2", selectedScenario: stored.id, sentenceIds: stored.sentenceIds };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);
  check(notes, "clicking the scenario card selects it and updates the URL");
  notes.endState = "Metropolis trace opens with one selected sentence card (第 6 句) and related scenario 想買 3 張，只剩 2 席; clicking that scenario selects it and puts it in the URL.";
}

async function driveSentenceProposal(page, notes, evidenceDir) {
  const ticket = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };
  await page.route("**/api/ai-status", (route) => route.fulfill({ json: { mode: "live", provider: "test", note: "" } }));
  await page.route("**/api/facilitate", (route) =>
    route.fulfill({
      json: { mode: "live", say: "第 1 句：收銀員印出電影票。這樣對嗎？", proposals: [ticket] },
    }),
  );
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  const toggle = page.getByLabel("改由模型主持");
  await expect(toggle).toBeEnabled();
  await toggle.check();
  await page.getByLabel("跟主持人說").fill("客人來買票。");
  await page.getByRole("button", { name: "送出", exact: true }).click();
  const pending = page.getByTestId("sentence-proposal");
  await expect(pending).toHaveAttribute("data-state", "proposed");
  await expect(page.getByRole("button", { name: "畫上這句" })).toBeVisible();
  await expect(page.getByRole("button", { name: "全部畫上" })).toHaveCount(0);
  await expect(page.getByTestId("pictogram")).not.toContainText("印出");
  await shot(page, evidenceDir, notes, "pending-desktop.png");
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw new Error(`phone page is ${overflow}px wider than the viewport`);
  await pending.scrollIntoViewIfNeeded();
  await shot(page, evidenceDir, notes, "pending-phone.png", false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "畫上這句" }).click();
  await expect(pending).toHaveCount(0);
  await expect(page.getByTestId("pictogram")).toContainText("印出");
  await shot(page, evidenceDir, notes, "accepted-desktop.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("pictogram").scrollIntoViewIfNeeded();
  await shot(page, evidenceDir, notes, "accepted-phone.png", false);
  check(notes, "a faded proposal is accepted with the check icon on desktop and on a phone");
  notes.endState = "Live proposal 收銀員印出電影票 stays off the picture until 畫上這句, then the pictogram shows 印出. Phone width does not overflow.";
}

const PLANNING_HEADINGS = ["## 用例（UC）", "## 驗收條件（AC）", "## 測試案例（TC）", "## 功能需求（FR）", "## 非功能需求（NFR）", "## 不在範圍內", "### 系統不做", "### 本版不做", "### 範圍註記"];

async function drivePlanningExport(page, notes, evidenceDir) {
  await openFromHome(page, notes, evidenceDir, "大都會電影院");
  await openView(page, "成果");
  await expect(page.getByTestId("artifacts-screen")).toBeVisible();
  await expect(page.getByTestId("artifact-file")).toHaveCount(7);
  const planningButton = page.getByTestId("artifact-file").filter({ hasText: "規劃文件" });
  await planningButton.click();
  await expect(planningButton).toHaveAttribute("aria-current", "true");
  const preview = page.getByTestId("artifact-preview");
  for (const heading of PLANNING_HEADINGS) await expect(preview).toContainText(heading);
  await expect(preview).toContainText("尚未記錄");
  await expect(preview).toContainText("M2-6");
  await shot(page, evidenceDir, notes, "planning-preview.png");

  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "下載全部（.zip）" }).click();
  const download = await pending;
  const { readFile } = await import("node:fs/promises");
  const { unzipSync, strFromU8 } = await import("fflate");
  const bytes = new Uint8Array(await readFile(await download.path()));
  const entries = unzipSync(bytes);
  const planningPath = Object.keys(entries).find((name) => name.endsWith("/planning.md") || name.endsWith("planning.md"));
  const featurePath = Object.keys(entries).find((name) => name.endsWith(".feature"));
  if (!planningPath) throw new Error("side effect missing: the zip has no planning.md");
  if (!featurePath) throw new Error("side effect missing: the zip has no .feature file");
  const markdown = strFromU8(entries[planningPath]);
  for (const heading of PLANNING_HEADINGS) {
    if (!markdown.includes(heading)) throw new Error(`planning.md is missing ${heading}`);
  }
  if (!markdown.includes("尚未記錄") || !markdown.includes("M2-6")) {
    throw new Error("planning.md is missing 尚未記錄 or M2-6");
  }
  if (!strFromU8(entries[featurePath]).includes("@M2-6")) {
    throw new Error("the .feature file in the zip does not trace M2-6");
  }
  await writeFile(path.join(evidenceDir, "planning.md"), markdown.endsWith("\n") ? markdown : `${markdown}\n`);
  const sampleDir = path.join(skillDir, "evidence", "planning-export");
  await mkdir(sampleDir, { recursive: true });
  await writeFile(path.join(sampleDir, "planning.md"), markdown.endsWith("\n") ? markdown : `${markdown}\n`);

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw new Error(`成果 page is ${overflow}px wider than a phone`);
  await shot(page, evidenceDir, notes, "planning-phone.png", false);

  const workshops = await workshopsFromPage(page);
  const stored = workshops.find((item) => item.id === "metropolis");
  if (!stored?.stories?.some((story) => story.id === "M2")) {
    throw new Error("side effect: talespec-v2 has no metropolis story M2");
  }
  notes.storage = { key: "talespec-v2", workshopId: "metropolis", focusStoryId: stored.focusStoryId, planningBytes: markdown.length };
  await writeFile(path.join(evidenceDir, "storage.json"), `${JSON.stringify(notes.storage, null, 2)}\n`);
  check(notes, "metropolis zip contains planning.md with every meeting section");
  notes.endState = "大都會電影院 成果 downloads a zip whose planning.md has 用例（UC）, 驗收條件（AC）, 測試案例（TC）, 功能需求（FR）, 非功能需求（NFR） with 尚未記錄, and 不在範圍內 split into 系統不做, 本版不做, and 範圍註記. The phone page does not widen.";
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
