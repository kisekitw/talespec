# Planning export

The meeting file is Markdown. It is one of the files in the zip from 成果, next to the `.feature` file. The page builds it in the browser.

Passing this journey means 大都會電影院's 下載全部（.zip） contains `planning.md` with 用例（UC）, 驗收條件（AC）, 測試案例（TC）, 功能需求（FR）, 非功能需求（NFR）, 尚未記錄, 不在範圍內, 系統不做, 本版不做, and 範圍註記, and that file names sentence `M2-6`. The same zip still contains a `.feature` file that names `@M2-6`. At 390×844 the 成果 page is not wider than the screen. `talespec-v2` still holds metropolis story `M2`.

The produced `planning.md` is also written to `evidence/planning-export/planning.md` so it can be read without unzipping a trace.

## Sub-features

- Artifact list (`artifact-file`), including 規劃文件
- Preview (`artifact-preview`)
- 下載全部（.zip）
- Phone width of the same screen

## How to get to it (user POV)

1. Open the home page.
2. On the card 大都會電影院, choose 打開.
3. In the header 工作區, choose 成果.
4. Choose 規劃文件 and read the preview.
5. Choose 下載全部（.zip）.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs planning-export
```

Selectors:

- Article 大都會電影院, link 打開, header link 成果 with `aria-current="page"`, `getByTestId("artifacts-screen")`.
- `getByTestId("artifact-file")` count 7. The one whose text is 規劃文件 becomes `aria-current="true"`.
- `getByTestId("artifact-preview")` contains each meeting heading, 尚未記錄, and `M2-6`.
- `getByRole("button", { name: "下載全部（.zip）" })` saves a zip. `planning.md` inside it has the same headings. A `.feature` entry contains `@M2-6`.
- At 390×844, `documentElement.scrollWidth` is not greater than `clientWidth`.
- `localStorage["talespec-v2"]` metropolis has story `M2`.

Screenshots: `home.png`, `planning-preview.png`, `planning-phone.png`.

## Gotchas

- The non-functional section is the heading plus 尚未記錄. The seeded workshop has no quality to record. Do not invent one to make the section longer.
- `EX-midsize` is 未標同意. Do not change the sample so the preview says 已同意.
- Demo facilitation does not write chat sentences into the workshop. This journey reads the seeded metropolis workshop, not a story drawn in 引導.
- The timestamped evidence directory stays gitignored. Only `evidence/planning-export/planning.md` is kept in git.
