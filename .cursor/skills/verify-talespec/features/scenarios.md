# Scenarios

A scenario is the concrete case first. Gherkin stays closed until someone asks for it. Every scenario names the sentences it comes from.

Passing this journey means 中型車合約的月付 shows prose containing 897.80, `gherkin` is absent until 打開 Gherkin, the opened block contains Scenario or 情境, and a sentence link points at `/w/alphorn/trace?node=sentence:`. `talespec-v2` contains alphorn scenario `SC-midsize` with that prose.

## Sub-features

- Scenario switcher (buttons titled with the scenario, including 中型車合約的月付 and 把租期拉長之後的月付)
- Prose (`scenario-prose`) and, when present, the example table
- Sentence links on `scenario-screen` (the link text contains 句)
- 打開 Gherkin / 收起 Gherkin (`gherkin`) and 下載 .feature

## How to get to it (user POV)

1. Open the home page.
2. On the card 阿爾卑斯租車, choose 打開.
3. In the sidebar 工作區, choose 情境.
4. Choose 中型車合約的月付.
5. Read the prose. Choose 打開 Gherkin.
6. Use the sentence link when you want the trace, not as part of the pass check beyond its href.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs scenarios
```

Selectors:

- Article 阿爾卑斯租車, link 打開, sidebar link 情境 with `aria-current="page"`, `getByTestId("scenario-screen")`.
- `getByRole("button", { name: "中型車合約的月付" })`. If it is missing, stop.
- `getByTestId("scenario-prose")` contains 897.80. If it does not, stop. Do not assert a different amount.
- `getByTestId("gherkin")` count 0. Screenshot `prose-only.png`.
- `getByRole("button", { name: "打開 Gherkin" })`, then `gherkin` is visible and contains Scenario or 情境. Screenshot `gherkin-open.png`.
- `getByTestId("scenario-screen").getByRole("link").filter({ hasText: /句/ }).first()` href matches `/w/alphorn/trace?node=sentence:`.
- `localStorage["talespec-v2"]` alphorn scenario `SC-midsize` prose contains 897.80.

## Gotchas

- Gherkin is hidden on arrival. A check that requires `gherkin` before the click fails, and the failure is the journey, not a reason to render it open.
- 897.80 belongs to the alphorn scenario `SC-midsize`. The cinema workshop does not have that prose. Do not retarget the journey.
- 下載 .feature starts a browser download of `alphorn.feature`. This journey does not need the file. The zip of every artifact is the 成果 screen (`getByRole("button", { name: "下載全部（.zip）" })`), covered by `e2e/artifacts.spec.ts`.
- The sentence link is the user path into 追溯. Clicking it leaves this screen. The pass check is the href plus the saved scenario, not a second feature's board.
