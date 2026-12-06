# 2026 縣市長即時開票（非官方）

115年地方公職人員選舉・直轄市長／縣市長開票整理。**非官方網站，結果以中央選舉委員會公告為準，本站不宣布當選。**

- 網站：https://ssttbeachboy.github.io/game/election/
- DEMO（虛構資料）：https://ssttbeachboy.github.io/game/election/demo.html
- 官方來源：https://vote.cec.gov.tw/2026-local/zh-TW/indexP.html

## 資料來源（已實測 2026-11-28）

| 項目 | 結果 |
|---|---|
| 入口 | `www.cec.gov.tw` → 302 → `vote.cec.gov.tw`，115年選舉計票資訊查詢網站 |
| 縣市長資料 | `https://vote.cec.gov.tw/2026-local/zh-TW/TC/{縣市代碼}000000000000.html`（HTML 片段，非 JSON） |
| 縣市代碼 | 官方 `assets/def/tree-compiled.2026-local.min.json` 的 `_AREAROOT`，共 22 縣市 |
| 欄位 | 號次、姓名、性別、得票數、得票率、推薦之政黨、已送投票所數/總投票所數、資料更新時間（無年份，頁面標示「每分鐘更新」） |
| CORS | `vote.cec.gov.tw` **未提供** `Access-Control-Allow-Origin`，瀏覽器無法直接讀取 |
| 使用規範 | 依中選會「網站資料開放宣言」引用並註明出處 |

## 架構：方案 C（GitHub Actions 擷取 → 靜態 JSON → GitHub Pages）

官方不允許跨域、沒有 Cloudflare 權限，因此：

1. `.github/workflows/election-data.yml`：每輪最長約 55 分鐘，每 2 分鐘依序抓 22 個縣市頁面（間隔 250ms），
   解析、驗證後寫入 `election/data/mayor-2026.json`；**只有資料改變**（或每 10 分鐘心跳）才 commit。
   排程 `*/10` 只負責重新啟動迴圈（GitHub 排程可能延遲）。僅在 2026-11-28 16:00 至 11-29 04:00（台灣時間）運作，全部縣市開票完成即提早結束。
2. GitHub Pages（從 `main` 分支部署）發布更新後的 JSON。
3. 前端每 30 秒讀取 JSON（不重疊請求、失敗保留上次成功資料並顯示警示）。

**實際更新頻率**：官方每分鐘 → 本站擷取約每 2 分鐘 → Pages 部署約 1 分鐘；網頁上看到的資料通常比官方晚約 3–6 分鐘，排程延遲時可能更久。不是每 30 秒更新。

驗證規則：縣市名稱、選舉種類（直轄市長／縣長／市長）、官方首頁標題「115年地方公職人員選舉」、號次唯一、票數為非負整數、已送投票所 ≤ 總數。某縣市失敗時保留該縣市先前資料並標示；全部失敗則不寫檔。票數下降（官方修正）照實呈現。當選只採官方頁面的明確標示。

## 開發

```bash
npm install
npm test          # vitest
npm run build     # 輸出到 ../election（保留 data/）
NODE_USE_ENV_PROXY=1 npm run fetch -- ../election/data/mayor-2026.json   # 手動擷取一次
```
