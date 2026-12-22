<p align="center">
  <img src="icons/icon-192.png" width="96" height="96" alt="看我說圖示">
</p>

<h1 align="center">看我說</h1>

<p align="center">
  在很吵、不能出聲或說不出話的時候，打字給對方看。
</p>

<p align="center">
  <a href="https://github.com/ivantw829/kan-wo-shuo/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/ivantw829/kan-wo-shuo/pages.yml?branch=main&label=%E6%B8%AC%E8%A9%A6%E8%88%87%E9%83%A8%E7%BD%B2" alt="測試與部署"></a>
  <img src="https://img.shields.io/badge/Web-PWA-3d3d3d" alt="Web PWA">
  <img src="https://img.shields.io/badge/%E7%9B%B8%E4%BE%9D%E5%A5%97%E4%BB%B6-0-3d3d3d" alt="零相依套件">
  <img src="https://img.shields.io/badge/%E8%B3%87%E6%96%99-%E5%8F%AA%E5%AD%98%E5%9C%A8%E6%9C%AC%E6%A9%9F-FFD500" alt="資料只存在本機">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3d3d3d" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://ivantw829.github.io/kan-wo-shuo/"><b>線上使用</b></a>
  ・
  <a href="#安裝與使用"><b>加入主畫面</b></a>
  ・
  <a href="#本地開發">本地開發</a>
  ・
  <a href="#授權">授權</a>
</p>

<p align="center">
  <img src="icons/og-image.png" alt="看我說：免費線上全螢幕大字溝通工具" width="760">
</p>

---

看我說是輔助溝通的網頁工具。打字後按 Enter，整個螢幕會變成黑底黃字的楷體大字，文字依畫面大小自動縮放，舉起手機就能讓對方看清楚。按一下螢幕回到輸入畫面，剛才的字還在，可以接著改。

整個網站只有一個 `index.html`，沒有建置步驟，也不依賴任何套件。不需要帳號，不連任何伺服器，常用句與紀錄只存在你自己的瀏覽器裡。

## 目錄

- [誰會用到](#誰會用到)
- [功能](#功能)
- [安裝與使用](#安裝與使用)
- [隱私設計](#隱私設計)
- [字型](#字型)
- [圖示設計](#圖示設計)
- [專案結構](#專案結構)
- [本地開發](#本地開發)
- [測試與部署](#測試與部署)
- [AI 輔助維護](#ai-輔助維護)

## 誰會用到

- 聽障或重聽的人。
- 暫時不能說話的人，例如喉嚨手術後、聲帶發炎或剛做完牙科治療。
- 說話有困難的人，例如口吃、失語或選擇性緘默，壓力大時打字比較容易。
- 在很吵的地方，例如演唱會、工地、工廠、機場或運動比賽。
- 需要安靜的地方，例如圖書館、病房或會議中。
- 隔著玻璃窗口或戴著口罩，對方聽不清楚的時候。

## 功能

### 全螢幕大字

- 黑底黃字、楷體，依畫面大小自動縮放，長句會縮小塞進畫面，最小字級還放不下時可以捲動。
- 字級分大、中、小三段，控制的是短句的上限。短句不會撐成一個佔滿螢幕的巨大字，反而比較好讀。
- 「翻轉」會把文字轉 180°，手機平放在桌上時，坐對面的人看到的是正的。
- 全螢幕時右上角也有「字級」和「翻轉」按鈕，不用返回就能調整。按鈕約 4 秒後淡出，電腦上移動滑鼠會再出現，手機要返回後重新進入。
- 換行時優先斷在標點和詞語之間，不會把「洗手間」拆成兩行。需要瀏覽器支援 `Intl.Segmenter`，字會因此縮得太小時改用一般斷行。
- 全螢幕時螢幕不會自動關閉（需要瀏覽器支援 Wake Lock，而且要在 HTTPS 下）。
- 剛進入全螢幕的 0.4 秒內會忽略點擊，避免送出時的按鍵或手指直接把畫面關掉。

### 常用句與最近說過

- 常用句點一下就直接全螢幕，「＋常用」可以把目前的文字存起來。
- 按「管理」後可以拖曳排序，點 × 刪除。手機要拖句子左側的圓點，電腦可以拖整句，鍵盤用 Alt + 方向鍵。
- 「最近說過」會記住最近 15 句，點一下再次全螢幕。
- 刪除常用句或清空最近說過之後，5 秒內可以按「復原」。
- 管理模式下可以把常用句匯出成 JSON 檔，換手機或清掉瀏覽器資料後再匯入，匯入的內容會接在現有常用句後面並去除重複。

### 輸入

- 輸入框的字會自動保存成草稿，重新整理或分頁被系統回收後還在。
- 按「清除」之後，5 秒內可以按「復原」。
- 注音、倉頡選字時按 Enter 只會選字，不會送出。

### 操作方式

| 按鍵或動作 | 作用 |
| :--- | :--- |
| Enter | 全螢幕 |
| Shift + Enter | 換行 |
| 點一下螢幕、Esc | 從全螢幕返回 |
| Alt + 方向鍵（管理模式） | 移動聚焦中的常用句 |
| Delete、Backspace（管理模式） | 刪除聚焦中的常用句 |

## 安裝與使用

| 平台 | 方式 |
| :--- | :--- |
| Android 手機 | 開啟 <https://ivantw829.github.io/kan-wo-shuo/>，按頁面下方的「安裝到主畫面」（或瀏覽器選單的「安裝應用程式」），之後就會像 App 一樣有圖示，離線也能開啟。 |
| iPhone／iPad | 用 Safari 開啟，按頁面下方的「安裝到主畫面」看說明：點「分享」再選「加入主畫面」，找不到「分享」時先點「⋯」。 |
| 電腦 | Chrome／Edge 開啟線上版後，按「安裝到主畫面」或網址列的安裝圖示，就會變成獨立視窗的 App。也可以直接用瀏覽器開啟 `index.html`，但直接開檔案時不會有離線快取。 |
| 自己架設 | 把 `index.html`、`manifest.webmanifest`、`sw.js` 與 `icons/` 放到任何靜態網站空間即可。螢幕常亮與離線需要 HTTPS。 |

已經安裝過（從主畫面開啟）時不會再顯示安裝按鈕。開過一次之後，沒有網路也能使用，加到主畫面會更穩定。備援字型只會快取用過的字，離線時沒用過的字可能改用系統字型顯示。

iPhone Safari 不支援網頁元素的全螢幕，畫面會改成填滿瀏覽器視窗，加到主畫面後開啟就不會有網址列。

## 隱私設計

- 常用句、最近說過、草稿與設定都只存在瀏覽器的 `localStorage`，沒有帳號、雲端同步或分析追蹤。
- 會連網的只有兩件事：從 Google Fonts 載入備援字型，以及 Service Worker 在背景更新網頁。連線失敗不會影響任何功能。
- 瀏覽器停用儲存空間時（例如部分無痕模式），網頁照常運作，只是不會記住資料。
- 要清除所有資料，清掉這個網站的瀏覽器資料即可。

## 字型

網頁會依序使用裝置上已有的楷體：標楷體（BiauKai、DFKai-SB）、楷體-繁（Kaiti TC）、全字庫正楷體（TW-Kai），再到其他楷體。

手機通常沒有內建楷體，這時會改用 Google Fonts 的霞鶩文楷 TC（LXGW WenKai TC）。為了減少下載量只載入粗體，所以手機上的小字也會是粗體。

## 圖示設計

<img src="./icons/icon.svg" width="72" height="72" alt="看我說圖示" align="right" />

圖示是黑底上一筆楷書的「點」，右下角蓋一枚寫著「說」的小印，顏色和全螢幕畫面一樣只用黃 `#FFD500` 與黑。筆畫是從標楷體的字形轉出來的路徑，所以 SVG 不需要字型也能正確顯示。

設計過程中做了四個方案，放在 [`icons/options/`](./icons/options/)：

| 方案 | 設計 |
| :---: | :--- |
| A | 放大裁切的「說」字 |
| B | 「看我說」三字印章 |
| **C** | **一點加小印「說」（目前使用）** |
| D | 黃底黑字的「看」 |

所有圖示都由 [`tools/make-icons.swift`](./tools/make-icons.swift) 產生，要修改請改這個腳本再重新產生，不要手動修改 SVG。指令見[重新產生圖示](#重新產生圖示)。

## 專案結構

```text
index.html              整個網頁（HTML、CSS、JS 都在裡面，沒有建置步驟）
manifest.webmanifest    安裝時的名稱、圖示、顏色與安裝視窗截圖
sw.js                   Service Worker，讓網頁離線也能開
robots.txt、sitemap.xml  搜尋引擎收錄設定
icons/                  網頁圖示、社群分享預覽圖 og-image.png、安裝截圖 screenshot-*.png
icons/options/          圖示設計方案 A～D（不會部署）
tools/make-icons.swift  產生圖示的腳本（macOS）
tools/make-screenshots.mjs  產生安裝截圖的腳本
tests/                  Playwright 測試與不用套件的本機伺服器
.github/workflows/      測試通過後部署到 GitHub Pages
.githooks/              commit 訊息格式檢查
```

## 本地開發

網站本身沒有任何相依套件，`package.json` 只給測試用。需要 Node.js 20 以上。

clone 之後先執行一次，啟用 commit 範本與格式檢查：

```bash
git config commit.template .gitmessage && git config core.hooksPath .githooks
```

| 指令 | 說明 |
| :--- | :--- |
| `npm install` | 安裝測試工具 `@playwright/test` |
| `npx playwright install chromium webkit` | 第一次測試前下載瀏覽器 |
| `npm run serve` | 在 port 4173 啟動本機靜態伺服器 |
| `npm test` | 執行端對端測試 |
| `npm run screenshots` | 重新產生 manifest 的安裝截圖（介面改版後執行） |

要在手機上試，可以讓手機和電腦連同一個 Wi-Fi，執行 `npm run serve` 後用手機開 `http://<電腦的 IP>:4173`。這種方式不是 HTTPS，所以螢幕常亮與離線快取不會生效。

直接用瀏覽器開 `index.html` 也能預覽，但部分環境會停用 `localStorage`，相對路徑的圖示也可能不顯示，這是預覽的限制。要完整預覽請用 `npm run serve`。

commit 訊息遵守 [COMMIT_CONVENTION.md](./COMMIT_CONVENTION.md)，格式是 `<類型>(<範圍>): <繁中摘要>`，例如：

```text
feat(phrases): 新增常用句拖曳排序
```

### 重新產生圖示

需要 macOS 與系統內建的標楷體：

```bash
swift tools/make-icons.swift "$(find /System/Library/AssetsV2 -name BiauKai.ttf 2>/dev/null | head -1)" icons/options-new
```

Android 主畫面用的 maskable 圖示，是把 `icon-512.png` 縮小後四周補黑邊：

```bash
sips -Z 410 icons/icon-512.png --out /tmp/m.png && sips -p 512 512 --padColor 000000 /tmp/m.png --out icons/icon-maskable-512.png
```

## 測試與部署

測試用 Playwright，在三種環境各跑一次：

| 環境 | 模擬對象 |
| :--- | :--- |
| Desktop Chromium | 桌面 Chrome |
| Pixel 7 | Android Chrome |
| iPhone 15（WebKit） | iPhone Safari |

開 PR 或推送到 `main` 時，[pages.yml](./.github/workflows/pages.yml) 都會跑測試。`main` 的測試通過後，才會部署到 GitHub Pages。

部署時只發佈網站需要的檔案：`index.html`、`manifest.webmanifest`、`sw.js`、`robots.txt`、`sitemap.xml`，以及 `icons/` 下的 SVG 與 PNG。測試、工具與圖示設計方案都不會公開。新增網站要用的檔案時，要同時加進 workflow 的複製步驟和 `sw.js` 的 `PRECACHE` 清單。

## AI 輔助維護

這個專案用 Claude Code 協助開發。設計規則、程式重點與測試注意事項寫在 [CLAUDE.md](./CLAUDE.md)，例如字級上限、輸入法選字時不能送出，以及哪些行為只能在實機確認。修改程式前建議先讀過一遍。

## 授權

[MIT License](./LICENSE)
