import { Link, useParams } from 'react-router-dom'
import Flag from '../components/Flag'
import {
  atlas,
  companiesForCountry,
  confidenceLabel,
  countryByIso3,
  industryById,
  pick,
} from '../lib/atlas'

export default function Country() {
  const { iso3 } = useParams<{ iso3: string }>()
  const country = countryByIso3(iso3)

  if (!country) {
    return (
      <div className="py-24 text-center">
        <p className="text-lg font-semibold text-stone-700">找不到這個國家。</p>
        <Link to="/industries" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
          回國家總覽
        </Link>
      </div>
    )
  }

  const companies = companiesForCountry(country.iso3)
  const roles = country.roles

  return (
    <div className="space-y-8 pt-8">
      <header className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Flag iso2={country.iso2} className="!h-9 !w-12 text-4xl" />
          <div>
            <h1 className="text-3xl font-bold text-stone-950">{pick('zh', country.name)}</h1>
            <p className="text-sm text-stone-400">{country.iso3}</p>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-stone-600">{pick('zh', country.headline)}</p>
        <p className="mt-4 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
          注意：下方分數是 MVP 編輯評分，僅用於探索與排序；它不是市佔率、產能或營收占比。
        </p>
        {country.mapRendered === false && (
          <p className="mt-2 max-w-3xl rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs leading-5 text-stone-600">
            此國家目前不在世界地圖圖資中，因此不會顯示在地圖上；仍會出現在國家與產業清單中。
          </p>
        )}
      </header>

      <section className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-stone-950">產業角色</h2>
          <div className="mt-4 space-y-4">
            {atlas.industries.map((industry) => {
              const role = roles.find((item) => item.industryId === industry.id)
              return (
                <Link
                  key={industry.id}
                  to={`/industry/${industry.id}`}
                  className="block rounded-xl border border-stone-100 p-4 transition hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-bold text-stone-950">{pick('zh', industry.name)}</h3>
                    <span className="text-xs font-bold text-brand-700">編輯評分 {country.strength[industry.id]}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${country.strength[industry.id]}%` }} />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-stone-600">
                    {role ? pick('zh', role.label) : '目前沒有列入這個產業的主要角色。'}
                  </p>
                </Link>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-950">代表公司與據點</h2>
              <p className="mt-1 text-sm text-stone-500">MVP 先放足以展示資料結構的代表性樣本。</p>
            </div>
            <Link to="/companies" className="text-sm font-semibold text-brand-700 hover:underline">
              公司目錄
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {companies.map((company) => (
              <Link
                key={company.id}
                to={`/companies?focus=${company.id}`}
                className="rounded-xl border border-stone-100 p-4 transition hover:border-brand-200 hover:bg-brand-50/40"
              >
                <h3 className="font-bold text-stone-950">{company.name}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">{pick('zh', company.role)}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {company.industries.map((industryId) => {
                    const industry = industryById(industryId)
                    return industry ? (
                      <span key={industryId} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                        {pick('zh', industry.name)}
                      </span>
                    ) : null
                  })}
                </div>
              </Link>
            ))}
          </div>
          {companies.length === 0 && (
            <p className="mt-4 rounded-xl bg-stone-50 px-4 py-3 text-sm text-stone-500">這個國家尚未放入公司樣本。</p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-stone-950">國家資料來源</h2>
        <a
          href={country.source.url}
          target="_blank"
          rel="noreferrer"
          className="mt-4 block rounded-xl border border-stone-100 p-4 text-sm transition hover:border-brand-200 hover:bg-stone-50"
        >
          <span className="font-semibold text-stone-900">{country.source.label}</span>
          <span className="ml-2 text-xs text-stone-400">{country.source.year} · accessed {country.source.accessed}</span>
          <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
            可信度 {confidenceLabel(country.source.confidence, 'zh')}
          </span>
        </a>
      </section>
    </div>
  )
}
