# Example mapping

One story at a time: a yellow story card, blue rules, green examples. The alphorn sample boards are 計算新合約的月付 (`US-calc`) and 用不同條件重算月付 (`US-recalc`). The first board is the one this journey proves.

Passing this journey means the opened rule shows an example titled with 中型車 and prose with 897.80, 新增規則 makes a third rule whose text is 新規則, 復原 removes it, and after a reload both the board and `talespec-v2` still have the two sample rules.

## Sub-features

- Story switcher buttons (the story titles) and the story card textbox 故事卡
- Rule cards (`rule-card`, `data-state` `open` or `closed`, header `button[aria-expanded]`)
- Example fields 例子標題 and 例子內容
- 新增規則, 復原, and the 25-minute clock (`em-clock`, 開始這一輪)
- Split proposal (`split-proposal`) once a board has many rules

## How to get to it (user POV)

1. Open the home page.
2. On the card 阿爾卑斯租車, choose 打開.
3. In the sidebar 工作區, choose 實例對照.
4. Choose 計算新合約的月付.
5. Open the first rule. Read the example.
6. Choose 新增規則, then 復原, then reload the page.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs example-mapping
```

Selectors:

- Article 阿爾卑斯租車, link 打開, then sidebar link 實例對照 (`aria-current="page"`).
- `getByTestId("example-board")`.
- `getByRole("button", { name: "計算新合約的月付" })`. If it never appears, stop. The sample board is not on screen.
- `getByRole("textbox", { name: "故事卡" })` value 計算新合約的月付.
- `getByTestId("rule-card")` count 2, the first `data-state="closed"`.
- First card `locator("button[aria-expanded]")` click, then `aria-expanded="true"`.
- `getByLabel("例子標題").first()` value matches 中型車, `getByLabel("例子內容").first()` value matches 897.80. If either is absent, stop. Do not pick another example.
- `getByRole("button", { name: "新增規則" })`, count 3. The opened rule stays open, so scope the new field: `getByRole("region", { name: "規則 3" }).getByRole("textbox", { name: "規則" })` value 新規則. An unscoped 規則 textbox matches both open rules.
- `getByRole("button", { name: "復原" })`, count 2, `page.reload()`, count still 2, story card unchanged.
- `localStorage["talespec-v2"]` workshop `alphorn`, `exampleMaps` entry `userStoryId` `US-calc`, `rules.length === 2`, no rule text 新規則.

Screenshots: `home.png`, `rule-opened.png`, `rule-added.png`, `after-reload.png`.

The init script clears storage only on the first document of the context, so this reload still sees the save.

## Gotchas

- There is no 897.80 example on 大都會電影院. That workshop's board is 自動鎖定可用座位. Running this journey there fails the 897.80 check. Report that. Do not change the expected text.
- Do not insert a host-proposed rule by assigning `talespec-v2` in the page. `e2e/example-mapping.spec.ts` does that to reach a state the sample does not contain. A verification journey that needs a proposed rule fails until the sample has one. The control 採用 is not part of this journey.
- 請主持人提議 adds a proposed note through the UI. This journey does not use it. Accepting or rejecting a proposal is a different end state.
- `split-proposal` appears once the board has more than five kept rules (`RULES_BEFORE_SPLIT`). The sample starts with two, so the fourth 新增規則 surfaces it. This journey undoes the one added rule before that. Do not dismiss the proposal to make a shorter board look healthy.
- The e2e spec fills an unscoped textbox named 規則 because it adds a rule while every card is collapsed. This journey opens a card first, and an open card stays open, so that locator matches two fields. Use the region 規則 3.
- Edits go through the textboxes and 復原. The app writes `talespec-v2` itself. A reload that was preceded by clearing `talespec-v2` again cannot prove the save.
