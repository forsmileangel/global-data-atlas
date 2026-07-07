import { useState } from 'react'
import { Link } from 'react-router-dom'
import AtlasSearch from '../components/AtlasSearch'
import Flag from '../components/Flag'
import IndustryMap from '../components/IndustryMap'
import {
  atlas,
  companiesForIndustry,
  countriesForIndustry,
  countryByIso3,
  pick,
  type IndustryId,
} from '../lib/atlas'
import { availableSegments, formatAsOf, useIndustryArtifact } from '../lib/shareData'

export default function Home() {
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryId>('memory')
  const currentIndustry = atlas.industries.find((industry) => industry.id === selectedIndustry)!
  const countries = countriesForIndustry(selectedIndustry).slice(0, 6)
  const companies = companiesForIndustry(selectedIndustry).slice(0, 6)
  const sourceCount = new Set([
    ...atlas.countries.map((country) => country.source.url),
    ...atlas.companies.map((company) => company.source.url),
  ]).size
  const { artifact, loading } = useIndustryArtifact(selectedIndustry)
  const mainSegmentDef = artifact ? availableSegments(selectedIndustry, artifact)[0] : undefined
  const mainSegment = mainSegmentDef ? artifact?.segments[mainSegmentDef.id] : undefined
  const shareCountryRows = mainSegment
    ? Object.entries(mainSegment.shareByHQ).sort((a, b) => b[1] - a[1]).slice(0, 6)
    : []

  return (
    <div className="space-y-10 pt-8">
      <section className="grid gap-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-stretch">
        <div className="flex flex-col justify-center rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-brand-700">全球產業資料地圖 MVP</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-stone-950 sm:text-4xl">
            用資料看記憶體、功率元件與被動元件的全球分布
          </h1>
          <p className="mt-4 text-sm leading-7 text-stone-600">
            第一版採用人工整理 JSON，每筆公司與國家角色都保留來源、年份與可信度。先做可展示、可擴充的靜態網站，再決定是否需要資料庫或爬蟲。
          </p>
          <AtlasSearch className="mt-6" />
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            <Stat value={String(atlas.industries.length)} label="產業" />
            <Stat value={String(atlas.countries.length)} label="重點國家" />
            <Stat value={`${sourceCount}+`} label="來源" />
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {atlas.industries.map((industry) => (
              <button
                key={industry.id}
                type="button"
                onClick={() => setSelectedIndustry(industry.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                  selectedIndustry === industry.id
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {pick('zh', industry.name)}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-stone-950">{pick('zh', currentIndustry.name)}</h2>
              <p className="text-sm text-stone-500">{pick('zh', currentIndustry.summary)}</p>
            </div>
            <Link to={`/industry/${selectedIndustry}`} className="text-sm font-semibold text-brand-700 hover:underline">
              查看產業細節
            </Link>
          </div>
          {loading ? (
            <div className="mt-3 flex h-[440px] items-center justify-center rounded-2xl border border-stone-200 bg-white text-sm text-stone-400">
              載入市佔資料中...
            </div>
          ) : (
            <IndustryMap
              industryId={selectedIndustry}
              share={mainSegment ? { label: mainSegmentDef!.label, segment: mainSegment } : null}
              className="mt-3 h-[440px]"
            />
          )}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 className="text-xl font-bold text-stone-950">三大產業概覽</h2>
          <div className="mt-4 grid gap-4">
            {atlas.industries.map((industry) => (
              <Link
                key={industry.id}
                to={`/industry/${industry.id}`}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-stone-950">{pick('zh', industry.name)}</h3>
                    <p className="mt-1 text-sm leading-6 text-stone-600">{pick('zh', industry.summary)}</p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-500">
                    {companiesForIndustry(industry.id).length} 公司
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-950">{pick('zh', currentIndustry.name)}重點國家</h2>
              <p className="mt-1 text-sm text-stone-500">
                {mainSegment
                  ? `依 ${mainSegmentDef?.label} 市佔（by HQ，${formatAsOf(mainSegment.asOf)}）排序`
                  : '依 MVP 編輯評分排序；數值尚非市佔、產能或營收占比。'}
              </p>
            </div>
            <Link to="/industries" className="text-sm font-semibold text-brand-700 hover:underline">
              看全部國家
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {mainSegment
              ? shareCountryRows.map(([iso3, pct]) => {
                  const country = countryByIso3(iso3)
                  return (
                    <div
                      key={iso3}
                      className="flex items-center gap-3 rounded-xl border border-stone-100 px-3 py-2.5"
                    >
                      <Flag iso2={country?.iso2 ?? null} className="text-lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-semibold text-stone-900">
                            {country ? pick('zh', country.name) : iso3}
                          </span>
                          <span className="text-xs font-bold text-brand-700">{pct.toFixed(1)}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                      </div>
                    </div>
                  )
                })
              : countries.map((country) => (
                  <Link
                    key={country.iso3}
                    to={`/country/${country.iso3}`}
                    className="flex items-center gap-3 rounded-xl border border-stone-100 px-3 py-2.5 transition hover:border-brand-200 hover:bg-brand-50/40"
                  >
                    <Flag iso2={country.iso2} className="text-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-stone-900">{pick('zh', country.name)}</span>
                          {country.mapRendered === false && (
                            <span className="shrink-0 rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">未顯示於地圖</span>
                          )}
                        </span>
                        <span className="text-xs font-bold text-brand-700">{country.strength[selectedIndustry]}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${country.strength[selectedIndustry]}%` }} />
                      </div>
                    </div>
                  </Link>
                ))}
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-950">代表公司樣本</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {companies.map((company) => (
            <Link
              key={company.id}
              to={`/companies?focus=${company.id}`}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
            >
              <div className="flex items-center gap-2">
                <Flag iso2={atlas.countries.find((country) => country.iso3 === company.countryIso3)?.iso2 ?? null} />
                <h3 className="truncate font-bold text-stone-950">{company.name}</h3>
              </div>
              <p className="mt-2 text-sm leading-6 text-stone-600">{pick('zh', company.role)}</p>
              <p className="mt-3 text-xs text-stone-400">{company.source.label} · {company.source.year}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-stone-50 px-3 py-3">
      <div className="text-2xl font-bold text-stone-950">{value}</div>
      <div className="text-xs font-medium text-stone-500">{label}</div>
    </div>
  )
}
