# Story map

The map lays activities left to right and stories in three release lines. 阿爾卑斯租車 is the confirmed sample. 大都會電影院 is still a draft.

Passing this journey means the 阿爾卑斯租車 map shows 步行骨架, 第二次釋出, and 第三次釋出, the tip does not say 這不是甘特圖 until 多說一點 is chosen, and `talespec-v2` then has `alphorn.map.status` `confirmed`.

## Sub-features

- Map canvas (`map-screen`) with release lines named in the screen tip
- Screen tip (`screen-tip`): one line, 多說一點 reveals the rest, 收起提示 hides it (`talespec-ui`)
- Draft banner (`slice-draft`) when the map is not confirmed
- Sentence coverage table; each sentence links to 追溯

## How to get to it (user POV)

1. Open the home page.
2. On the card 阿爾卑斯租車, choose 打開.
3. In the header 工作區, choose 故事地圖.
4. Read the three release names in the tip. Choose 多說一點.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs story-map
```

Selectors:

- Home heading 工作區, article 阿爾卑斯租車, link 打開. URL becomes `/w/alphorn/facilitate`.
- Header `getByRole("navigation", { name: "工作區" }).getByRole("link", { name: "故事地圖", exact: true })` with `aria-current="page"`.
- `getByTestId("map-screen")` contains 步行骨架, 第二次釋出, and 第三次釋出.
- `map-screen` `getByTestId("screen-tip")` does not contain 這不是甘特圖.
- `getByRole("button", { name: "多說一點" })` inside the map, then the tip contains 這不是甘特圖.
- `localStorage["talespec-v2"]` parsed, workshop `alphorn`, `map.status === "confirmed"`.

Screenshots: `home.png`, `map-before-more.png` (the action is still the short tip), `map-after-more.png` (the resulting hint).

## Gotchas

- 大都會電影院's map is a draft (`map.status` `awaiting-confirmation`). 故事地圖 there contains 草案 and 去看電影, and `slice-draft` says 這三條橫線還是草案. The three release names are still on that screen: every map's tip and slice bands use 步行骨架, 第二次釋出, and 第三次釋出. Do not point this journey at the cinema workshop. The storage check expects alphorn `map.status` `confirmed`.
- The alphorn lines are the sample map, not a map built by pressing 用這則故事排地圖. That button only opens the scripted conversation. Demo facilitation does not write sentences or a new map back to the workshop.
- If 多說一點 is missing and the control is 顯示提示 (`screen-tip-show`), `talespec-ui` hid the tip. That is not an empty browser. Clear `talespec-ui` and reload. Do not skip the 這不是甘特圖 assertion.
- The sentence-coverage links go to 追溯. Clicking one leaves the map. This journey stops on the tip.
