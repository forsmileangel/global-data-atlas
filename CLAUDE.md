# global-data-atlas — Claude 操作規範

## 專案簡介
全球產業資料地圖(Global Data Atlas):呈現記憶體、功率元件、被動元件三個產業在各國的分布。
由 power-atlas(Standing07)fork 改造而來,純靜態 SPA:React + Vite + Tailwind + ECharts + 靜態 JSON,無後端。

## 必讀文件
- `docs/V2-PLAN.md` — v2 進版計畫 + MVP 資料查核結果(2026-07-06,由 Claude 規劃、交 Codex 執行)
- `docs/V2.1-PLAN.md` — v2.1 工程先行輪:review 修正 + build 管線落地(2026-07-07,由 Claude 規劃)
- `docs/V2.2-PLAN.md` — v2.2 資料換芯垂直切片 + 低調上線輪(2026-07-07,由 Claude 規劃;前提是 v2.1 完成)
- `docs/V2.2-CLOSEOUT-PLAN.md` — v2.2 收尾輪:A3 merge→方法論→上線 review→部署→收尾(2026-07-07,含 D1-D4 裁決與哨兵調整,**目前執行中的 plan**)
- `docs/V2.3-PLAN.md` — v2.3 資料補完輪:passive/power 六表 + HBM retry + 條件式全站換芯(2026-07-07;**前提是 V2.2-CLOSEOUT 完成**,含來源可行性偵察與哨兵預授權)
- `docs/WEAKNESS-AUDIT-2026-07.md` — 弱點盤點與補強 roadmap(2026-07-07,Fable+紅隊;梯次1加固包已併入 CLOSEOUT Phase 1.5,v2.4 主軸=據點層)
- `docs/HANDOFF-2026-07-08.md` — **最新交接**:v2.2 收尾輪完成、僅差部署(使用者 dashboard)與審2
- `docs/HANDOFF-2026-07-07.md` — v2.1 輪交接快照
- `docs/HANDOFF-2026-07-06.md` — V2-A 輪交接快照
- Notion:AI 工作區 > Codex > 專案紀錄 > Global Data Atlas(Codex 維護的修改歷程與資料方法文件)

## Plan 交接慣例
- 規劃 session(高階模型)擬定的進版計畫,經使用者核准後**必須落檔到 `docs/`**(如 V2-PLAN.md、V2.1-PLAN.md),並加進上方必讀文件清單——執行者一律讀 repo 內的 plan 檔,不依賴規劃時的對話內容。
- 執行 session 的交接指令固定形式:「依照 docs/<PLAN 檔名> 執行,完成後跑計畫驗收表自驗並回報」。
- 每輪執行完由規劃方(或使用者指定的 reviewer)依 plan 驗收表 review 後才算收尾。

## 🔴 資料紀律(最高優先)

> MVP 的教訓:一次生成直接入庫 → 死鏈 + 無來源的印象分上了地圖。以下規則不可協商。

1. **禁止無來源數字**:任何市佔 %、產能、排名、分數,必須來自當下真的開啟過的公開網頁。`SourceRef.accessed` = 「我開過這頁」的簽名,不得補填未開過的日期。
2. **inbox 隔離**:AI 研究產出一律先落 `research/inbox/`,經使用者抽查後才 merge 進 `data-src/`;build 只讀 `data-src/`。
3. **strength 印象分退場**:不得新增任何無來源的合成分數;過渡期 UI 必須標注「編輯評分」免責。
4. **不確定就標 `confidence: low` + notes**,禁止推算、內插、多來源平均去補數字。
5. **schema 以 `docs/V2-PLAN.md` §2.1 為準**,不得自行增改欄位;要偏離先停下來問使用者。
6. 修改資料後必跑 `npm run validate:data`(之後升級為 `npm run data`);來源連結用 `scripts/link-check.mjs` 檢查。

## 🔴 Git 紀律

- push **只到 `origin`**(forsmileangel/global-data-atlas)。
- `upstream`(Standing07/power-atlas)**只允許 fetch,禁止 push / PR**——那是原作者的 repo。
- 部署只到使用者自己的 Cloudflare 帳號(Pages,低調部署;runbook 見 `docs/DEPLOY-CF-PAGES.md`),與原作者的 powermap.zeabur.app 無關。
- 保留 LICENSE 與 About 頁的 MIT / power-atlas 出處註明。

## 🔴 部署紀律(低調公開)

- **部署網址不得寫進 repo 任何檔案**(HANDOFF/README/註解都不行;記 Notion 私人頁)。commit 前可 `grep -rn "pages.dev"` 自查只有佔位符。
- 三層防索引不得移除:`public/robots.txt`、index.html 的 meta robots、`public/_headers` 的 X-Robots-Tag。
- **不得新增** `public/_redirects` 或頂層 404.html(會破壞 CF Pages 的自動 SPA 模式)。
- 本站永遠不加 Pages Functions(會與同帳號 Portfolio Tracker 的 Worker 共用請求配額)。
- 不綁自訂網域、不裝 analytics、無 sitemap/og image——低調是刻意設計。

## 常用指令
```bash
npm run dev            # 本地預覽
npm run validate:data  # 資料驗證(現行)
npm run build          # production build
npm run lint           # oxlint
```

## 目錄速覽
```
data-src/              # 策展源檔(companies/segments/sentinels + {industry}/shares)——唯一入庫位置
research/prompts/      # 各產業 research prompt
research/inbox/        # AI 產出待審區,不進 build
scripts/               # validate-atlas-data.mjs、link-check.mjs、(規劃中)build-data.mjs
src/data/atlas.json    # 現行資料本體(v2 換芯對象)
src/lib/atlas.ts       # 型別與 selector
public/data/           # world.geo.json + 電力遺留資料(v2 不動,見 V2-PLAN「電力遺產處置」)
```

## 相關資料夾(repo 外)
- `D:\My-project\power-atlas-reference` — 原作者 power-atlas 的唯讀參考 clone(可跑起來對照、拷檔案)
- `D:\My-project\Global Power Atlas` — 殘留空資料夾,可刪

## 驗收習慣
數字上線前逐欄檢查是否符合常識(DRAM 韓國最大、HBM 近三家壟斷、MLCC 日本最大、台灣有國巨、IGBT 中國 >5%)——**validate 通過 ≠ 數字對**;並隨機抽數筆點開來源 URL 確認內容真的支持該數字。
