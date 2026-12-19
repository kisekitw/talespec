# Traceability

Trace shows sentences and the stories, rules, examples, and scenarios that hang off them. One card is selected. Related cards stay lit. Everything else is dim.

Passing this journey means 大都會電影院 opens 追溯 with exactly one selected card, that card is a sentence titled 第 6 句, the scenario 想買 3 張，只剩 2 席 is `data-state="related"`, and clicking the scenario card sets `aria-pressed="true"`, leaves exactly one selected card, and puts the scenario in the URL. `talespec-v2` still contains metropolis scenario `SC-EX-3of2`.

## Sub-features

- Columns for 句子, 故事, 規則, 例子, 情境 (需求來源 appears only after a passage is linked)
- Cards (`trace-node`) with `data-kind` and `data-state` `selected`, `related`, or `dim`, and `aria-pressed`
- Per-card 打開 link to the screen that holds that node (replay, map, examples, or scenarios)
- Selection stored in the query `node`

## How to get to it (user POV)

1. Open the home page.
2. On the card 大都會電影院, choose 打開.
3. Open 輔助工具, then choose 追溯.
4. The sentence the first scenario comes from is already selected. Read the related scenario 想買 3 張，只剩 2 席.
5. Click that scenario card (the card itself, not its 打開 link).

The same scenario is one click away from 情境: the sentence link on 想買 3 張，只剩 2 席 opens this screen with that sentence selected.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs traceability
```

Selectors:

- Article 大都會電影院, link 打開, 輔助工具 then link 追溯 with `aria-current="page"`, `getByTestId("trace-screen")`.
- `locator("[data-testid='trace-node'][data-state='selected']")` count 1, `data-kind="sentence"`, text 第 6 句.
- `locator("[data-testid='trace-node'][data-kind='scenario']").filter({ hasText: "想買 3 張，只剩 2 席" })` has `data-state="related"`. If that card is missing, stop.
- Click the scenario card. URL matches `node=scenario:` or `node=scenario%3A`. The card's `aria-pressed` is `true`. Selected count is still 1.
- `localStorage["talespec-v2"]` contains metropolis scenario `SC-EX-3of2`.

Screenshots: `home.png`, `sentence-selected.png` (before the click), `scenario-selected.png` (after the click).

## Gotchas

- Several cards are titled 第 6 句, one per story. The selected state is `data-state="selected"` and `aria-pressed="true"`, not the title text. Assert the selected count is 1.
- Clicking 打開 on a card navigates away (`stopPropagation` on the link). The selection click is the card button.
- `?node=sentence:does-not-exist` renders the screen and selects nothing. An empty selection is not a pass. This journey requires the sample sentence and the related scenario.
- With no uploaded source, there is no 需求來源 column. Linking a passage is `e2e/requirement-sources.spec.ts`. Do not invent a passage in `talespec-v2` so a source card appears.
- Demo facilitation does not add sentences, so a story just drawn on 引導 does not add a new trace card after reload.
