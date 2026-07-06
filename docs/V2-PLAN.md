# global-data-atlas MVP 資料查核 + v2 進版計畫

## Context

使用者以 power-atlas(全球電力地圖開源專案)為範本,想做「全球產業分布地圖」。已確認需求:兩層呈現(國家著色圖 → 之後補廠區據點)、AI 研究彙整+每筆引用+人工抽查(不買商用資料庫)、首發三產業(記憶體/功率元件/被動元件)。

**現況(2026-07-06)**:Codex 已做出 MVP,位於 `D:\My-project\global-data-atlas`(= GitHub `forsmileangel/global-data-atlas`,沿用 power-atlas fork 的 git 歷史再蓋新 commit)。本輪任務:**查核 MVP 的資料來源是否可靠,並給出進版方向。**

### MVP 現況盤點

- 產業資料:`src/data/atlas.json`(3 產業、11 國、27 公司),直接打包進 bundle
- 每國有 `strength` 0-100 分數 ×3 產業,地圖(`IndustryMap.tsx`,ECharts choropleth,`nameProperty: 'iso3'`)按此著色
- 每筆國家/公司附**一個**來源 `{label, url, year, confidence}`
- `scripts/validate-atlas-data.mjs`:格式驗證(欄位齊全、ISO 碼、URL 格式、年份範圍、產業 id 參照)
- CI(`update-data.yml` 已改造):push/PR 觸發 validate + build,**原 OWID 月更 cron 已移除**(正確)
- 導覽只剩 產業/國家/公司/關於;電力舊頁面已從導覽移除,但電力檔案仍被追蹤(WorldMap/MixPie/TrendArea/energy.ts + 9 個電力 JSON + `public/data/` 249 國電力資料)
- dist 未被誤 commit(乾淨);Taiwan.tsx 已清空(130B)

---

## 一、資料來源查核結果(結論:骨架可以,資料本體不行)

### 問題一(致命):地圖顯示的數字沒有任何來源

`strength: { memory: 98, power: 42, passive: 72 }` 這類 0-100 分數**不是從任何資料計算的,是生成時的主觀印象分**。掛在旁邊的來源只是公司產品頁(如 Samsung DRAM 產品頁),只能證明「這家公司存在、有賣這類產品」,無法支持任何分數。整張地圖的著色、國家排名、tooltip 數字,全部建立在不可查證、不可更新、不可比較的印象分上。這正是「看起來量化、實際是觀點」的反模式。

### 問題二:來源 URL 是憑記憶生成的,沒有真的開過

抽查 6 個最可疑的深層連結:

| URL | 結果 |
|---|---|
| skhynix.com/products.do | **404**(舊版網站的 JSP 路徑,訓練資料記憶) |
| nanya.com/en/Product/List | **404**(而它是「台灣」整個國家條目的唯一來源) |
| yageo.com/en/About/GlobalOperations | 301 改域名(yageogroup.com) |
| tdk-electronics.tdk.com/en/capacitors/mlcc | 403 擋爬蟲(無法確認) |
| samsungsem.com .../mlcc.do | ✅ 正常 |
| murata.com/en-us/products/capacitor/mlcc | ✅ 正常 |

6 個抽 2 個確定死鏈 → URL 是 pattern 生成、未逐一驗證。validator 只檢查「URL 格式合法」,不檢查「打得開、內容支持該筆資料」。

### 問題三:內容錯誤與系統性缺漏(抽查即中)

- **Western Digital 標 NAND/SSD**:SanDisk 已於 2025 年分拆,NAND 業務歸 SanDisk——資料是過時的訓練記憶
- 中國記憶體只列 YMTC,**漏 CXMT(長鑫,中國 DRAM 主力)**
- **功率元件完全沒有中國公司**(士蘭微/斯達/比亞迪半導體/華潤微/時代電氣)——中國 IGBT 份額已不可忽略
- 歐洲漏 **Nexperia(NLD,分立器件大廠)**;國家層漏 AUT(Infineon Villach 是 SiC 重鎮)、ITA(ST Catania)
- **口徑混淆**:CHE 功率 74 分的語意是「ST 總部在瑞士」,MYS 74 分的語意是「Infineon 在 Kulim 有廠」——同一數字軸混了總部歸屬與製造據點兩種意義

### 做得對的部分(v2 保留)

atlas.json 的註冊表形狀(industries/countries/companies + 雙語 + confidence)、驗證腳本的存在與 CI 掛載、IndustryMap 用 iso3 對應 geo、移除 OWID cron、dist 乾淨、TS 型別完整(`lib/atlas.ts`)。**骨架與流程是對的,要換的是資料本體與驗證深度。**

### 與 Codex 自己的 Notion 文件對照(重要脈絡)

Codex 在 Notion「資料收集方法與驗證規則」中自訂的標準其實是對的:`high` = 公司官網/年報/主管機關一手資料、「先補高可信來源,再追求筆數」、「low 僅作線索,正式分析前需交叉查證」。**問題是執行沒跟上文件**:實際資料裡標 `high` 的南亞連結是 404、strength 分數無來源可撐、confidence 是生成時自評而非查證結果。因此 v2 的定位是「**把 Codex 文件裡的原則機械化成驗證關卡**」(G4 來源等級、link-check 死鏈、G8 哨兵),不是推翻它的方向。Codex 的「後續擴充原則」(每產業擴到 50-100 筆公司樣本後再考慮資料庫)與本計畫 Phase 2 一致。

---

## 二、v2 進版計畫

### 給執行者(Codex)的硬規則

本計畫預設由 Codex 執行。以下規則**不可協商**,違反任一條即整批作廢重來:

1. **禁止發明數字**:任何市佔 %、產能、排名,必須來自你當下真的開啟過的公開網頁;打不開、付費牆、憑訓練記憶的數字一律不得寫入。每個 SourceRef 的 `accessed` 填你實際開啟該頁的日期——這個欄位的意義就是「我開過」的簽名。
2. **research 產出不得直接入庫**:所有 AI 彙整的資料先落 `research/inbox/`,由使用者抽查通過後才 merge 進 `data-src/`。build 只讀 `data-src/`。MVP 這次的死鏈與印象分,病因就是「一次生成直接入庫」。
3. **strength 印象分退場**:v2 上線後,地圖與排名不得再顯示任何無來源的合成分數。
4. **不確定就標 low 並寫 notes**,不要用推算、內插、多來源平均去「補」數字——這是你自己 Notion 文件裡寫的規則,v2 用驗證關卡強制執行。
5. **工程改動照計畫的 schema 做**,欄位名與型別不要自行發明;需要偏離時先停下來,把理由寫進 PR/Notion 讓使用者裁決。
6. **維持你既有的 Notion 記錄慣例**:v2 完成後更新「Global Data Atlas」主頁與「資料收集方法與驗證規則」子頁(驗證規則章節要反映 G1-G15 的新關卡)。
7. **原作者隔離**:對 `upstream`(Standing07/power-atlas)只允許 `git fetch`,禁止任何 push/PR;git push 一律只到 `origin`(forsmileangel/global-data-atlas);部署僅限使用者自己的帳號與網址,與原作者的 powermap.zeabur.app 無任何關聯。保留 LICENSE 與 About 頁的 MIT 出處註明。

任務標記:`[C]` = Codex 可直接執行;`[R]` = research 任務,必須走 inbox→人工抽查→merge 流程;`[審]` = 產出需使用者驗收後才算完成。

### 核心原則:把「印象分」換成「可溯源的市佔」

上游來源(TrendForce/Omdia/Yole 公開新聞稿)給的都是**公司**市佔 → `data-src` 存公司層 ShareTable(每筆對得上來源),國家層數字由 build 腳本用公司總部國聚合推導(`shareByHQ`),純函數、可抽查。地圖從「著印象分」改成「著市佔 %」,tooltip 顯示「來源:TrendForce 2026Q1」。

同時把「產業」細成 **segment**(地圖切換單位):dram / nand / hbm;igbt-mosfet / sic / gan;mlcc / chip-r / inductor。「記憶體 98 分」是誤導性聚合——DRAM 韓國壓倒性、NAND 日美份額大、HBM 近乎三家壟斷。HBM⊂DRAM 不可加總,前端一次只顯示一個 segment。

### 2.1 資料 Schema(新增 `data-src/`,漸進取代 atlas.json 的 countries)

```ts
// data-src/companies.json — 公司主檔(唯一真相源)
interface Company {
  id: string;                    // 'sk-hynix'
  name: string; nameZh?: string;
  hqCountry: string;             // ISO3。ST 填 CHE、Kioxia 填 JPN
  industries: string[];
  aliases?: string[];            // 曾改名/併購必填:Kioxia←Toshiba Memory、SanDisk←WD 分拆、Yageo 併 KEMET
  website?: string; notes?: string;
}

// data-src/{industry}/shares.json — 公司市佔表(per segment,只存最新一期,歷史靠 git)
interface ShareTable {
  industry: string; segment: string;
  basis: 'revenue' | 'capacity' | 'bit';   // v2 一律 revenue
  asOf: string;                            // '2026Q1'
  entries: { companyId: string; pct: number }[];
  othersPct: number;                       // Σentries+others ≈ 100
  sources: SourceRef[];                    // ≥1,至少一筆 kind ∈ research|official|filing
  confidence: 'high'|'medium'|'low'; notes?: string;
}

interface SourceRef {
  url: string; publisher: string; title?: string;
  date?: string;                 // 來源發布日
  kind: 'official'|'filing'|'research'|'wiki'|'news'|'gov';
  accessed: string;              // 抓取日——強制「真的開過」
  archiveUrl?: string;
}

// build 產出 public/data/{industry}/countries.json:
// segments[segId] = { shareByHQ, topCompanies[], companyCount } ← 由 shares+companies 推導
```

廠區據點(Phase 2)的 Site schema、哨兵 Sentinel schema 沿用先前設計(company+city 由 AI 給、**座標由 geocode 腳本解析禁止 AI 填**、point-in-polygon 驗證)。

### 2.2 驗證關卡升級(validate-atlas-data.mjs → build-data.mjs)

現有 validator = 格式檢查(G1 子集)。升級為:

| # | 關卡 | 級別 |
|---|---|---|
| G1 | schema/欄位/ISO3/參照完整性(現有,保留) | error |
| G2 | ISO3 必須存在於 world.geo.json feature 集(否則著不上色) | error |
| G4 | 每筆 ≥1 來源;ShareTable 至少一筆機構級來源(research/official/filing) | error |
| G6 | 每張 ShareTable:Σentries + othersPct ∈ [97, 103] | error |
| G8 | 哨兵(data-driven,`data-src/sentinels.json`) | error |
| G9 | asOf 距今 >8 季 → warning;`--strict`(季度 research 輪)才 error | warn/err |
| G13 | diff guard:對比前次產出,國家/公司數大幅減少即中止 | abort |
| G15 | staged 目錄原子性寫入 + build-info.json(含 warnings,About 頁顯示) | 機制 |
| L | link-check.mjs(獨立腳本,季度手動跑):逐 URL HTTP 檢查,死鏈報告 | report |

哨兵初值(容忍季度波動的寬帶;全綁 shareByHQ):DRAM KOR∈[55,85]、DRAM USA∈[15,35]、DRAM CHN>0(CXMT)、NAND KOR∈[30,60]、HBM KOR∈[70,100]、MLCC JPN∈[40,70]、MLCC TWN∈[5,25]、晶片電阻 TWN∈[30,70]、功率 DEU∈[12,30]、IGBT CHN>5、SiC 之 CHE+DEU+USA+JPN+CHN ≥75、每產業覆蓋國家 ≥6、passive 含 murata、memory 含 CXMT。

### 2.3 資料重建流程(AI 研究,but 這次有閥門)

```
research/prompts/*.md ──(高階模型+web search)──▶ research/inbox/(待審區,不進 build)
                                                        │ review-report.mjs 抽查清單
                        人工抽查(URL 開得了+內容支持該數字+期別一致)
                                                        ▼
                     merge 入 data-src/ ──▶ npm run data(G1-G15)──▶ public/data
```

- **inbox 與 data-src 物理隔離 = 幻覺不入庫的保證**(這次 MVP 的教訓:一次生成直接入庫,死鏈與印象分就進來了)
- Research prompt 硬規則:每個數字附「可公開開啟」的 URL;打不開/付費牆的數字不得用;不確定標 low;禁止推算內插;公司用 companyId、新公司進 `newCompanies[]` 待審
- 抽查:ShareTable 100% 全查(每產業個位數筆);單輪 fail>20% 整批退回改 prompt
- 種子來源:memory→TrendForce 季度稿+Wikipedia fab 清單;passive→TrendForce MLCC 稿+**台日上市公司年報法定揭露**(公開資訊觀測站/EDINET 設備狀況章節,被動元件最可靠來源);power→Omdia Top10 稿+Yole SiC/GaN 摘要

### 2.4 v2 任務分解(標記說明見「給執行者的硬規則」)

**V2-A 內容急救(半天,可先行)**
| 任務 | 分工 | 驗收 |
|---|---|---|
| A1 修已知錯:WD 加 SanDisk 2025 分拆註記並新增 sandisk 條目、補 CXMT/Nexperia/中國功率公司(士蘭微/斯達/比亞迪半導體)、補 AUT/ITA 國家條目 | [R] 每筆附開過的來源 → [C] 落檔 | validate 通過 + 新增筆 URL 全數可開 |
| A2 死鏈修復:SK hynix `products.do`、南亞 `Product/List`、Yageo 改域名(yageogroup.com)——全部換成**當下開過**的 URL,補 `accessed` | [R] | link-check 全綠 |
| A3 UI 加免責:地圖旁標注「目前為編輯評分,量化版本建置中」 | [C] | 三個產業地圖頁皆可見 |

**V2-B 資料換芯(核心,1-2 週)**
| 任務 | 分工 | 驗收 |
|---|---|---|
| B1 `data-src/` 目錄 + schema 型別落檔(§2.1)+ segment 註冊表 | [C](schema 本計畫已定案,不得自行改欄位) | tsc 過、fixtures 可 build |
| B2 三產業 9 segment 的 shares research → inbox → 使用者 100% 抽查 → merge | [R](本計畫的靈魂,不可跳過 inbox) | 每張 ShareTable 有機構級來源、抽查記錄寫入 review-log.md |
| B3 build-data.mjs:G1-G15 + shareByHQ 推導 + staged 原子輸出;fixtures 每 gate 一組壞資料 | [C] → [審](gate 語義由使用者驗收) | 餵壞資料逐一 exit 1、好資料全過 |
| B4 sentinels.json 落檔(§2.2 初值) | [C] 落檔;閾值調整需 [審] | G8 對現有資料全過 |
| B5 UI 改造:Industry 頁 segment tabs + 公司市佔橫條圖;地圖著 shareByHQ %;tooltip/卡片顯示來源與 asOf 徽章;**strength 印象分退場** | [C] | 地圖無任何無來源數字 |
| B6 About 頁:方法論、byHQ 口徑白話說明(Micron 例:美國公司、產能多在台日)、來源清單、免責 | [R] 撰文(口徑說明需查證)→ [C] 落頁 | 使用者讀過認可 |
| B7 上線前 review:全站走查 + 隨機抽 10 個數字回源核對 | [審] | 抽查 10 筆全數來源支持 |

**V2-C 電力遺產處置(決策點,建議 v2 先不動)**
- 現況:電力頁面已從導覽隱藏,但檔案仍在(WorldMap、energy.ts、9 個 JSON、public/data 249 國、build-data.mjs)
- 選項:(a) 未來接回為第二個主題「電力」——符合「任何資料的框架」願景,且它是目前 repo 裡唯一有真資料的主題;(b) 刪除檔案保持乾淨
- 建議:**v2 不動它**(已隱藏、不擋路),等產業資料換芯完成、框架長出 registry 後,v3 再把電力包成一個 topic 接回(屆時它就是框架通用性的最佳試金石)

**Phase 2(據點層)與 Phase 3(季度維運)**:沿用先前設計——sites research 分批(每批 ≤60 筆)、geocode.mjs(Nominatim 1req/s + geocache 進 repo)、point-in-polygon 驗證、site 數合理帶哨兵(memory 前段 25-45、passive ≥40、power ≥35,低於下限=research 不完整)、QUARTERLY-UPDATE.md runbook、**不做 cron 自動改資料**。

### 2.5 端到端驗證方式

1. `npm run data`:G1-G15 全過;fixtures 壞資料逐一確認每個 gate 會擋
2. `node scripts/link-check.mjs`:全部來源 URL 200(或已補 archiveUrl)
3. 本地 preview 逐產業逐 segment 檢查:著色與數字符合常識(DRAM 韓最大、HBM 三家、MLCC 日最大、台灣有國巨、IGBT 中國>5%)——**API 200 ≠ 數字對,要逐欄看**
4. 隨機抽 10 筆點開來源 URL,確認頁面內容真的支持該數字
5. 部署後:深連結 `/country/KOR` 直開、手機 RWD、og 預覽

### 關鍵檔案

- [atlas.json](D:\My-project\global-data-atlas\src\data\atlas.json) — 換芯對象(countries.strength 退場)
- [validate-atlas-data.mjs](D:\My-project\global-data-atlas\scripts\validate-atlas-data.mjs) — 升級為 build-data.mjs(G1-G15)
- [atlas.ts](D:\My-project\global-data-atlas\src\lib\atlas.ts) — 型別與 selector,B1 起改讀 build 產物
- [IndustryMap.tsx](D:\My-project\global-data-atlas\src\components\IndustryMap.tsx) — 著色從 strength 改 shareByHQ
- `data-src/`(新增)— companies.json / {industry}/shares.json / sentinels.json
- `research/prompts/`(新增)— 三產業 research prompt

---

## 附:先前已回答的三個評估問題(摘要)

1. **需要 Fable 嗎?** 不需要。power-atlas 本身就是 Claude Code 一兩天的產物(repo 內有 .claude/launch.json)。高階模型做規劃與資料把關、一般模型(Sonnet/Codex)執行實作即可;max effort 是浪費。本計畫已改寫為執行者中立([C]/[R]/[審]),可直接交給 Codex。
2. **power-atlas 技術棧合理嗎?** 合理且剛剛好:純靜態預編譯 JSON、ECharts 一庫兩用、權威開放資料(OWID/IRENA)、四層驗證關卡+原子寫入+月更 cron。它的資料管線是全 repo 最專業的部分。
3. **套用還是重來?** 資料層必須重來(產業領域沒有 OWID 等價物,要用研究策展管線);前端骨架可借用——Codex 實際採取的「沿用 fork 骨架改造」已成事實,骨架部分可行,問題集中在資料本體(見上方查核)。
