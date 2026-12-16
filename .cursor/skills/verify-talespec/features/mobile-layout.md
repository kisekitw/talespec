# Mobile layout

The workshop shell is one layout for every screen. Below the `md` breakpoint (768px) the sidebar is off the page until 選單 opens it. At 1440×900 the sidebar stays in the page, 240px wide.

Passing this journey means a 390×844 browser shows home with the 工作區 nav hidden, 選單 opens that nav, and neither home nor 故事地圖 makes the page wider than the viewport.

## Sub-features

- Menu button 選單 (`aria-expanded`, `aria-controls="workspace-nav"`)
- Off-canvas sidebar, dismissed by 關閉選單, Escape, or choosing a destination
- Top bar label 工作區 stays on one line
- Wide panels (story map, tables) scroll inside themselves

## How to get to it (user POV)

1. Set the viewport to 390×844.
2. Open the home page. The sidebar links are not on screen. 選單 is.
3. Choose 選單. The links 需求資料 through 成果 appear.
4. Choose 故事地圖. The menu closes and the map is on screen. The page does not scroll sideways.

## Driving it with Playwright

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs mobile-layout
```

The script sets the viewport itself. The context still starts at 1440×900.

Selectors:

- Home heading 工作區.
- `getByRole("navigation", { name: "工作區" })` is hidden until 選單 is pressed, then visible.
- `getByRole("button", { name: "選單", exact: true })` with `aria-expanded` `false`, then `true`. The backdrop is named 關閉選單, so the name match has to be exact.
- `document.documentElement.scrollWidth` is not greater than `clientWidth` on home and on the map.
- After 故事地圖, the URL matches `/w/metropolis/map` and `map-screen` is visible. The nav is hidden again.

Screenshots: `home.png` (sidebar collapsed), `menu-open.png` (the action), `story-map.png` (the map after the menu closes).

## Gotchas

- Desktop journeys stay at 1440×900. Do not leave the viewport at 390×844 for another id. This script sets the size only inside this journey.
- Home opens 大都會電影院, because that card is the first workshop and the shell's nav uses it when no workshop is selected. 阿爾卑斯租車 is not this journey's sample.
- There is no menu on a 1440×900 window. A check that 選單 is visible at the desktop viewport is a failed run, not a missing button.
