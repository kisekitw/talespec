# Mobile layout

The workshop shell is one layout for every screen. The five primary steps stay in the `#10069F` header. Supporting tools live in a side panel that stays closed until 輔助工具 opens it.

Passing this journey means a 390×844 browser shows home with the 工作區 steps visible, 輔助工具 opens the supporting panel, and neither home nor 故事地圖 makes the page wider than the viewport.

## Sub-features

- Header steps 領域故事, 故事地圖, 實例對照, 情境, 成果
- Tool button 輔助工具 (`aria-expanded`, `aria-controls="support-panel"`)
- Side panel with 需求資料, 引導, 重述, 追溯, and a 故事地圖 preview
- Wide panels (story map, tables) stay inside the phone width

## How to get to it (user POV)

1. Set the viewport to 390×844.
2. Open the home page. The five steps are on screen. The supporting panel is not.
3. Choose 輔助工具. The links 需求資料, 引導, 重述, 追溯 appear.
4. Choose 故事地圖. The panel closes and the map is on screen. The page does not scroll sideways.
5. Choose 領域故事, then 去看電影. Nodes, notes, labels, and group boxes stay inside the canvas and do not overlap. 適合畫面 keeps them inside.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs mobile-layout
```

The script sets the viewport itself. The context still starts at 1440×900.

Selectors:

- Home heading 工作區.
- `getByRole("navigation", { name: "工作區" })` is visible, including 故事地圖.
- `getByRole("button", { name: "輔助工具", exact: true })` with `aria-expanded` `false`, then `true`.
- `getByRole("navigation", { name: "輔助工具" })` is hidden until the button is pressed.
- `document.documentElement.scrollWidth` is not greater than `clientWidth` on home and on the map.
- After 故事地圖, the URL matches `/w/metropolis/map` and `map-screen` is visible. The supporting panel is hidden again.

- After the map, 領域故事 → 選擇故事：去看電影. The same canvas geometry check as the domain-story journey: no overlapping actor/object boxes, notes off arrows, nothing clipped after 適合畫面.

Screenshots: `home.png` (panel collapsed), `menu-open.png` (the action), `story-map.png` (the map after the panel closes), `domain-story-canvas.png`.

## Gotchas

- Desktop journeys stay at 1440×900. Do not leave the viewport at 390×844 for another id. This script sets the size only inside this journey.
- Home opens 大都會電影院, the only built-in sample. The shell's nav uses it when no workshop is selected.
- The five steps stay visible at 1440×900. The supporting panel starts closed on desktop too.
