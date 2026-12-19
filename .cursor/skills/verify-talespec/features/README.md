# Talespec feature map

Journeys for the verification server started by [../SKILL.md](../SKILL.md). Each file is one screen a facilitator actually opens. The observable end state is in that file. Run one journey:

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs <id>
```

The browser starts empty (`talespec-v2` and `talespec-ui` removed once). The script does not write workshop JSON. Evidence lands in `.cursor/skills/verify-talespec/evidence/<id>-<timestamp>/`.

| id | Screen | What a passing run shows |
| --- | --- | --- |
| `domain-story` | 引導, then 重述 | Chat reaches 第 4 句, the sentence table has four rows, replay advances off the sample sentence |
| `story-map` | 故事地圖 | 阿爾卑斯租車 shows 步行骨架 and the three release lines; 多說一點 reveals 這不是甘特圖 |
| `example-mapping` | 實例對照 | The 計算新合約的月付 board shows 中型車 / 897.80, and undo survives a reload |
| `scenarios` | 情境 | 中型車合約的月付 shows 897.80 in prose; Gherkin appears only after 打開 Gherkin |
| `traceability` | 追溯 | One sentence card is selected and 中型車合約的月付 is related; clicking the scenario selects it |
| `mobile-layout` | 工作區 shell at 390×844 | The five steps stay in the header, 輔助工具 opens the supporting panel, and home plus 故事地圖 do not widen the page |
| `sentence-proposal` | 引導, live proposal | A faded sentence stays off the picture until 畫上這句; desktop and phone screenshots |
| `planning-export` | 成果 | Alphorn's zip contains `planning.md` with every meeting section, and the phone page does not widen |

Sample workshops on an empty browser: 大都會電影院 (`metropolis`) and 阿爾卑斯租車 (`alphorn`). 需求資料 is covered by `e2e/requirement-sources.spec.ts`. 成果 is this journey and `e2e/artifacts.spec.ts`. The sample `planning.md` from a passing run is kept at `evidence/planning-export/planning.md`.
