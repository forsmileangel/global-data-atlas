import { Link, useParams } from 'react-router-dom'
import Flag from '../components/Flag'
import IndustryMap from '../components/IndustryMap'
import {
  atlas,
  companiesForIndustry,
  confidenceLabel,
  countriesForIndustry,
  industryById,
  pick,
  type Source,
} from '../lib/atlas'

export default function Industry() {
  const { industryId } = useParams<{ industryId: string }>()
  const industry = industryById(industryId)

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

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-stone-950">代表公司</h2>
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
        </div>
      </section>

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
    </div>
  )
}

function dedupeSources(sources: Source[]): Source[] {
  return [...new Map(sources.map((source) => [source.url, source])).values()]
}
