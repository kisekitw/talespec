# Talespec

跟領域專家一起說領域故事的工作臺。句子表是依據，圖、故事地圖、實例對照和驗收情境都從句子長出來。

介面是繁體中文。示範內容用大都會電影院（Metropolis）和阿爾卑斯租車（Alphorn），中英標籤並陳。

## 為什麼做成這樣

跟客戶討論時，Mermaid 不好指著講，Egon.io 不好操作，Gherkin 的 Given／When／Then 業務也看不進去。這張桌子把同一條管子走完：

領域故事 → 使用者故事地圖 → 切片 → 實例對照 → 看得懂的例子（Gherkin 收在後面）→ 句子可以點回去。

規則沿用 [dst-facilitator](https://github.com/kisekitw/dst-facilitator)：文法 G1–G12、需求 R1–R8、切片 SL1–SL8。行為者每則故事只畫一次，工作物件可以重複，活動是帶編號的箭頭。有決策點的故事才進實例對照，一次一則，約 25 分鐘。

## 不用金鑰就能點完

預設是示範模式，不呼叫模型。打開就能走：

1. **引導**：主持人只問工作坊裡該問的問題，句子畫上去。按「從頭示範引導」。
2. **重述**：從頭一句一句念，問「這樣對嗎？」
3. **故事地圖**：風箏層骨幹、步驟、故事，第 1 片是步行骨架。
4. **實例對照**：黃故事、藍規則、綠例子、紅問題。Alphorn 只送「計算月付」和「重算」進去。
5. **情境**：中型車、EUR 40000、48 個月、年利率 3.7% → 每月 897.80 EUR。對應 Alphorn 6 第 2 句（A6-2）。
6. **追溯**：句子、故事、規則、例子、情境，點了兩邊都會亮。

```bash
npm install
npm test
npm run dev
```

畫面在 <http://localhost:3000>。

## 接上模型

有金鑰時，主持人可以改由模型擔任。沒設好就自動留在示範模式。

```bash
# .env.local
AI_PROVIDER=gateway   # gateway | openai | anthropic | demo
AI_MODEL=             # 必填，不寫死模型名稱
# gateway 用 AI_GATEWAY_API_KEY
# openai / anthropic 用 AI_API_KEY
```

模型若提議一句，仍會先過 G1–G12。硬傷（缺了人、動作或工作物件，或把「如果」畫進同一則）不會畫上去。

## 畫面

`docs/screenshots/` 裡有六張：引導、重述、故事地圖、實例對照、情境、追溯。
