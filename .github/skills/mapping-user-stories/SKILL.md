---
name: mapping-user-stories
description: 用故事地圖（User Story Mapping）排列從領域故事整理出的需求：把風箏層級的需求由左到右排成骨幹，較細的需求依優先順序排在下面，再切出從頭走到尾的第一版與後續版本。用在 Talespec 的「故事地圖」階段，或要排需求優先順序、規劃第一版時。
metadata:
  phases: map
---

# 排故事地圖

## 目的

把前面整理出的需求排成二維地圖：橫向是做事的順序，縱向是先做什麼。再切出最小、但一筆業務能從頭走到尾的第一版。依據《Domain Storytelling》第 11 章第 5 步與 Jeff Patton 的故事地圖；提問的節奏參考 Dean Peters 的 `user-story-mapping-workshop` 技能的概念。

## 輸入

- 領域故事的句子，以及每句是否要由新系統支援。
- 前一階段的需求：層級（風箏、海平面、魚）、來源句子、狀態。
- 需求資料（選填）：只是線索，問過才算。

## 關鍵概念

- **骨幹**：風箏層級的需求，照做事的順序由左到右排。骨幹項目之間不比優先，它們是故事的順序。
- **任務**：骨幹下較細的需求，越上面越先做。
- **第一版（步行骨架）**：每個骨幹項目下各取最先做的那一則，合起來能走完整個流程。
- **切片**：橫線，把地圖分成第一版、第二版、第三版。
- 用語：故事地圖裡說「骨幹項目」，不說「活動」，避免和領域故事的動作搞混（第 7 章）。

## 對談方式

和 `facilitating-domain-storytelling` 技能相同：一回合一題、要對方做決定時才給編號選項並標「（建議）」、換步驟前先做收尾摘要。

## 做法

開頭說大約有五題。能從句子和需求回答的題目，說明依據哪幾句，請對方確認後跳過。

- [ ] **範圍**：這張地圖涵蓋整個產品、一個功能區，還是一段流程？
- [ ] **使用者**：一個角色，還是幾個角色走同一條流程？角色名稱沿用領域故事的行為者。
- [ ] **骨幹**：用風箏層級需求排出骨幹，請對方確認順序與增刪。做法見 [references/backbone-from-sentences.md](references/backbone-from-sentences.md)。
- [ ] **任務**：每個骨幹項目下排較細的需求，問哪一則最先做。
- [ ] **切片**：先切第一版，再切第二、第三版。做法見 [references/release-slicing.md](references/release-slicing.md)。
- [ ] **收尾**：照 [assets/story-map-template.md](assets/story-map-template.md) 整理，列出待驗證的推測，請對方確認。

骨幹項目和任務都要標來源句子。沒有來源句子的，不放上地圖，改問要不要補一句故事。

## 常見錯誤

- 只排成一長條清單，看不出做事的順序。
- 用技術分層（畫面、後端、資料庫）當骨幹。骨幹是使用者做的事。
- 第一版只把某一欄做完整，其他欄空著。第一版要每一欄都有。
- 一開始就把所有邊界情況和驗收條件排上去。先排骨幹和主要任務。
- 自己想出骨幹項目。骨幹必須對得到領域故事的句子。
- 排上日期或工時。地圖只表示先後。

## 參考資料

- [references/backbone-from-sentences.md](references/backbone-from-sentences.md)：從句子排出骨幹與任務
- [references/release-slicing.md](references/release-slicing.md)：第一版與後續切片
- [assets/story-map-template.md](assets/story-map-template.md)：故事地圖的產出格式
- 方法出處：Jeff Patton，《User Story Mapping》（O'Reilly，2014）；《Domain Storytelling》第 7、11 章。提問節奏參考 Dean Peters 的 `user-story-mapping-workshop` 技能（deanpeters/Product-Manager-Skills）的概念，以 Talespec 自己的文字寫成。
