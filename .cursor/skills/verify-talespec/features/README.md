# Talespec feature map

Journeys for the verification server started by [../SKILL.md](../SKILL.md). Each file is one screen a facilitator actually opens. The observable end state is in that file. Run one journey:

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs <id>
```

The browser starts empty (`talespec-v2` and `talespec-ui` removed once). The script does not write workshop JSON. Evidence lands in `.cursor/skills/verify-talespec/evidence/<id>-<timestamp>/`.

| id | Screen | What a passing run shows |
| --- | --- | --- |
| `domain-story` | 引導, then 重述, then 領域故事 | Chat reaches 第 4 句, the sentence table has four rows, replay advances off the sample sentence, and the 去看電影 canvas has no overlapping or clipped boxes |
| `story-map` | 故事地圖 | 大都會電影院 shows 步行骨架 and the three release lines; 多說一點 reveals 這不是甘特圖 |
| `example-mapping` | 實例對照 | The 自動鎖定可用座位 board shows 想買 3 張 / 只剩 2 個位子, and undo survives a reload |
| `scenarios` | 情境 | 想買 3 張，只剩 2 席 shows 只剩 2 個位子 in prose; Gherkin appears only after 打開 Gherkin |
| `traceability` | 追溯 | One sentence card is selected and 想買 3 張，只剩 2 席 is related; clicking the scenario selects it |
| `mobile-layout` | 工作區 shell at 390×844 | The five steps stay in the header, 輔助工具 opens the supporting panel, home plus 故事地圖 do not widen the page, and the 去看電影 canvas stays clear |
| `sentence-proposal` | 引導, live proposal | A faded sentence stays off the picture until 畫上這句; desktop and phone screenshots |
| `planning-export` | 成果 | Metropolis's zip contains `planning.md` with every meeting section, and the phone page does not widen |

The sample workshop on an empty browser is 大都會電影院 (`metropolis`). 需求資料 is covered by `e2e/requirement-sources.spec.ts`. 成果 is this journey and `e2e/artifacts.spec.ts`. The sample `planning.md` from a passing run is kept at `evidence/planning-export/planning.md`.
