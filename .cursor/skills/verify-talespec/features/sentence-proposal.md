# Sentence proposal

A live facilitator sentence stays off the picture until the expert accepts it. The verification server has no model, so this journey intercepts the browser's `/api/ai-status` and `/api/facilitate` at the facilitator gateway. The server process stays in demo mode. `domain-story` does not do this.

Passing means one faded proposal is visible, the pictogram does not contain 印出, 畫上這句 puts 印出 on the pictogram, and a 390×844 viewport does not make the page wider than the screen.

## Sub-features

- Pending row (`sentence-proposal`, `data-state="proposed"`) with a grey sentence
- Icon button 畫上這句 and 先不畫
- 全部畫上 stays hidden when only one sentence is pending
- Pictogram (`pictogram`) gains the verb only after accept

## How to get to it (user POV)

1. Open 大都會電影院 from home.
2. Turn on 改由模型主持.
3. Tell the host 客人來買票。
4. See the faded sentence. It is not on the picture.
5. Choose 畫上這句. The picture shows 印出.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs sentence-proposal
```

The script installs the route before navigation. Selectors:

- `getByLabel("改由模型主持")` becomes enabled, then checked
- `getByTestId("sentence-proposal")` has `data-state="proposed"`
- `getByRole("button", { name: "畫上這句" })`
- `getByRole("button", { name: "全部畫上" })` has count 0
- `getByTestId("pictogram")` does not contain 印出, then does
- At 390×844, `scrollWidth - clientWidth` is at most 1

Screenshots: `home.png`, `pending-desktop.png`, `pending-phone.png`, `accepted-desktop.png`, `accepted-phone.png`.

## Gotchas

- Do not add this route to `domain-story`. That journey stays on the scripted demo host.
- The checkbox label is 改由模型主持 only after the intercepted status says live. Before that it reads 目前是示範模式，不需要金鑰.
- Accepting does not write the sentence into `talespec-v2`. The guided picture stays in the page.
