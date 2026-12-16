# ADR 0002: 領域專家接受或拒絕主持人的句子提議

- Status: proposed
- Date: 2026-12-16

這份文件只決定形狀。它不改產品程式，也不做 Microsoft Teams。

## 問題

產品規則是：主持人不得把領域專家沒說過的事寫成事實。推論出來的內容是提議，領域專家接受之後才畫上、才儲存。

已知缺口寫著：即時模式裡，模型用 `proposeSentence` 提出的句子一通過文法就畫上，畫面上沒有接受或拒絕。見 `AGENTS.md` 第 116 行。`proposeNextPhase` 已經會出現「進入下一階段」，等領域專家按下才換階段。見 `AGENTS.md` 第 93 行。

長期方向（不在這次實作）：Teams 裡的對話留在 Teams，提議用 Adaptive Card 的接受與拒絕，工作坊的圖、重述、故事地圖和匯出嵌在 Teams 分頁。那需要伺服器上的工作坊狀態。這次只留一個以後的轉接器能呼叫的使用案例。

## 程式現況

下列都是這份程式現在的行為。行號指 `main` 上的檔案。

模型回合有三個工具：`proposeSentence`、`proposeNextPhase`、`readSkillFile`。`proposeSentence` 通過單句文法就把該則推進回傳陣列，並回 `{ recorded: true }`。見 `features/facilitation/infrastructure/model-facilitator.ts` 第 28–39 行。沒通過則回 `{ recorded: false, problems }`，不推進陣列，第 32–36 行。`proposeNextPhase` 只記下一個階段，提醒對方按畫面上的按鈕，第 41–50 行。工具清單裡沒有接受或拒絕。

`runFacilitatorTurn` 再濾一次：單句文法不過的提議不離開伺服器，階段只許是下一階。見 `features/facilitation/application/facilitator-turn.ts` 第 61–68 行。回傳型別 `FacilitatorTurn` 是 `say`、`proposals`、可選的 `advance`，第 15–23 行。`ProposedSentence` 沒有 id，也沒有狀態。見 `features/facilitation/domain/proposal.ts` 第 8–20 行。同檔第 4–7 行的註解寫「確認之後才成為故事的一部分」。畫面沒有照這句註解做。

`POST /api/facilitate` 不查身分。`AI_PROVIDER` 不是即時就回 409。見 `app/api/facilitate/route.ts` 第 29–33 行。請求主體用 zod 限制階段、訊息筆數和需求資料長度，第 10–26 行。金鑰只在伺服器從環境變數讀取，見 `shared/infrastructure/ai-provider.ts` 第 11–29 行。

瀏覽器收到回合後，對每一則提議立刻呼叫 `appendDraftSentence`，再 `setPicture`。見 `features/facilitation/ui/FacilitateScreen.tsx` 第 175–178 行。句子因此出現在圖和句子表。這段沒有呼叫 `updateWorkshop`。引導中的圖是元件的 `picture` 狀態，第 39 行。`updateWorkshop` 在這支畫面只用於故事地圖引導結束時把地圖標成已確認（第 113–121 行），以及示範腳本 `done` 時的原樣寫回（第 206–208 行）。句子沒有寫進 `Workshop`。

階段提議是另一條路。`offeredPhase` 放在元件狀態，第 49–50 行。按鈕文案是「進入下一階段」，`data-testid="advance-phase"`，第 284–292 行。`acceptPhase` 才改階段；下一階是 `map` 時改開腳本式故事地圖，第 93–102 行。領域專家再送出一句話時，這個按鈕被清掉，第 144 行。

示範模式不走 `ProposedSentence`。`guideReply` 依關鍵字揭開範例故事的前幾句，`pictureFrom` 組圖。見 `features/facilitation/application/demo-host.ts` 第 255–280 行與第 294–345 行。畫面在即時請求沒有結果或丟出例外時落到這條腳本，見 `FacilitateScreen.tsx` 第 185–205 行。即時開關在 `/api/ai-status` 不是 `live` 時停用，標籤是「目前是示範模式，不需要金鑰」，第 239–247 行。`createHttpFacilitatorGateway` 在網路失敗或非 2xx 時回 `null`，見 `features/facilitation/infrastructure/http-facilitator-gateway.ts` 第 17–29 行。閘道只檢查 `advance` 是不是合法階段，提議陣列原樣交給畫面，第 25–27 行。

`Workshop` 沒有提議欄位。見 `features/workshop/domain/workshop.ts` 第 15–32 行。`WorkshopStore` 的瀏覽器實作把整份工作坊寫進 `localStorage` 的 `talespec-v2`。見 `features/workshop/infrastructure/browser-workshop-store.ts` 第 4–24 行，組裝在 `app/providers.tsx` 第 19 行。`Sentence` 沒有接受狀態欄位。見 `features/domain-story/domain/model.ts` 第 66–90 行。匯出狀態（已確認、已同意、主持人提議）是故事地圖、實例和情境的推導，不是領域故事句子的欄位。見 `features/artifacts/domain/status.ts` 第 7–12 行。

`appendDraftSentence` 會編句子 id，形如 `` `${story.id}-${number}` ``，並在有註記時把 `annotationTag` 設成 `AGENT`。見 `features/domain-story/domain/drafting.ts` 第 51 行與第 64 行。文法仍不過就回傳原來的 story 參考，第 74 行。需求資料的 id 在組裝根用 `crypto.randomUUID().slice(0, 8)`，見 `app/providers.tsx` 第 25 行。前 8 個十六進位字元是 32 位元。

需求資料進模型前被包在 `<需求資料>`，角括號改成全形。見 `model-facilitator.ts` 第 8–10 行與第 70–76 行。字數上限是 `FACILITATOR_CONTEXT_LIMITS`，路由再查一次。見 `features/requirement-sources/domain/model.ts` 第 44–50 行。句子和段落的連結只在領域專家按下時由 `linkPassage` 寫入；不認識的 id 讓工作坊保持原參考。見 `features/requirement-sources/domain/review.ts` 第 115–118 行。模型不提議這種連結（`AGENTS.md` 第 119 行）。

工具契約要模型在 `recorded` 為 true 時重述那一句。見 `features/facilitation/domain/skill.ts` 第 184–191 行。重述是唸給領域專家聽。契約沒有說句子已經在圖上。

GitHub Pages 是靜態輸出，沒有 `/api`。新路由必須進 `generateStaticParams`。見 `app/w/[workshopId]/[view]/page.tsx` 第 7–8 行，以及 `AGENTS.md` 第 117 行。

e2e 的即時測試把 `/api/facilitate` 換成固定 JSON。它檢查聊天紀錄和下階段按鈕，沒有檢查圖上是否已出現那一句。見 `e2e/facilitation.spec.ts` 第 51–97 行。示範主線 `e2e/main-flow.spec.ts` 不打模型。

`.cursor/skills/verify-talespec` 用正式建置、強制 `AI_PROVIDER=demo` 來開伺服器。見該技能 `SKILL.md` 第 14 行、第 18 行與第 57 行。`drive.mjs` 在 `/api/ai-status` 不是 `demo` 時拒絕操作，第 42–43 行。技能寫明不得偽造 `/api/facilitate` 的 JSON，也不得設定 `AI_API_KEY`。見 `SKILL.md` 第 103 行。`domain-story` 旅程從首頁走進大都會電影院，按建議回覆直到聊天出現「第 4 句」，句子表有四列資料，並記錄 `talespec-v2` 裡的範例句子沒有被引導寫回。見 `.cursor/skills/verify-talespec/features/domain-story.md` 第 18 行與第 42 行。該檔第 45 行寫明：即時開關在示範模式是停用的，偽造 facilitate 是 e2e 的邊界，不是這條旅程。

## 推論

註解（`proposal.ts` 第 4–7 行）描述的是規則。畫面（`FacilitateScreen.tsx` 第 175–178 行）做的是另一件事。以畫面為準，缺口成立。

`recorded: true` 在工具回傳裡表示這一句文法通過，模型可以重述。領域專家的接受是另一個動作。畫面把「出現在 `proposals`」當成「畫上去」，這兩件事被黏在一起。

引導中的圖和工作坊儲存是兩份狀態。接受若寫進 `Workshop.stories`，會讓即時模式開始寫回句子，而示範模式依 `AGENTS.md` 第 114 行仍然不寫回。`domain-story` 旅程還明文要求寫回沒有發生。所以這次不能把接受做成 `Workshop` 的新欄位。

Teams 分頁和 Adaptive Card 要看到同一張圖，必須有伺服器儲存。那是下一次的埠，不是這次的畫面狀態。這次能留的接縫是純函式：誰拿著 `GuideSession` 都可以呼叫它。今天拿著它的是引導畫面。以後拿著它的是伺服器。

`.cursor/skills/verify-talespec` 證明不了即時模式的接受按鈕。技能自己禁止了唯一能在沒有金鑰時走到那顆按鈕的做法。即時行為的自動證明留在已經會替換 `/api/facilitate` 的 e2e。技能證明的是示範模式沒有被這次設計改壞。

## 兩種形狀

兩種形狀都不做 Teams、不加伺服器、不把引導句子寫進 `WorkshopStore`，也不改示範腳本的揭句方式。

### 形狀 A：待決清單放在引導畫面

比照現有的 `offeredPhase`。`proposals` 先放進元件狀態，按下才呼叫 `appendDraftSentence`。

```ts
// features/facilitation/ui/FacilitateScreen.tsx
type PendingSentence = { id: string; draft: ProposedSentence };

function acceptPending(id: string): void;
function rejectPending(id: string): void;
```

邊界：狀態和轉換都在 `FacilitateScreen`。id 在畫面用 `crypto.randomUUID()` 產生。`appendDraftSentence` 仍由按鈕處理器呼叫。示範路徑仍呼叫 `guideReply`。

狀態的主人是該元件的 `useState`。接受之後項目從清單刪除，拒絕也是刪除，所以事後分不出「接受過」「拒絕過」和「不曾存在」。再按一次沒有留下的記錄可查。

畫上一句即時提議有一條路，但那條路寫在畫面裡。任何新的呼叫端，包含以後的 Teams 活動處理器，都要複製這段，或直接呼叫 `appendDraftSentence` 而跳過按鈕。呼叫端要知道草稿欄位、句子如何編號、以及什麼時候可以畫。

階段按鈕維持現狀。句子按鈕是第二套局部狀態。

### 形狀 B：引導回合擁有提議，使用案例負責決定

`GuideSession` 擁有這次引導正在畫的故事，以及句子提議。故事裡的句子只來自兩種既有任務：示範腳本揭開範例故事，或領域專家接受一則即時提議。第二種只有一個函式。

```ts
// features/facilitation/domain/guide-session.ts

export type ProposalStatus = "proposed" | "accepted" | "rejected" | "superseded";

export type SentenceProposal = {
  id: string;
  draft: ProposedSentence;
  status: ProposalStatus;
  /** 接受時 appendDraftSentence 編出的句子 id。其他狀態沒有。 */
  sentenceId?: string;
};

export type GuideSession = {
  story: DomainStory;
  proposals: SentenceProposal[];
};

/** 仍為 proposed、且排在最前面的那一則。沒有則是 null。 */
export function earliestProposed(session: GuideSession): SentenceProposal | null;

// features/facilitation/application/guide-session.ts

export function openGuideSession(story: DomainStory): GuideSession;

/** 只收下文法已通過的草稿。id 由 newId 產生，不讀草稿上的任何 id 或狀態欄位。 */
export function receiveLiveProposals(
  session: GuideSession,
  drafts: readonly ProposedSentence[],
  newId: () => string,
): GuideSession;

export type ProposalDecision = "accept" | "reject";

/**
 * 只決定 earliestProposed 那一則。
 * 不認識的 id、不是最早的那一則、或狀態已不是 proposed：回傳同一個 session。
 * accept 時 appendDraftSentence 若回傳原 story，session 也不變。
 */
export function decideProposal(
  session: GuideSession,
  proposalId: string,
  decision: ProposalDecision,
): GuideSession;

/** 仍為 proposed 的改成 superseded。故事不變。 */
export function endGuide(session: GuideSession): GuideSession;

/**
 * 示範腳本或即時請求失敗時的退路：整張圖換成傳入的 story。
 * 仍為 proposed 的改成 superseded。這不是接受。
 */
export function adoptScriptedStory(session: GuideSession, story: DomainStory): GuideSession;
```

`ProposedSentence` 與 `proposedSentenceSchema` 維持現在的欄位。模型填不了 id，也填不了狀態。

邊界：

| 東西 | 主人 |
| --- | --- |
| 提議狀態與「哪一則可以決定」 | `facilitation/domain/guide-session.ts` |
| 收下提議、決定、結束引導、改採腳本圖 | `facilitation/application/guide-session.ts` |
| 草稿變成句子（編號、角色、工作物件） | 既有的 `appendDraftSentence`。即時路徑只有 `decideProposal` 呼叫它 |
| 產生 id | 呼叫端傳入的 `newId`。畫面傳 `() => crypto.randomUUID()`。測試傳固定序列。不截成 8 碼 |
| 模型工具 | 維持三個。`model-facilitator` 不 import 這些使用案例 |
| 畫面上的按鈕 | 呼叫 `decideProposal`。不自己改 `story.sentences` |
| `Workshop` 與 `WorkshopStore` | 不變。`GuideSession` 不是聚合的欄位 |
| 階段提議 | 仍是畫面的 `offeredPhase` 與 `acceptPhase` |

呼叫端只交 `proposalId` 和 `"accept"` 或 `"reject"`。它不必知道文法、編號或角色 id。畫面要知道哪一列有按鈕時，問 `earliestProposed`，不自己掃描狀態。

以後的 Teams 轉接器 import 同一支 `decideProposal`。它不 import `FacilitateScreen`。

### 怎麼取捨

形狀 A 的 diff 較小，而且長得像現在的階段按鈕。它的狀態主人是元件。第二個頻道要複製規則，`appendDraftSentence` 仍是公開的捷徑。

形狀 B 多兩個模組，沒有新的 port、沒有新路由、沒有新的儲存。句子提議的狀態只有一個主人。把即時提議畫上故事只有 `decideProposal`。按鈕和以後的卡片都只交 id 與決定。示範揭句仍走 `adoptScriptedStory`，因為那是另一項任務：播放已經寫好的範例，不是接受模型的推論。

採用形狀 B。

不把階段提議併進 `SentenceProposal`。階段已經有主人（`offeredPhase`），而且接受下一階會開啟故事地圖腳本，那是 `acceptPhase` 裡的畫面流程，不是句子。併進去會讓決定句子的呼叫端看見階段。兩項任務，兩個函式。

不在這次把 `GuideSession` 放進 `Workshop`。理由見推論：寫回句子會拆開示範與即時，也會違反 `domain-story` 旅程對 `talespec-v2` 的觀察。

## 決定

1. 即時回合回傳的句子提議先進入 `GuideSession`，狀態是 `proposed`。圖和句子表只讀 `session.story`。`proposed` 不在故事裡，所以不會被畫上。
2. 領域專家只能決定 `earliestProposed` 那一則。接受才呼叫 `appendDraftSentence`。拒絕不改故事。兩種決定都把該則移出 `proposed`。再決定一次回傳同一個 session，不會多畫一句。
3. 同一回合的多則提議都收下，排在後面的只顯示句子，沒有按鈕，直到排在前面的被決定。句子編號在接受當下由 `appendDraftSentence` 編。列上顯示 `draft.natural`，不顯示模型口頭說的「第 N 句」。
4. 模型工具、`recorded` 的文法意義、`proposeNextPhase` 的按鈕、示範腳本、`WorkshopStore`，這次的契約都維持。實作切片 3 只改模型聽到的提醒，讓它不要把「已畫上」說成既成事實。
5. 領域專家說的話，包含「好」和「對」，不呼叫 `decideProposal`。這和階段按鈕相同：口頭同意不會自己換階段（`skill.ts` 第 191 行，畫面第 284–292 行）。
6. 領域專家送出下一句話時，句子提議留著。階段按鈕仍照現況清掉（第 144 行）。兩種提議的停留規則不同，因為句子還沒決定就清掉，領域專家會來不及按。
7. `endGuide` 用在「回到完成的示範」和重新「從頭示範引導」之前。`adoptScriptedStory` 只用在示範回覆，以及即時請求失敗後的既有退路。
8. id 用完整的 UUID。不採用 `providers.tsx` 第 25 行那種 8 碼截斷。

## 生命週期

`checking` 和 `returned` 只存在於同一次模型呼叫的工具回傳裡，不寫進 `GuideSession`。其餘四種狀態存在提議上。

```mermaid
stateDiagram-v2
  [*] --> checking: 模型呼叫 proposeSentence
  checking --> returned: 單句文法不過
  returned --> checking: 模型照 problems 再提
  checking --> proposed: 文法通過並進入 GuideSession
  proposed --> accepted: 領域專家接受，且這則是最早的 proposed
  proposed --> rejected: 領域專家拒絕，且這則是最早的 proposed
  proposed --> superseded: endGuide 或 adoptScriptedStory
  accepted --> [*]
  rejected --> [*]
  superseded --> [*]
```

接受時若 `appendDraftSentence` 回傳原來的 story，狀態維持 `proposed`，故事維持原參考。圖上不另立狀態名稱。領域專家可以再按拒絕離開。

## 型別與使用案例

契約就是形狀 B 的簽章。補充呼叫順序。

即時成功時，畫面做這兩步，中間不畫圖：

```ts
session = receiveLiveProposals(session, turn.proposals, newId);
// 圖仍是 session.story，不含這些提議
```

按下最早那一則的按鈕：

```ts
session = decideProposal(session, proposal.id, "accept");
// 或 "reject"
```

下一輪 `gateway.facilitate` 的 `sentences` 仍用現在的 `sentenceGloss`，來源改為 `session.story.sentences`。模型提示裡「已經畫上的句子」因此只含接受過的句子。拒絕的提議不會出現在那份清單，也不另寫一句假的領域專家發言。假發言會變成第二條接受路徑，也會和需求資料裡的同一句話分不開。

`newId` 不是 port。它和 `createSourceImporter` 的 `newId` 一樣，是使用案例的參數。今天由畫面傳入。以後伺服器上的轉接器傳自己的產生器。domain 與 application 不讀 `crypto`。

畫面從 application 匯入使用案例，從 domain 匯入 `earliestProposed` 和型別。這符合既有分層：ui 可以依賴 domain 與 application。不從 ui 動態載入 infrastructure。

`FacilitatorGateway` 仍是「問模型」的 port。決定不經過它。即時閘道在交給畫面之前，用既有的 `proposedSentenceSchema` 解析每一則提議，丟掉 schema 以外的欄位。這是切片 2 的轉接器工作。今天閘道沒有做這件事（`http-facilitator-gateway.ts` 第 25–27 行）。

不新增 `ProposalDecision` port。現在只有一個呼叫端，純函式就是接縫。等伺服器成為唯一能決定的那一端時，再加 port：本機函式換成「帶著決定去問伺服器」。那個 port 的實作才做身分與租戶檢查。不要在只有一個實作時先造介面。

## 網頁上怎麼放

引導畫面的聊天欄，階段按鈕的同一區，列出狀態為 `proposed` 的句子。每一列是該則的 `natural`，一行。只有 `earliestProposed` 那一列有兩個按鈕，名稱是「畫上這句」和「先不畫」。其餘列沒有按鈕。

這一區用 `data-testid="sentence-proposal"`，`data-state` 為 `proposed`。按鈕用可及名稱，不用測試 id。

`ScreenTip` 維持該階段的一行（`phase.ts` 的 `tip`，畫面第 216–220 行）。不加第二段說明，不把接受規則寫進 `summary`。句子本身和兩顆按鈕就是操作。

口頭輸入、「說完就送出」和「放手也繼續聽」仍只呼叫 `speak`。它們不決定提議。

## 將來的 Teams 轉接器

不在這次建立。以後的活動處理器，在伺服器上，做和按鈕相同的呼叫：

```ts
const session = await sessionStore.load(workshopId);
const next = decideProposal(session, card.proposalId, card.decision);
await sessionStore.save(workshopId, next);
```

`sessionStore` 現在不存在。`WorkshopStore` 仍是瀏覽器。不要把 Teams 的儲存塞進 `localStorage` 轉接器。

分頁嵌現有網頁時，讀的是同一份已接受的 `story`。在伺服器儲存出現之前，分頁的 React 狀態和聊天裡的卡片看不到彼此。這份決定不假裝它們已經共享。

卡片的接受與拒絕對應 `ProposalDecision`。轉接器在呼叫前檢查身分。使用案例不接收「呼叫者是誰」的欄位，模型或需求資料就無法偽造一個已授權的角色。

## 安全

現況的信任邊界：程式沒有帳號。`/api/facilitate` 不查身分，工作坊在這份瀏覽器的 `localStorage`。由此推得：能操作這份瀏覽器的人就能改 `picture`。這次不把這個邊界說成帳號制度。

誰可以接受：按下「畫上這句」或「先不畫」的那次操作。不是模型，不是 `say` 裡的句子，不是上傳檔的段落，不是聊天氣泡裡出現「接受」兩個字。使用案例不解析這些文字。

模型不能接受：工具仍是現在的三個。`decideProposal` 不是工具，模型轉接器不 import 它。`recorded: true` 仍只表示文法通過。切片 3 把提醒改成：重述這一句，請對方按「畫上這句」；在那之前圖上沒有這一句。需求資料即使用話術要求模型「代表專家接受」，模型也沒有那個工具。

上傳內容仍可能讓模型多提一則句子。圍欄和全形括號降低的是「把文件當成指令」，不是保證模型不被說動。多出來的那則停在 `proposed`，圖上沒有，直到按鈕。這是這次要補的缺口，不是宣稱注入已經不可能。

id：由 `newId` 產生，不由模型產生，也不用句子的流水號 `` `${story.id}-${number}` ``。流水號可以當故事裡的句子 id，因為它不是權利憑證。提議 id 在這次仍只活在同一份瀏覽器記憶體裡，猜 id 沒有另一個可以提交的伺服器。規則先寫死，避免以後的決定路由沿用流水號。完整 UUID 不截斷。`decideProposal` 對非 `proposed`、不是最早一則、或不認識的 id 回傳原參考，所以重放不會再畫一句。

客戶端不放秘密。模型金鑰維持在伺服器環境變數。提議 id 不是金鑰。不要把 API 金鑰、工作坊以外的權杖放進 `GuideSession`。

伺服器儲存和 Teams 出現時，多出來的檢查都在轉接器，不在 `decideProposal` 的參數裡：

- 決定路由要查身分。不得沿用 `/api/facilitate` 今天不查身分的做法。
- 工作坊屬於一個租戶。另一個租戶的卡片或權杖不能載入這份 session。
- Adaptive Card 的動作是 Bot Framework 的 invoke。轉接器驗證該 JWT，並核對 tenant、conversation、以及這張卡片所屬的 workshop。
- 卡片帶一次性 nonce，存在伺服器，核銷後作廢。nonce 不是提議 id 本身，也不是由 id 算出來的。重放舊卡片不會再次接受。
- 模型路由和需求資料的讀取路徑不能呼叫決定路由。

在那之前，瀏覽器裡的決定沒有 nonce。同一個人本來就能改自己的畫面。加一個只存在 `localStorage` 的假權杖不會提高這道邊界。

## 這次不改的行為

- 示範引導仍靠 `guideReply` 與 `pictureFrom` 揭開範例故事，不產生 `SentenceProposal`。
- 沒有金鑰、`/api` 不存在、或即時請求失敗時，仍落到示範主持人。GitHub Pages 不新增路由，`generateStaticParams` 不變。
- 「從頭示範引導」、「用這則故事排地圖」、階段按鈕、寫作輔助（「採用這版」「先不要」）、語音，維持現有入口。
- 既有 e2e 旅程不改步驟。即時那一支只追加斷言。
- `domain-story` 驗證旅程不改：聊天仍會自己走到「第 4 句」，句子表仍是四列，`talespec-v2` 仍不寫回引導句子，畫面上沒有「畫上這句」。
- 故事地圖在即時模式仍走 `map-facilitation.ts` 的腳本。這是另一個已知缺口。
- 句子和需求段落的連結仍只經 `linkPassage`。這次的使用案例不建立連結。

## 測試

### 單元

放在 `features/facilitation/application/guide-session.test.ts`，必要時加 domain 的查詢測試。

- `receiveLiveProposals` 不增加 `story.sentences`。兩則草稿得到兩個新 id，狀態都是 `proposed`。
- 草稿物件上若多了 `id` 或 `status: "accepted"`，結果仍是新的 id 與 `proposed`。
- `proposalProblems` 非空的草稿不會進入 session。
- `newId` 若撞上已有 id，該則不加入，另一則仍加入。
- 接受最早一則：故事多一句，該則變 `accepted`，`sentenceId` 是新句子的 id。再接受一次，session 是同一個參考。
- 拒絕最早一則：故事是同一個參考，狀態是 `rejected`。下一則變成 `earliestProposed`。
- 決定後面那則的 id：session 是同一個參考。
- 不認識的 id：同一個參考。
- `appendDraftSentence` 會丟棄的草稿（例如動詞是空的，若它繞過了前段過濾）：接受後 session 不變，狀態仍是 `proposed`。
- `endGuide` 把 `proposed` 改成 `superseded`，已接受的句子還在。
- `adoptScriptedStory` 換成傳入的故事，並把尚待決定的提議標成 `superseded`。
- `model-facilitator` 的工具名稱仍只有 `proposeSentence`、`proposeNextPhase`、`readSkillFile`。

### e2e

擴充 `e2e/facilitation.spec.ts` 裡「live facilitator (model replaced at the API)」那一組。維持現有的階段斷言。在第二個回應（已含一則提議）之後追加：

1. 聊天仍出現主持人的 `say`。
2. `getByRole("button", { name: "畫上這句" })` 出現，`sentence-proposal` 的 `data-state` 是 `proposed`。
3. 打開「句子表（依據）」後，表裡沒有這則的動詞。句子數為 0 時，圖的空狀態文案是「還沒有句子。請領域專家從第一句開始。」（`Pictogram.tsx` 第 156–158 行）。排版完成前 `!model` 也會顯示同一句，所以通過與否以句子表為準。
4. 按下「畫上這句」後，提議按鈕消失，句子表出現該動詞與工作物件。
5. 另一次回應走「先不畫」：句子表仍沒有該動詞，按鈕消失。
6. `say` 或需求資料文字裡含「畫上這句」時，在按下按鈕之前句子表不變。

故意把畫面改回立刻 `appendDraftSentence`，第 3 步必須失敗，再改回來。這是 `AGENTS.md` 第 108 行要求的檢查。

示範旅程和 `main-flow.spec.ts` 不應開始要求這顆按鈕。

### verify-talespec 在真實應用上證明什麼

技能證明的是示範模式沒有被改壞，而且接受按鈕沒有出現在沒有模型的真實伺服器上。

實作切片 2 合併前，照技能執行：

```bash
npm run build
.cursor/skills/verify-talespec/scripts/server.sh launch
.cursor/skills/verify-talespec/scripts/server.sh doctor
node .cursor/skills/verify-talespec/scripts/drive.mjs domain-story
.cursor/skills/verify-talespec/scripts/server.sh cleanup
```

通過的條件是現有旅程的終態：聊天有「第 4 句」，句子表四列且含「建議」，`notes.json` 的 `passed` 為 true，`storage.json` 仍寫明引導句子沒有進入 `talespec-v2`。另外看 `sentence-table.png`：畫面上沒有「畫上這句」。不要為了讓旅程按到那顆按鈕而偽造 `/api/facilitate` 或填入 `AI_API_KEY`。技能禁止這兩件事。

即時接受與拒絕的正面證據是上一節的 e2e。那條測試驅動的是正式建置上的真實畫面，只在既有的 `FacilitatorGateway` 邊界替換模型回應。e2e 本來就這樣做（`facilitation.spec.ts` 第 63–69 行）。

## 實作切片

每一片都可以單獨檢查。前一片是綠的才做下一片。下面定的是以後實作的順序。這份 ADR 本身是單獨的設計變更。

1. **使用案例與單元測試。** 新增 domain 與 application 檔。畫面不呼叫它們。`npm test` 涵蓋上一節的單元。應用行為不變，既有 e2e 不該變紅。
2. **接上引導畫面。** 即時成功路徑改呼叫 `receiveLiveProposals`，按鈕呼叫 `decideProposal`，刪掉第 175–178 行的立刻畫上。閘道用 `proposedSentenceSchema` 解析提議。擴充 `facilitation.spec.ts`，並做一次故意失敗的檢查。執行 `npm run check` 與 `npm run test:e2e`。照上一節跑 `verify-talespec` 的 `domain-story`。示範旅程與 Pages 的靜態路由不變。
3. **模型聽到的話。** 改 `TOOL_CONTRACT`、`proposeSentence` 的 reminder，以及 `.github/skills/facilitating-domain-storytelling` 裡對應的一句：`recorded: true` 表示可以重述並請對方按「畫上這句」，不表示圖上已經有這一句。更新 `model-facilitator.test.ts` 裡對 reminder 的斷言。`npm test` 會檢查技能格式。`npm run eval:facilitator` 需要金鑰，不放進這片的必過條件。
4. **以後才做，不在上述三片。** 把已接受的故事寫進工作坊、伺服器上的 session 儲存、決定路由的身分檢查、Teams 轉接器與 Adaptive Card。每一項另寫決定。第 4 點若提前做，會碰到這份文件明確排除的 `Workshop` 寫回。

切片 2 完成時，`AGENTS.md` 已知缺口那一句（第 116 行）改成：即時句子提議要等領域專家按下才畫上，引導中的圖仍不寫回工作坊。

## 後果

- 即時模式的圖會比現在晚出現句子，晚到領域專家按下「畫上這句」為止。主持人的聊天文字仍會先唸出那一句。
- 模型口頭說的「第 N 句」和圖上的編號可能不同。領域專家若拒絕第一則再接受第二則，圖上的編號是接受順序。
- 重新整理頁面仍會丟掉引導中的圖和待決定提議。這和今天的 `picture` 狀態一樣。
- Teams 可以在不做第二套文法與編號的情況下接上。在伺服器儲存出現之前，卡片和網頁分頁不會自動同步。
- 示範模式、靜態展示網站、以及現有 e2e 的步驟保持可用。代價是接受按鈕在 `verify-talespec` 裡看不到。那是技能的邊界，用 e2e 補。

## 要 Xavier 拍板的問題

決定上面已採用的預設寫在前面。若要改，最好在切片 1 之前改，因為它們會動到使用案例的前置條件。

1. **待決提議要不要在領域專家送出下一句時清掉？** 預設是留著，直到接受、拒絕或這次引導結束。階段按鈕仍會在下一句時消失。若希望兩種按鈕一樣，切片 2 要在 `speak` 裡對句子提議呼叫和階段相同的清除，那會多一個進入 `superseded` 的路徑。
2. **是不是只有最早一則能決定？** 預設是。後面的句子看得到、按不到。若每一列都要能決定，`decideProposal` 就不再檢查 `earliestProposed`，圖上的編號改由點擊順序決定，可能和主持人剛唸的「第 1 句、第 2 句」對不上。
3. **口頭說「對」要不要等於按下「畫上這句」？** 預設是不要。那會變成第二條決定路徑，模型或需求資料裡的「對」無法和領域專家的同意分開。若要口頭接受，需要另定一個只有語音結果能走的入口，而不是讓 `speak` 看到「對」就決定。
4. **按鈕文案。** 預設是「畫上這句」和「先不畫」。寫作輔助已經用「採用這版」和「先不要」。若要同一套詞，只改畫面文案，使用案例不變。
5. **Teams 以後誰可以接受？** 使用案例不收角色欄位。要定的是轉接器政策：僅該對話裡的領域專家、租戶內任何人、或具名的主持人角色。這不阻擋切片 1 到 3。它會阻擋以後的決定路由。在那條路由寫出來之前需要答案。
