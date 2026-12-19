# Domain story

The sentence table is the source of truth. On 引導 the demo host draws it sentence by sentence and the pictogram follows. 重述 reads one sentence of a saved story back to the expert.

Passing this journey means the facilitation chat contains `第 4 句`, the open sentence table has four body rows and the verb 建議, and replay of the sample story moves from the sentence that mentions 語言放映 to the sentence that contains 選定.

## Sub-features

- Demo facilitation chat (`chat-log`), suggested replies (`suggestion`), phase indicator (`phase-indicator`)
- Pictogram (`pictogram`) drawn for the sentences reached so far
- Sentence table behind the disclosure 句子表（依據） (caption 句子表是依據。圖是從這張表畫出來的。)
- Replay (`replay-screen`, `replay-line`) with 下一句 and 對

## How to get to it (user POV)

1. Open the home page. The heading is 工作區.
2. On the card 大都會電影院, choose 打開. The app lands on 引導 for that workshop.
3. Choose 從頭示範引導, then keep choosing the offered reply until the host says 第 4 句.
4. Open 句子表（依據） under the picture.
5. Open 輔助工具, then choose 重述. Choose the story 售票，順利的一條路 from the 選擇故事 buttons, then 下一句 until the line is the fourth sentence. Choose 對.
6. Open 領域故事, choose 去看電影, and confirm the pictogram nodes, notes, labels, and group boxes neither overlap nor clip. Choose 適合畫面 and confirm the same.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs domain-story
```

The script does the path above against the recorded verification server. Selectors it uses:

- `getByRole("heading", { name: "工作區" })`
- `getByRole("article").filter({ hasText: "大都會電影院" }).getByRole("link", { name: "打開" })`
- `getByRole("button", { name: "從頭示範引導" })`, then `getByTestId("suggestion").first()` until `getByTestId("chat-log")` contains 第 4 句
- `getByTestId("phase-indicator")` contains 約定範圍, and the step with `aria-current="step"` is 主要情境 (the list keeps every phase label). `getByTestId("pictogram")` visible
- `locator("summary").filter({ hasText: "句子表（依據）" })`, then the table has 5 rows (header plus four sentences) and text 建議
- Open `getByRole("button", { name: "輔助工具" })`, then `getByRole("navigation", { name: "輔助工具" }).getByRole("link", { name: "重述", exact: true })` reaches `aria-current="page"`
- `getByRole("button", { name: "選擇故事：售票，順利的一條路", exact: true })`. The outline button is `故事大綱：售票，順利的一條路` and the breadcrumb button is `故事層級：售票，順利的一條路`. The visible title is the same on all three; the accessible name says which control it is. Do not use `nth()`.
- `getByRole("button", { name: "下一句" })` four times, `getByTestId("replay-line")` contains 語言放映, then `getByRole("button", { name: "對", exact: true })` and the line contains 選定

- After replay, `getByRole("link", { name: "領域故事" })`, then `getByRole("button", { name: "選擇故事：去看電影" })`. `pictogram-node`, `pictogram-note`, `pictogram-edge-label`, `pictogram-number`, `pictogram-group`, and `pictogram-group-label` bounding boxes stay inside the pictogram SVG, actor/object boxes do not overlap, and notes do not sit on arrows. Repeat after 適合畫面.

Screenshots: `home.png`, `sentence-table.png`, `replay-sentence.png`, `replay-confirmed.png`, `domain-story-canvas.png`.

## Gotchas

- Demo facilitation does not write the sentences it draws back into the workshop. After 第 4 句 the table on this page has four rows, and `talespec-v2` still holds the sample story. Reloading 引導 shows the sample again. Record that in `storage.json`. Do not `localStorage.setItem` a sentence to make a persistence check pass. A journey whose goal is "the facilitated sentence is stored" fails for this reason.
- 重述 reads the sample story (focus `M2`, 售票，順利的一條路), not the sentences just drawn in the chat. That title is on three controls: 選擇故事 (the switcher), 故事大綱 (the outline), and 故事層級 (the current breadcrumb). They are different controls that all open this story. 對 only moves the replay cursor. It does not store an acceptance. Typing a correction into 補充 and choosing 不對 does write an annotation; this journey does not do that.
- Choosing 用這則故事排地圖 opens the scripted map conversation (`map-progress`). It does not replace the workshop's story map.
- The live-model checkbox is disabled in demo mode and its label is 目前是示範模式，不需要金鑰. Do not stub `/api/facilitate` to pretend a model answered. That is the e2e test's boundary, not this journey.
