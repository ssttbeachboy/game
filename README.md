# game

小朋友的遊戲。

## 啾啾快跑 `chick-run/`

用一隻黏土小雞當主角的 3D 跑酷遊戲。

- **360° 看小雞**：拖曳可以旋轉，用滾輪或雙指縮放。
- **三個關卡**，每關約 60 秒：
  - 中和四號公園：終點是國立臺灣圖書館門口
  - 中正紀念堂
  - 沖繩海邊
- **玩法**：吃小蟲、跳過石頭。撞到石頭會扣愛心，也會變慢。
- **變巨大**：吃滿 10 隻小蟲會變巨大 8 秒，巨大時可以把石頭踢飛。
- **道路**：會左右彎，也有上坡、下坡。
- **操作**：
  - 電腦：←→ 換跑道，空白鍵或 ↑ 跳。
  - 手機、平板：左下 ◀＋▲，右下 ▶＋▲。
- **雙人連線**：用 ● ▲ ■ 三個圖形當房間代碼。這個功能只能在 claude.ai 的版本使用。

### 在哪裡玩

| 版本 | 連結 | 雙人連線 |
|---|---|---|
| claude.ai | https://claude.ai/artifact/A66VmxXjoFe3cwHL9tv4KZ （要分享給對方的帳號） | ✅ |
| GitHub Pages | https://ssttbeachboy.github.io/game/chick-run/ | ❌ 只能單人 |

### 技術

- 單一 HTML 檔，用 [Three.js](https://threejs.org/) r128 畫 3D，從 cdnjs 載入。
- 小雞和所有場景都是用程式畫出來的，沒有另外的 3D 模型檔。
- `model.jpg` 是黏土小雞的原型照片。

## 2026 縣市長即時開票 `election/`

非官方的 115 年直轄市長、縣市長開票整理，資料來自中選會。原始碼在 `taiwan-election-2026/`，說明見該資料夾的 README。

- https://ssttbeachboy.github.io/game/election/
