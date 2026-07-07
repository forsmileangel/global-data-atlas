import { atlas, confidenceLabel, type Confidence, type Source } from '../lib/atlas'
import { segmentDefsFor, useBuildInfo } from '../lib/shareData'

const confidenceLevels: Confidence[] = ['high', 'medium', 'low']

export default function About() {
  const sources = dedupeSources([
    ...atlas.countries.map((country) => country.source),
    ...atlas.companies.map((company) => company.source),
  ])
  const buildInfo = useBuildInfo()

  return (
    <div className="mx-auto max-w-4xl space-y-9 pt-8">
      <header>
        <h1 className="text-3xl font-bold text-stone-950">關於 Global Data Atlas</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600">
          這個 repo 由 Global Power Atlas 的 React / Vite / Tailwind / ECharts 靜態網站骨架改寫而來。第一版不做自動爬蟲，而是先建立可信、可讀、可驗證的人工資料集，讓產品方向與資料結構先跑起來。
        </p>
      </header>

      <section>
        <h2 className="text-xl font-bold text-stone-950">資料原則</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Policy title="每筆有來源" body="公司與國家角色都必須附來源 URL，不能只靠印象或二手轉述。" />
          <Policy title="年份要明確" body="同一家公司會因產線、投資與併購改變角色，年份是資料可信度的一部分。" />
          <Policy title="先靜態再擴充" body="MVP 使用 JSON，等欄位穩定後再評估資料庫、爬蟲或後台流程。" />
        </div>
        <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          目前地圖上的 0-100 數字是編輯評分，只能代表 MVP 階段對「相對重要性」的初步整理，不能當作市佔率、產能、營收占比或投資判斷依據。v2 資料換芯會改成由 company-level share table 推導的 segment 國家占比。
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">方法論：市佔數字是怎麼來的</h2>
        <ol className="mt-4 space-y-3 text-sm leading-7 text-stone-600">
          <li className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <span className="font-semibold text-stone-900">1. 公開機構資料</span>
            ：每個分項（如 DRAM、NAND）取自研究機構公開發布的新聞稿（如 TrendForce 季度營收排名），或公司法定揭露文件。付費報告與無法公開查證的數字一律不用；找不到合格來源的分項會標示「建置中」而不是用估計值填補。
          </li>
          <li className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <span className="font-semibold text-stone-900">2. 公司市佔表</span>
            ：來源中的每一筆公司市佔都記錄出處 URL、發布者、期別與實際開啟日（accessed）。人工逐筆核對後才入庫，驗證管線會再次檢查來源等級、佔比加總與合理性哨兵。
          </li>
          <li className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <span className="font-semibold text-stone-900">3. 依總部國彙總（by HQ）</span>
            ：國家佔比 = 該國「總部」公司的市佔合計。<span className="font-semibold">這不是製造地分布</span>——例如 Micron 是美國公司，其產能分布於亞洲多地，但地圖上的美國份額包含 Micron 全部市佔；TrendForce 將含美國子公司 Solidigm 的「SK hynix 集團」整筆計入，本站據此歸入韓國。部分來源未單獨列出中國等地廠商，其佔比併入「其他」。工廠據點地圖是下一階段的建置目標。
          </li>
          <li className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <span className="font-semibold text-stone-900">4. 覆蓋現況</span>
            ：記憶體已量化（DRAM 2025Q4、NAND 2026Q1；HBM 因缺乏免費營收口徑來源暫列建置中）；功率元件與被動元件建置中，期間沿用標注免責的編輯評分。各分項的期別與可信度都顯示在頁面徽章上。
          </li>
        </ol>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">可信度標記</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {confidenceLevels.map((level) => (
            <div key={level} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-stone-950">可信度 {confidenceLabel(level, 'zh')}</h3>
              <p className="mt-2 text-sm leading-6 text-stone-600">{confidenceDescription(level)}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">目前資料範圍</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <Metric label="產業" value={String(atlas.industries.length)} />
          <Metric label="重點國家" value={String(atlas.countries.length)} />
          <Metric label="公司或據點樣本" value={String(atlas.companies.length)} />
        </dl>
        <p className="mt-3 text-sm text-stone-500">資料版本：{atlas.generated}</p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">資料建置狀態</h2>
        {buildInfo ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-stone-600">建置版本：{buildInfo.generated}</p>
            <ul className="grid gap-2 sm:grid-cols-3">
              {atlas.industries.map((industry) => {
                const total = segmentDefsFor(industry.id).length
                const built = buildInfo.perIndustry[industry.id]?.segments.length ?? 0
                const isSkipped = buildInfo.skippedIndustries.includes(industry.id)
                return (
                  <li key={industry.id} className="rounded-xl bg-stone-50 px-3 py-2 text-sm text-stone-700">
                    {industry.shortName}：{isSkipped ? '建置中' : `${built}/${total} 分項已建置`}
                  </li>
                )
              })}
            </ul>
            {buildInfo.unrenderedCountries.length > 0 && (
              <p className="text-xs text-stone-500">
                有市佔資料但地圖暫不能著色的國家：{buildInfo.unrenderedCountries.join('、')}
              </p>
            )}
            {buildInfo.warnings.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
                <p className="font-semibold">資料建置警示</p>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {buildInfo.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-stone-500">尚未執行市佔資料建置（npm run data）。</p>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">主要來源清單</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {sources.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-sm transition hover:border-brand-300 hover:bg-stone-50"
            >
              <span className="block font-semibold text-stone-900">{source.label}</span>
              <span className="mt-1 block text-xs text-stone-500">
                {source.year} · accessed {source.accessed} · 可信度 {confidenceLabel(source.confidence, 'zh')}
              </span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">授權與延伸</h2>
        <p className="mt-3 text-sm leading-7 text-stone-600">
          本站程式碼以 MIT 授權釋出，網站骨架改造自{' '}
          <a
            href="https://github.com/Standing07/power-atlas"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-brand-700 hover:underline"
          >
            Standing07/power-atlas
          </a>
          （MIT License），保留其 Git 歷史與授權脈絡；第三方資料與公司公開資料仍需依各來源條款使用。這個 MVP 的重點是建立可被審查的資料格式，而不是宣稱完整涵蓋全球供應鏈。
        </p>
      </section>
    </div>
  )
}

function Policy({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h3 className="font-bold text-stone-950">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-stone-600">{body}</p>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <dt className="text-sm font-medium text-stone-500">{label}</dt>
      <dd className="mt-1 text-3xl font-bold text-stone-950">{value}</dd>
    </div>
  )
}

function confidenceDescription(level: Confidence) {
  if (level === 'high') return '公司官網、年報、主管機關或產業組織公開資料。'
  if (level === 'medium') return '可信產業媒體或資料庫整理，適合 MVP 展示但後續仍可補一手來源。'
  return '可作為線索，但正式分析前需要再查證或補交叉來源。'
}

function dedupeSources(sources: Source[]): Source[] {
  return [...new Map(sources.map((source) => [source.url, source])).values()]
}
