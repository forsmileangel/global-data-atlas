import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Flag from '../components/Flag'
import IndustryMap from '../components/IndustryMap'
import {
  atlas,
  companiesForIndustry,
  confidenceLabel,
  countriesForIndustry,
  countryByIso3,
  industryById,
  pick,
  type Industry as IndustryType,
  type Source,
} from '../lib/atlas'
import { availableSegments, basisLabel, formatAsOf, useIndustryArtifact } from '../lib/shareData'
import type { IndustryCountriesArtifact } from '../lib/shares'

export default function Industry() {
  const { industryId } = useParams<{ industryId: string }>()
  const industry = industryById(industryId)
  const { artifact, loading } = useIndustryArtifact(industry?.id ?? 'memory')

  if (!industry) {
    return (
      <div className="py-24 text-center">
        <p className="text-lg font-semibold text-stone-700">找不到這個產業。</p>
        <Link to="/industries" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
          回產業總覽
        </Link>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center pt-8">
        <p className="text-sm text-stone-400">載入市佔資料中...</p>
      </div>
    )
  }

  if (artifact) {
    return <SegmentShareView industry={industry} artifact={artifact} />
  }

  return <EditorialScoreView industry={industry} />
}

function EditorialScoreView({ industry }: { industry: IndustryType }) {
  const countries = countriesForIndustry(industry.id)
  const companies = companiesForIndustry(industry.id)
  const sources = dedupeSources([
    ...countries.map((country) => country.source),
    ...companies.map((company) => company.source),
  ])

  return (
    <div className="space-y-8 pt-8">
      <header className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-brand-700">{industry.shortName}</p>
          <h1 className="mt-2 text-3xl font-bold text-stone-950">{pick('zh', industry.name)}</h1>
          <p className="mt-4 text-sm leading-7 text-stone-600">{pick('zh', industry.summary)}</p>
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
            注意：本頁的國家數字目前是 MVP 編輯評分，用來協助探索與排序；它不是市佔率、產能或營收占比。
          </p>
          <p className="mt-2 rounded-xl bg-stone-100 px-3 py-2 text-xs leading-5 text-stone-600">
            量化市佔資料建置中——建置完成後，本頁將改以可溯源的 segment 市佔呈現。
          </p>
          <div className="mt-5 space-y-2">
            {industry.keyQuestions.map((question) => (
              <p key={question.zh} className="rounded-xl bg-stone-50 px-3 py-2 text-sm text-stone-700">
                {pick('zh', question)}
              </p>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <IndustryMap industryId={industry.id} className="h-[440px]" />
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-stone-950">重點國家</h2>
          <div className="mt-4 space-y-3">
            {countries.map((country) => (
              <Link
                key={country.iso3}
                to={`/country/${country.iso3}`}
                className="block rounded-xl border border-stone-100 px-3 py-3 transition hover:border-brand-200 hover:bg-brand-50/40"
              >
                <div className="flex items-center gap-2">
                  <Flag iso2={country.iso2} />
                  <span className="font-semibold text-stone-950">{pick('zh', country.name)}</span>
                  {country.mapRendered === false && (
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500">未顯示於地圖</span>
                  )}
                  <span className="ml-auto text-xs font-bold text-brand-700">編輯評分 {country.strength[industry.id]}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${country.strength[industry.id]}%` }} />
                </div>
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  {pick('zh', country.roles.find((role) => role.industryId === industry.id)?.label ?? country.headline)}
                </p>
              </Link>
            ))}
          </div>
        </div>

        <CompanyCards companies={companies} />
      </section>

      <SourceNotes sources={sources} />
    </div>
  )
}

function SegmentShareView({ industry, artifact }: { industry: IndustryType; artifact: IndustryCountriesArtifact }) {
  const segments = availableSegments(industry.id, artifact)
  const [segmentId, setSegmentId] = useState(segments[0]?.id ?? '')
  const seg = artifact.segments[segmentId]
  const companies = companiesForIndustry(industry.id)

  const countryRows = seg
    ? Object.entries(seg.shareByHQ).sort((a, b) => b[1] - a[1])
    : []

  return (
    <div className="space-y-8 pt-8">
      <header className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-brand-700">{industry.shortName}</p>
          <h1 className="mt-2 text-3xl font-bold text-stone-950">{pick('zh', industry.name)}</h1>
          <p className="mt-4 text-sm leading-7 text-stone-600">{pick('zh', industry.summary)}</p>
          <p className="mt-4 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs leading-5 text-stone-600">
            市佔以公司「總部所在國（by HQ）」彙總，不代表製造地或產能分布；部分機構來源未單獨列出中國等地廠商，其佔比併入「其他」。各分項的統計基準、期別與可信度見下方徽章。
          </p>
          <div className="mt-5 space-y-2">
            {industry.keyQuestions.map((question) => (
              <p key={question.zh} className="rounded-xl bg-stone-50 px-3 py-2 text-sm text-stone-700">
                {pick('zh', question)}
              </p>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          {seg && (
            <IndustryMap
              industryId={industry.id}
              share={{ label: segments.find((item) => item.id === segmentId)?.label ?? segmentId, segment: seg }}
              className="h-[440px]"
            />
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {segments.map((def) => (
          <button
            key={def.id}
            type="button"
            onClick={() => setSegmentId(def.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
              segmentId === def.id
                ? 'bg-brand-500 text-white shadow-sm'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            {def.label}
          </button>
        ))}
      </div>

      {seg && (
        <>
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-stone-600">
            <span className="rounded-full bg-stone-100 px-2.5 py-1">{basisLabel(seg.basis)}</span>
            <span className="rounded-full bg-stone-100 px-2.5 py-1">{formatAsOf(seg.asOf)}</span>
            <span className="rounded-full bg-stone-100 px-2.5 py-1">可信度 {confidenceLabel(seg.confidence, 'zh')}</span>
            <span className="rounded-full bg-stone-100 px-2.5 py-1">{seg.companyCount} 家公司樣本</span>
            {seg.sources.map((source) => (
              <span key={source.url} className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-700">
                {source.publisher}
              </span>
            ))}
          </div>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-xl font-bold text-stone-950">重點國家（市佔）</h2>
              <div className="mt-4 space-y-3">
                {countryRows.map(([iso3, pct]) => {
                  const country = countryByIso3(iso3)
                  return (
                    <CountryShareRow key={iso3} iso3={iso3} pct={pct} country={country} />
                  )
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-xl font-bold text-stone-950">公司市佔</h2>
              <div className="mt-4 space-y-3">
                {seg.topCompanies.map((tc, index) => {
                  const country = countryByIso3(tc.hqCountry)
                  return (
                    <div key={tc.companyId}>
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-xs font-bold text-stone-400">{index + 1}</span>
                        <Flag iso2={country?.iso2 ?? null} />
                        <span className="truncate text-sm font-semibold text-stone-900">{tc.name}</span>
                        <span className="ml-auto text-xs font-bold text-brand-700">{tc.pct.toFixed(1)}%</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(tc.pct, 100)}%` }} />
                      </div>
                    </div>
                  )
                })}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-5" />
                    <span className="text-sm font-semibold text-stone-500">其他</span>
                    <span className="ml-auto text-xs font-bold text-stone-500">{seg.othersPct.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div className="h-full rounded-full bg-stone-300" style={{ width: `${Math.min(seg.othersPct, 100)}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold text-stone-950">來源註記</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {seg.sources.map((source) => (
                <a
                  key={source.url}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-stone-100 p-4 text-sm transition hover:border-brand-200 hover:bg-stone-50"
                >
                  <span className="font-semibold text-stone-900">{source.publisher}</span>
                  {source.title && <span className="mt-1 block text-xs text-stone-500">{source.title}</span>}
                  <span className="mt-1 block text-xs text-stone-400">
                    {source.kind} · {source.date ?? formatAsOf(seg.asOf)} · accessed {source.accessed}
                  </span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}

      <section>
        <h2 className="text-xl font-bold text-stone-950">代表公司</h2>
        <CompanyCards companies={companies} bare />
      </section>
    </div>
  )
}

function CountryShareRow({
  iso3,
  pct,
  country,
}: {
  iso3: string
  pct: number
  country: ReturnType<typeof countryByIso3>
}) {
  const content = (
    <>
      <div className="flex items-center gap-2">
        <Flag iso2={country?.iso2 ?? null} />
        <span className="font-semibold text-stone-950">{country ? pick('zh', country.name) : iso3}</span>
        {country?.mapRendered === false && (
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500">未顯示於地圖</span>
        )}
        <span className="ml-auto text-xs font-bold text-brand-700">{pct.toFixed(1)}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </>
  )

  if (!country) {
    return <div className="rounded-xl border border-stone-100 px-3 py-3">{content}</div>
  }

  return (
    <Link
      to={`/country/${country.iso3}`}
      className="block rounded-xl border border-stone-100 px-3 py-3 transition hover:border-brand-200 hover:bg-brand-50/40"
    >
      {content}
    </Link>
  )
}

function CompanyCards({
  companies,
  bare = false,
}: {
  companies: ReturnType<typeof companiesForIndustry>
  bare?: boolean
}) {
  const grid = (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      {companies.map((company) => {
        const country = atlas.countries.find((item) => item.iso3 === company.countryIso3)
        return (
          <Link
            key={company.id}
            to={`/companies?focus=${company.id}`}
            className="rounded-xl border border-stone-100 p-4 transition hover:border-brand-200 hover:bg-brand-50/40"
          >
            <div className="flex items-center gap-2">
              <Flag iso2={country?.iso2 ?? null} />
              <h3 className="truncate font-bold text-stone-950">{company.name}</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-stone-600">{pick('zh', company.role)}</p>
            <p className="mt-3 text-xs text-stone-400">{company.source.label} · {company.source.year}</p>
          </Link>
        )
      })}
    </div>
  )

  if (bare) return grid

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-stone-950">代表公司</h2>
      {grid}
    </div>
  )
}

function SourceNotes({ sources }: { sources: Source[] }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-stone-950">來源註記</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {sources.map((source) => (
          <a
            key={source.url}
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-stone-100 p-4 text-sm transition hover:border-brand-200 hover:bg-stone-50"
          >
            <span className="font-semibold text-stone-900">{source.label}</span>
            <span className="ml-2 text-xs text-stone-400">{source.year} · accessed {source.accessed}</span>
            <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
              可信度 {confidenceLabel(source.confidence, 'zh')}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

function dedupeSources(sources: Source[]): Source[] {
  return [...new Map(sources.map((source) => [source.url, source])).values()]
}
