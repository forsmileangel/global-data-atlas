# Cloudflare Pages 低調部署 Runbook

> 全篇以 `<PROJECT>.pages.dev` 佔位——**真實專案名與網址不得寫進本 repo 任何檔案**（記在 Notion 私人頁或對話中傳遞）。repo 是 public，寫進來等於自己拆掉低調。

## 為什麼是 Cloudflare Pages

- 純靜態站：免費層靜態請求與頻寬不設硬上限；本站零 Functions/Workers。
- 與同帳號的 Portfolio Tracker（一個 Worker：報價 proxy）**配額零重疊**——tracker 不吃 Pages builds（500 次/月，帳號共用），本站不吃 Workers 請求（100k/日）。前提：**本站永遠不加 Pages Functions**。
- 本站估 ≤30 builds/月（只在 push main 時建置）。純文件 commit 可在訊息加 `[CI Skip]` 跳過建置。

## 已就位的 repo 檔案（部署前確認存在於 `dist/`）

| 檔案 | 作用 |
|---|---|
| `public/robots.txt` | 防索引第 1 層：`Disallow: /` |
| `index.html` 的 `<meta name="robots" content="noindex, nofollow">` | 防索引第 2 層 |
| `public/_headers` 的 `X-Robots-Tag` | 防索引第 3 層 + 安全標頭（CSP/nosniff/frame DENY/referrer/permissions） |
| **沒有** `public/_redirects`、**沒有** `404.html` | 刻意的——CF Pages 對 `/* /index.html 200` catch-all 會觸發 infinite-loop 偵測；無頂層 404.html 時 CF 自動啟用 SPA 模式（資產優先，深連結回 index.html） |

三層防索引是針對不同 crawler 行為的**刻意冗餘**，不要「修掉」任何一層。

## 建站步驟（dashboard，約 10 分鐘）

1. Workers & Pages → Create → Pages → **Connect to Git** → 選本 repo。
2. **Project name 改掉預設 repo 名**：用低調隨機名（小寫+連字號，不含 atlas/global/data 字樣）——此名即 `<PROJECT>.pages.dev` 子網域。
3. Production branch：`main`。
4. Build command：**`npm run data && npm run build`**（讓 G1–G13 資料關卡跑在部署路徑上；資料壞掉 build 就失敗，舊版本繼續在線）。
5. Build output directory：`dist`；Root directory 留空。
6. 環境變數：`NODE_VERSION` = `22`（Production 與 Preview 都套用——CF 舊建置映像預設 Node 18 會讓 Vite 8 直接失敗）。
7. Save and Deploy，等 build 綠（log 應依序出現 data gates → validate:data → tsc → vite build）。
8. 部署後：Settings → Builds & deployments → **Preview deployments 設為 None**（少一類公開 URL + 省共用 builds 配額）。
9. **不綁** custom domain、**不啟用** Web Analytics。
10. 把 production 網址在**對話中**貼給執行者跑下方驗證（不寫進 repo）。

## 部署後驗證（執行者）

```bash
URL="https://<PROJECT>.pages.dev"   # 對話取得，勿落檔
curl -sI "$URL/" | grep -iE "^HTTP|x-robots-tag|content-security|x-content-type|x-frame|referrer-policy|permissions-policy"
curl -sI "$URL/country/KOR" | grep -iE "^HTTP|content-type"          # 200 + text/html（內建 SPA fallback）
curl -s  "$URL/robots.txt"                                            # 兩行 Disallow
curl -sI "$URL/data/world.geo.json" | grep -iE "^HTTP|content-type"  # 200 + application/json（資產未被 rewrite）
curl -sI "$URL/data/memory/countries.json" | grep -iE "^HTTP|content-type"
curl -sI "$URL/data/no-such-file.json" | grep -iE "^HTTP|content-type"  # 預期 200+text/html：前端已用 content-type 守門
```

瀏覽器走查：console 零 CSP violation（首頁 → 地圖 tooltip → /industry/memory 切 tab → /country/KOR 直接重新整理 → /about）；375px 寬度無水平溢出。數週後以 `site:<PROJECT>.pages.dev` 搜尋確認零收錄。

## 疑難

- 深連結 404 → 檢查是否誤加了 404.html 或 _redirects（都不該存在）。
- 想省 builds → 純文件 commit 用 `[CI Skip]`；極端情況改用 `wrangler pages deploy dist`（本地建置直傳，不吃共用 builds）。
- 未來若綁自訂網域：`_headers` 的 X-Robots-Tag 需改成範圍化寫法（只套 pages.dev），屆時再議。
