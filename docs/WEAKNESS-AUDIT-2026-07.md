# global-data-atlas 弱點盤點與補強 Roadmap（2026-07-07）

> 由 Claude（Fable）盤點：自身 session 第一手觀察 + 獨立紅隊掃描合併。定位：**評估文件 + v2.4 之後的補強路線**，不改變已核准的管線（closeout → v2.3 照跑）。核准後落檔 `docs/WEAKNESS-AUDIT-2026-07.md`。

## Context

使用者問「現在這個網站的弱點在哪、怎麼補強」。時點：v2.1/v2.2 Stage B 已 commit、memory research 待抽查、closeout（部署）與 v2.3（資料補完）已排隊。本文件盤點五個面向的弱點，按嚴重度排序，每項給補強方向與建議輪次——已在途的不重複排工。

---

## A. 資料面（產品命脈，最重）

| # | 嚴重度 | 弱點 | 補強 | 輪次 |
|---|---|---|---|---|
| A1 | **高** | **單一來源依賴**：整個市佔模型押在 TrendForce 免費新聞稿上；它改付費政策 → 管線斷炊 | 來源多元化為結構性目標：公司 IR/法說（filing 級）建為第二支柱（v2.3 chip-r 已試此路）；每 segment 在 notes 記「備援來源清單」；政府/交易所法定揭露（公開資訊觀測站/EDINET）系統化 | v2.3 起持續 |
| A2 | **高** | **byHQ 口徑的根本侷限**：地圖畫的是「總部國」不是「製造地」——Micron 算美國，但產能在台/日/新。對「看全球產業分布」的初衷只答了一半，也是最容易被讀者挑戰的點 | **據點層（Phase 2）是真解**：fab/封測點位圖（V2-PLAN 已有 Site schema + geocode 設計）。過渡期靠 About 方法論白話講清口徑（closeout Stage C 已排） | **v2.4 主軸候選** |
| A3 | **高** | **中國系統性低估**：TrendForce 不拆列中國廠（DRAM 的 CXMT 已中招，IGBT 大概率重演）→ 地圖上中國永遠偏小，是來源偏差不是事實 | 短期：UI 對受影響 segment 加透明注記「來源未拆列中國廠商」（誠實補丁）；中期：中文來源系統化（集邦中文稿、財報、招股書）補中國廠商表 | 注記 v2.3 併入；來源 v2.4+ |
| A4 | 中 | **無時間維度**：只存最新一期，歷史靠 git——但趨勢（HBM 爆發、Samsung 復甦）才是產業故事核心 | schema 已支援（asOf per 表）：從 git 歷史或 `history/` 目錄生成趨勢線，UI 加小型 sparkline | v2.5+ |
| A5 | 中 | **新鮮度無自動監看**：G9 只在手動 build 時警告，季度更新全靠人記得 | GitHub Actions **月度 cron：`data --strict` + link-check → 失敗自動開 issue**（只提醒不改資料，符合既定原則） | v2.4（小工） |

## B. 工程面

| # | 嚴重度 | 弱點 | 補強 | 輪次 |
|---|---|---|---|---|
| B1 | 中 | **前端零測試**：fixtures 只護管線；UI 雙模式切換/fallback 分支無自動化測試，之後重構（Stage U、據點層）會裸奔 | vitest + RTL 煙霧測試 5-8 條：shareData content-type 守門、fallback 渲染、雙模式切換、mapRendered 徽章 | v2.4（小工） |
| B2 | 中 | **Bundle 1.48MB 單塊**（echarts 未拆） | manualChunks 拆 echarts（closeout E5 已列選配） | closeout 後 |
| B3 | 低 | **Tooltip HTML 插值**：publisher/國名字串直接插進 ECharts tooltip HTML；資料是策展的所以實際風險低，但缺防禦深度 | 一個 `escapeHtml()` 包住全部插值（等紅隊 file:line 確認範圍） | v2.4（小工） |
| B4 | 低 | 電力死碼（WorldMap/MixPie/TrendArea/energy.ts/i18n 殘留） | V2-C 已排 v3 清理，不提前 | v3 |

## C. 維運/流程面

| # | 嚴重度 | 弱點 | 補強 | 輪次 |
|---|---|---|---|---|
| C1 | **高** | **抽查瓶頸 = 品質防線的單點**：你是唯一 reviewer；季度 × 最多 9 segment 的 100% 抽查會疲勞，疲勞的抽查等於沒有抽查 | QUARTERLY-UPDATE runbook（Phase 3 既定）+ 抽查清單自動生成（review-log 模板腳本化）+ 分級抽查制：同源同格式的續期更新只抽「變動幅度異常」的表，新來源才 100% | v2.4 |
| C2 | 中 | **Notion 鏡像脆弱**（MCP 屢斷） | 接受 repo docs = 唯一真相源；Notion 降級為 checkpoint 摘要（斷線就手貼），不再追求完整鏡像 | 慣例調整 |
| C3 | 中 | **部署後無監看**：不裝 analytics 是低調設計，但站掛了/資料壞了也不會知道 | 最低限度：CF build 失敗通知（內建）+ 月度 cron 內加一條 `curl -sI` 打線上網址驗 200 與 X-Robots-Tag（URL 用 Actions secret 存，不進 repo） | v2.4（小工） |

## D. 安全面

| # | 嚴重度 | 弱點 | 補強 | 輪次 |
|---|---|---|---|---|
| D1 | 中 | CSP/安全標頭已設計未上線 | closeout E1 落地（已排） | closeout |
| D2 | 低 | Actions 用 tag pin（@v4）非 SHA pin；無 npm audit/dependabot | dependabot.yml + CI 加 `npm audit --audit-level=high`（一次設定） | v2.4（小工） |
| D3 | 低 | repo public 與低調的張力 | 「網址不進 repo」紀律已立；repo 轉 private 為使用者選配（closeout E5 已列） | 使用者裁決 |

## E. 產品面

| # | 嚴重度 | 弱點 | 補強 | 輪次 |
|---|---|---|---|---|
| E1 | 中 | **內容厚度**：merge 後也只是「幾張機構表放上地圖」；差異化要靠據點層（A2）＋趨勢（A4）＋雙語 | 據點層優先（v2.4 主軸候選）；趨勢次之 | v2.4/v2.5 |
| E2 | 中 | **英文版 UI 缺席**：資料層 LocalizedText 雙語齊全，UI 只渲染 zh——開英文版邊際成本低、受眾翻倍 | i18n toggle（用現成 `pick(lang,…)`，主要是 UI chrome 文案要補英文） | v2.5 |
| E3 | 低 | 搜尋簡陋、無 og 卡（og 為低調刻意不做） | 維持現狀 | — |

---

## R. 紅隊獨立掃描發現（已合併，全部附 file:line 可定位）

**紅隊抓到、我自己沒列的真缺陷（升級處理）：**

| # | 嚴重度 | 發現 | 修法 |
|---|---|---|---|
| R1 | **中** | **同表 companyId 判重漏洞**：`build-atlas.mjs` 的 checkTableSchema 沒查同一張表內重複的 companyId——同公司列兩次會雙重計數還能過 G6（`scripts/build-atlas.mjs:190-210` 無 seen-set） | entries 迴圈加 seenCompanyIds Set → G1 fail；補一個 `bad-g1-duplicate-company` fixture |
| R2 | **中** | **link-check 掃不到市佔表來源**：`link-check.mjs:4` 只讀 atlas.json；`data-src/{industry}/*.shares.json` 的 `sources[].url`（v2 的命脈）完全沒有死鏈檢查 | link-check 加掃 data-src 全部 shares 表的 sources |
| R3 | **中** | **CF 部署路徑不跑 gates**：CF build 若只設 `npm run build`（closeout E2 現行文字），G1-G13 只存在於 GitHub CI，不在部署路徑——手改壞的產物會未經驗證直接上線 | closeout E2 的 build 指令改為 **`npm run data && npm run build`**（gates 進部署路徑；非 strict，因已接受 stale 來源） |
| R4 | **中（潛伏）** | **畸形產物防禦太淺 + 零 error boundary**：`shareData.ts:31-35` 只驗 2 欄位；產物內任一 segment 缺 `shareByHQ` → render 期 throw；`main.tsx:14-29` 無 `errorElement` → **首頁掉英文錯誤頁**。v2.3 真資料落地前必修 | shareData 補 per-segment 形狀檢查（驗不過回 null → 編輯評分 fallback）+ root route 加中文 errorElement |
| R5 | **高** | **`部署指南.md` 是舊 Zeabur 教學**（教人部到錯平台、依賴 `vercel.json`/`_redirects`、無 noindex）——照走會把低調拆光 | 刪除（closeout E1 的選配清理升為必做） |
| R6 | **中** | **215 檔舊電力 JSON（~4.5MB）會全數上線可被下載**：`public/data/country/` 零呼叫端（`src/lib/data.ts:17` 的 loadCountry 無引用），掛在低調站上是無用的爬取指紋 | 從 repo 移除 legacy `public/data/countries.json` + `country/`（git 歷史保留，v3 要接回電力隨時找得回）；`world.geo.json` 留（live 使用中）——**這是 V2-C「不動」決策的修訂，需你裁決** |
| R7 | 低→中 | **Tooltip 是全站唯一 XSS sink**：ECharts formatter 插值未逸出（編輯評分模式 `IndustryMap.tsx:142` 插 atlas 國名；share 模式 `:84` 插 fetch 來的 publisher——後者將隨 research 管線變成真攻擊面） | 加 `escapeHtml()` 包住全部 tooltip 插值 |
| R8 | 中 | **行動裝置地圖攔截滾動**：兩個 series 都 `roam: true`（`IndustryMap.tsx:106,163`），觸控單指拖曳被地圖吃掉，頁面卡住 | 觸控裝置關 roam 或改雙指手勢 |
| R9 | 低 | CI 供應鏈：Actions tag-pin 非 SHA-pin、無 dependabot、無 npm audit | SHA pin + `.github/dependabot.yml` + CI 加 `npm audit --audit-level=high` |
| R10 | 低 | 搜尋不吃 `aliases`（查「海力士」「KEMET」找不到公司；companies.json 已有欄位沒用上） | searchAtlas 納入 aliases 比對 |
| R11 | 低 | link-check 對 soft-404（200 但內容是找不到頁）盲視；不在 CI | 加內容啟發式；月度 cron 跑（見 A5） |

**紅隊確認良好、不需動作**：無 innerHTML/dangerouslySetInnerHTML、外連全帶 noreferrer、URL 協定有驗、無 CDN 外載、lockfile+npm ci、CI 權限最小化、無機密外洩、死碼已被 tree-shake（不佔 bundle）。

**紅隊點出的元風險（值得記住）**：*「三層 noindex/安全標頭/部署清理都只存在於計畫文件——計畫寫得越細，越容易被誤以為已經做完。」* Closeout 沒跑完之前，這個站不可部署。

---

## 使用者裁決（2026-07-07，三項全採推薦）

1. **梯次 1 加固包併入 closeout**（新增 Phase 1.5，部署前一次修完，不帶已知漏洞上線）。
2. **R6 移除 legacy 電力資料**：從 repo 刪 `public/data/countries.json` + `public/data/country/`（git 歷史保留，v3 接回電力隨時可 checkout）；`world.geo.json` 留用。V2-C 裁決據此修訂。
3. **v2.4 主軸 = 據點層 Phase 2**（自動化殘項當副包隨行）。

## 補強 Roadmap（梯次制，儘量併入已核准管線不加新輪）

### 梯次 1 —「上線前加固包」：併入 closeout 執行（Sonnet，估半天內）【已裁決納入】
全是小工，但都該在部署前完成：
- R1 判重 + fixture、R2 link-check 擴掃 data-src、R4 shareData 驗形 + errorElement、R7 tooltip escape
- R5 刪舊部署指南（連同 closeout 既有的 vercel.json/_redirects 清理）
- R3 closeout E2 文字改 `npm run data && npm run build`
- R9 dependabot + audit + SHA pin
- R6 legacy 電力資料移除（若你裁決通過）
- A3 透明注記（「來源未拆列中國廠商」）順手做

### 梯次 2 — v2.3 照原計畫跑（不變）
六表 research + 條件式換芯 + 舊帳（ITA/Notion/CXMT）。

### 梯次 3 — v2.4：主軸 + 自動化殘項
- **主軸候選：據點層 Phase 2**（解 A2 byHQ 侷限 + E1 內容厚度——產品差異化最大；V2-PLAN 已有 Site schema/geocode/point-in-polygon 設計）
- 自動化殘項隨行：A5 月度 cron（`data --strict` + link-check --strict → 自動開 issue，只提醒不改資料）、C3 線上健康 curl、C1 QUARTERLY-UPDATE runbook + 分級抽查制、B1 前端煙霧測試、R8 行動 roam、R10 搜尋 aliases

### 梯次 4 — v2.5+
A4 歷史趨勢（sparkline）、E2 英文版（資料已雙語，接上 `pick(lang,…)` 即可）、A1/A3 來源多元化深化、B2 echarts 按需匯入瘦身。

## 執行者建議（固定小節）

- 梯次 1 加固包 + 梯次 3 自動化殘項：**Sonnet 5**（全部有 file:line 與明確驗收）
- 據點層 Phase 2：規劃 **Fable**、sites research **Fable/Opus**（geocode 腳本解析、禁 AI 填座標——V2-PLAN 既定）、工程 **Sonnet 5**
- 分級抽查制規則設計：**Fable + 你**
- 本文件核准後的落檔動作（[C]，我來做）：
  1. 全文落檔 `docs/WEAKNESS-AUDIT-2026-07.md`，列入 CLAUDE.md 必讀。
  2. 修訂 `docs/V2.2-CLOSEOUT-PLAN.md`：新增 **Phase 1.5 上線前加固包**（R1 判重+fixture、R2 link-check 擴掃 data-src、R4 shareData 驗形+中文 errorElement、R7 tooltip escape、R9 dependabot/audit/SHA-pin、R6 legacy 電力資料移除、A3 中國注記），E1 的「刪 `部署指南.md`」升必做，E2 build 指令改 `npm run data && npm run build`，驗收表對應加列。
  3. v2.4 主軸（據點層）記入 memory；正式 V2.4-PLAN 等 v2.3 收尾後再規劃。
