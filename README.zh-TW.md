<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/talespec-logo-dark.svg" />
    <img src="docs/assets/talespec-logo.svg" alt="Talespec" width="280" />
  </picture>
</p>

<p align="center">
  從領域故事到故事地圖、例子，以及可以點回去的句子。
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT 授權" /></a>
  <img src="https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <a href="https://github.com/kisekitw/talespec/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/kisekitw/talespec/ci.yml?label=CI" alt="CI 狀態" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> | 繁體中文
</p>

<p align="center">
  <img src="docs/screenshots/01d-story-map-facilitation.png" alt="引導：階段列、主持人對話，以及當場畫出的領域故事" width="820" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/02b-replay-alphorn.png" alt="重述，麵包屑從粗的租車故事進到報價" />
    </td>
    <td width="50%">
      <img src="docs/screenshots/03-story-map.png" alt="故事地圖：骨幹從左到右，以及釋出橫線" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="docs/screenshots/04-example-mapping.png" alt="實例對照便利貼：故事、規則、例子、問題" />
    </td>
    <td>
      <img src="docs/screenshots/05-scenarios.png" alt="具體情境，以及給開發的 Gherkin 和句子追溯標記" />
    </td>
  </tr>
</table>

## Talespec 是什麼

Talespec 是領域故事的工作臺。主持人和領域專家把一件事說成句子。句子表是後面所有東西的依據：

領域故事 → 故事地圖 → 實例對照 → 情境與 Gherkin → 點回那一句

沒有 API 金鑰也能跑。裡頭有兩場示範：電影院和汽車租賃。設好 `AI_PROVIDER` 和 `AI_MODEL` 之後，主持人和寫作幫手可以呼叫模型。模型提議的句子仍要先通過文法檢查才會畫上去。

## 功能

**需求資料。** 上傳手上已有的 Markdown 筆記或 PowerPoint 簡報。每一段、每個項目、每列表格、每頁的每一段文字都成為一個段落，並記得它在哪個標題第幾行，或第幾頁。主持人會猜每一段在講哪一句；領域專家確認了才會連起來。連起來的段落會出現在追溯裡，也會成為 Gherkin 的 `@source:` 標記。即時模式下，主持人也會把它們當成提問的線索。

**引導。** 一次問一件事。排故事地圖可以一題一題問、貼上已知，或先猜一版並把假設標出來。

<img src="docs/screenshots/01-facilitate.png" alt="引導對話和領域故事圖並排" width="720" />

**重述。** 一句一句念，問這樣對嗎。粗故事裡的句子可以打開底下更細的走法。

<img src="docs/screenshots/02-replay.png" alt="售票故事的重述" width="720" />

**故事地圖。** 活動從左到右。故事放在它細化的活動下面。橫線是步行骨架、第二次釋出、第三次釋出。

<img src="docs/screenshots/03-story-map.png" alt="有骨幹和三條釋出線的故事地圖" width="720" />

**實例對照。** 只處理有決策點的故事，一次一則，大約 25 分鐘。黃故事、藍規則、綠例子、紅問題，可以改、拖、復原。規則預設收合並顯示例子數，規則多也能一屏看完；超過五條時，主持人會提議怎麼拆這則故事，可以記成紅色問題。

<img src="docs/screenshots/04-example-mapping.png" alt="實例對照板" width="720" />

**情境。** 先看具體的一筆。給開發的檔案和句子追溯標記收在後面。

<img src="docs/screenshots/05-scenarios.png" alt="一筆租車情境" width="720" />

**追溯。** 需求段落、句子、故事、規則、例子、情境可以互相點回去。

**成果。** 工作坊結束時，按一下就下載一個 zip：一頁摘要、依釋出排序的待辦（Markdown 和 CSV）、通用語言、Gherkin 情境檔，以及追溯對照表。每一項都標著它從哪幾句來；連過需求資料的，也標出原文位置。每一項都有狀態，只有「已確認」和「已同意」代表領域專家同意了。還沒決定的事（草案地圖、待確認的故事、結果未定的例子、主持人提議、還沒看過的需求段落）會在下載前列出來，也寫在摘要裡。

<img src="docs/screenshots/06-trace.png" alt="從句子追到例子" width="720" />

引導輸入框還有語音，以及三個寫作幫手：說深一點、說白話、怎麼說比較好。沒有麥克風或語音模型時，語音會放進一段標明「示範辨識」的文字。

每個畫面開頭有一行提示，可以多看一點或收起來；引導畫面的提示會跟著目前的階段走。

## 線上試玩

**https://kisekitw.github.io/talespec/** 直接在瀏覽器裡玩示範，不用安裝，也不用金鑰。這是 `main` 通過 CI 後自動發布的靜態版本，所以永遠是示範模式（沒有即時模型、沒有語音辨識），你改的內容只存在自己的瀏覽器裡。

## 快速開始

需要 Node.js 20 或更新版本。

```bash
npm install
npm test
npm run test:e2e   # 端對端測試，第一次要先 npx playwright install chromium
npm run dev
```

開啟 http://localhost:3000。

預設是示範模式，不呼叫模型，也不需要 API 金鑰。

## 環境變數

把 `.env.example` 複製成 `.env.local`。下面的名稱是 `shared/infrastructure/ai-provider.ts` 實際會讀的。

| 變數 | 是否必填 | 用途 |
| --- | --- | --- |
| `AI_PROVIDER` | 否 | `demo`（預設）、`gateway`、`openai` 或 `anthropic`。沒湊齊就留在示範模式。 |
| `AI_MODEL` | 即時模式需要 | 模型名稱。程式裡不寫死。 |
| `AI_GATEWAY_API_KEY` | provider 為 `gateway` 時 | AI Gateway 的金鑰。 |
| `AI_API_KEY` | provider 為 `openai` 或 `anthropic` 時 | 供應商 API 金鑰。 |
| `AI_TRANSCRIBE_MODEL` | 否 | OpenAI 語音轉文字的模型名稱。只有 provider 是 `openai` 且已經是即時模式才會用。否則走瀏覽器或標明的示範辨識。 |

## 架構

```mermaid
flowchart LR
  talk[引導] --> sentences[句子表]
  sentences --> diagram[圖]
  sentences --> map[故事地圖]
  map --> examples[實例對照]
  examples --> scenarios[情境與 Gherkin]
  scenarios --> trace[追溯]
  sentences --> trace
```

```text
app/                  Next.js 路由，以及把各層組裝起來的 providers.tsx
  api/facilitate      即時主持人
  api/assist          寫作幫手
  api/transcribe      語音轉文字
  api/ai-status       示範或即時
  w/[workshopId]/[view]
features/             一個功能一個資料夾：domain、application、infrastructure、ui
  workshop/           工作坊本體、示範工作坊、儲存、外框
  domain-story/       故事、文法、層級、圖、重述
  story-map/          故事地圖與排地圖的引導
  example-mapping/    實例對照板
  scenarios/          情境與 Gherkin
  traceability/       追溯
  requirement-sources/ 上傳的 md 和 pptx、段落、和句子的對應
  artifacts/          摘要、待辦、通用語言、Gherkin、追溯表、打包下載
  facilitation/       階段、技能、提議、示範主持、即時主持人、語音
shared/               共用型別、畫面元件、AI 設定
e2e/                  Playwright 端對端測試
evals/                即時模型的主持人技能評估
docs/screenshots/     產品畫面
.github/skills/       即時主持人怎麼帶工作坊
```

句子表是依據。圖、地圖、例子和情境都從它來。

### 主持人的技能

即時模式下，主持人怎麼帶工作坊寫在 `.github/skills/`，不寫在程式裡。每個技能是一個資料夾，格式依 [Agent Skills 規格](https://agentskills.io/specification)：`SKILL.md`（開頭 YAML 有 `name`，要和資料夾同名；`description`；`metadata.phases`：`all` 或逗號分隔的 `scope`、`happy`、`backbone`、`alternatives`、`requirements`、`map`；後面是總覽和各階段檢查清單），加上 `references/`、`assets/`，主持人需要時才打開。

| 技能 | 階段 | 依據 |
| --- | --- | --- |
| `facilitating-domain-storytelling` | 全部 | 《Domain Storytelling》第 2、3、4、6、11 章；參考 Dean Peters `workshop-facilitation` 的概念 |
| `mapping-user-stories` | 故事地圖 | Jeff Patton《User Story Mapping》；《Domain Storytelling》第 7、11 章；參考 Dean Peters `user-story-mapping-workshop` 的概念 |

技能內容都用 Talespec 自己的話寫成，註明出處，但不照抄。

每一輪，伺服器送出目前階段技能的 `SKILL.md` 內文、它們附帶檔案的清單（用 `readSkillFile` 工具讀），以及寫在 `features/facilitation/domain/skill.ts` 的一小段工具約定。模型提議的句子，會先在伺服器檢查單句就能判斷的文法規則；不合規則時，模型會收到原因，改好才重述。改了文字，主持人就照著帶；開發時下一輪生效，正式環境在下一次部署生效。技能格式錯誤、違反撰寫規則（內文不超過 500 行、附帶檔案只往下一層、長的參考檔要有目錄），或有階段沒有技能涵蓋時，`npm test` 會失敗。`npm run eval:facilitator` 會用即時模型跑 `evals/facilitator/` 的情境，有技能和沒技能各跑一次比較。

目前的限制：即使在即時模式，故事地圖階段仍走 `features/story-map/application/map-facilitation.ts` 的固定流程，所以伺服器雖然會載入 `mapping-user-stories`，畫面目前走不到它。改這份技能暫時看不出差別，要等之後的里程碑把這個階段接到即時主持人。

即時模式下換階段：主持人做完收尾摘要後，會提議進入下一階段，畫面出現「進入下一階段」按鈕，領域專家按下才會換。

## 之後要做的

圖的排版還在改。縮到全貌時的句子順序、箭頭交叉，以及動詞是否貼在箭頭上，都還沒有到已出版領域故事圖的程度。

另外：

- 沒有麥克風，也沒有 `AI_TRANSCRIBE_MODEL` 時，語音是一段標明的示範文字。
- 示範模式的主持人、故事地圖問題和三個幫手是固定稿。模型只在即時模式設完整時使用。
- 第三次釋出沒有故事時，那一列仍會顯示。

## 參與

見 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 致謝

- Stefan Hofer 與 Henning Schwentner 的 [Domain Storytelling](https://domainstorytelling.org/)。
- Matt Wynne 的 [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/)。
- Jeff Patton 的 [User Story Mapping](https://www.jpattonassociates.com/user-story-mapping/)。
- 引導的節奏參考 Dean Peters 的 [Product Manager Skills](https://github.com/deanpeters/Product-Manager-Skills)，特別是工作坊引導和使用者故事地圖的筆記。

## 授權

[MIT](LICENSE)
