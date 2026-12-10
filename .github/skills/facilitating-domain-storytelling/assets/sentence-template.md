# 句子範本

每一句領域故事都用 `proposeSentence` 提議。

```json
{
  "actorName": "<角色，用對方的詞，不用人名>",
  "verb": "<只有動詞>",
  "objectName": "<工作物件>",
  "receiverName": "<選填：工作物件交給誰（角色）>",
  "receiverPrep": "<選填：給接收者的介詞，預設「給」>",
  "natural": "<念給領域專家聽的一句話>",
  "annotation": "<選填：前提、痛點、小變化、錯誤、邊界、業務規則>",
  "emCandidate": "<選填：有業務規則或判斷點時為 true>"
}
```

## 欄位規則

- 每個詞都要是對方說過或確認過的。要推測的，先問再填。
- `actorName`、`receiverName`：角色、職務或系統（G1）。
- `verb`：只放動詞。不含工作物件（G4），不含「如果」（G5），不寫按鈕或點擊（G8）。
- `objectName`：一句只能記一個工作物件。還有第二個物件時，寫進 `natural`，需要時在註記說明。
- `natural`：念出來要通順，不能有「如果」。
- `annotation`：不另開故事的小變化、前提、痛點。需要另開故事的情況，只寫「之後另講一則」。
- `emCandidate`：只做標記，當下不展開規則。

## 回傳

- `recorded: true`：已記下，會畫上去。接著重述。
- `recorded: false`：沒記下。`problems` 說明哪條規則不合，`reminder` 提醒下一步。改好再提，不要把被退回的版本念給對方聽。

## 重述的說法

> 第〈n〉句：〈natural〉。這是你們用的詞嗎？
