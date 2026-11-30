# Inkscape 向量繪圖小學堂（國小高年級・12 週）

上課用的互動教學網站，包含**第 1～12 週全部內容**。如果之前已經上傳過第一批（第 1～6 週），照下面「二、之後更新」整包覆蓋就可以。

- 純靜態網頁（HTML／CSS／JavaScript），不需要伺服器、資料庫或登入。
- 不蒐集學生資料。學生勾選的「我完成了」只存在該台電腦的瀏覽器裡。
- 對應軟體：Inkscape 1.4.4、Scratch 3 線上版。

---

## 一、放到 GitHub Pages（第一次）

### 1. 建立儲存庫
1. 登入 GitHub，按右上角 **＋ → New repository**。
2. **Repository name** 輸入英文名稱，例如 `inkscape-class`。
3. 選 **Public**。（免費帳號的 GitHub Pages 只能從公開的儲存庫發布，網站網址任何人都能開啟。）
4. 按 **Create repository**。

### 2. 上傳檔案
1. 在新的儲存庫頁面按 **uploading an existing file**（或 **Add file → Upload files**）。
2. 把解壓縮後資料夾**裡面的所有東西**（`index.html`、`w01.html`…、`assets` 資料夾、`files` 資料夾、`README.md`）一起拖進網頁。
   - 要拖的是「資料夾裡面的內容」，不是外層資料夾本身，`index.html` 才會在最上層。
   - 檔案比較多，請等上傳進度跑完。
3. 最下面按 **Commit changes**。

### 3. 開啟 GitHub Pages
1. 到儲存庫的 **Settings → Pages**。
2. **Build and deployment → Source** 選 **Deploy from a branch**。
3. **Branch** 選 `main`，資料夾選 `/ (root)`，按 **Save**。
4. 等 1～3 分鐘，重新整理這一頁，上方會出現網址，例如
   `https://你的帳號.github.io/inkscape-class/`

### 4. 測試
用電腦教室的瀏覽器打開網址，檢查：
- [ ] 首頁的 12 週課程地圖正常顯示，每一週都點得進去。
- [ ] 第 3、4 週「體驗區」可以拖節點；第 5 週可以用滑鼠畫曲線；第 6 週形狀運算按鈕有反應。
- [ ] 第 7 週抽卡機、剪影測試；第 8 週造型輪播；第 10 週日夜切換；第 11 週按鈕按下，都有反應。
- [ ] 範本卡片點開後有步驟圖，「下一步」可以切換。
- [ ] 「下載完成範例 SVG」「描圖練習檔」可以下載，並用 Inkscape 1.4.4 開啟。
- [ ] 右上角「🔍 大字」可以放大字體（投影用）。

---

## 二、之後更新（例如從第一批換成完整版）
1. 進入儲存庫，**Add file → Upload files**。
2. 把新版的所有檔案拖進去（同名檔案會被覆蓋）。
3. **Commit changes**，等 1～3 分鐘後重新整理網站。看不到新內容時，按 `Ctrl + F5` 強制重新整理。

---

## 三、自己修改文字
每一週是一個 HTML 檔，可以用記事本或 VS Code 打開修改，存檔後再上傳覆蓋。

| 想改的內容 | 檔案 |
| --- | --- |
| 首頁 | `index.html` |
| 第 N 週 | `w0N.html`（例如第 3 週是 `w03.html`） |
| 工具箱（節點圖鑑、快捷鍵、配對遊戲） | `tools.html` |
| 教師專區（課堂計時器） | `teacher.html` |
| 網站顏色、字體大小 | `assets/css/style.css` |
| 範本完成檔、描圖練習檔 | `files/` 資料夾 |

> 範本的步驟圖和文字在同一個檔案裡。只改文字很安全；改到 `<svg>`、`<g class="st"` 開頭的圖形程式碼前，請先備份。

---

## 四、資料夾結構
```
index.html          首頁（課程地圖）
w01.html ~ w12.html 第 1～12 週
tools.html          工具箱
teacher.html        教師專區（課堂計時器）
assets/css/         樣式
assets/js/          互動功能（common.js、sims-basic.js、sims-paper.js、sims-extra.js、trace-data.js）
assets/vendor/      paper.js（體驗區的繪圖引擎，MIT 授權）
files/              範本完成檔、描圖練習檔（Inkscape SVG）
```

## 五、注意事項
- GitHub Pages 的網址是公開的，網站內容請不要放學生姓名、照片等個人資料。
- 所有範例圖形都是原創，沒有使用品牌標誌或卡通人物。
- 體驗區使用 [paper.js](http://paperjs.org/)（MIT 授權），已放在 `assets/vendor/`，不需要連外網。
