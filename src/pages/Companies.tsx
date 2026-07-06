import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Flag from '../components/Flag'
import {
  atlas,
  confidenceLabel,
  countryByIso3,
  industryById,
  pick,
  type IndustryId,
} from '../lib/atlas'

type Filter = 'all' | IndustryId

export default function Companies() {
  const [params] = useSearchParams()
  const focusedId = params.get('focus')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  const companies = useMemo(() => {
    const q = query.trim().toLowerCase()
    return atlas.companies.filter((company) => {
      const matchesFilter = filter === 'all' || company.industries.includes(filter)
      const matchesQuery =
        !q ||
        [company.name, countryByIso3(company.countryIso3)?.name.zh ?? '', ...company.segments].some((text) =>
          text.toLowerCase().includes(q)
        )
      return matchesFilter && matchesQuery
    })
  }, [filter, query])

  return (
    <div className="space-y-6 pt-8">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold text-stone-950">公司</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600">
          公司目錄目前是人工整理樣本，用來驗證資料欄位、搜尋、國家與產業關聯。後續可以逐步補到每個產業 100+ 筆。
        </p>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋公司、國家或產品段"
          className="h-11 min-w-0 flex-1 rounded-xl border border-stone-300 px-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={filterButton(filter === 'all')}
          >
            全部
          </button>
          {atlas.industries.map((industry) => (
            <button
              key={industry.id}
              type="button"
              onClick={() => setFilter(industry.id)}
              className={filterButton(filter === industry.id)}
            >
              {pick('zh', industry.name)}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {companies.map((company) => {
          const country = countryByIso3(company.countryIso3)
          const focused = focusedId === company.id
          return (
            <article
              key={company.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
                focused ? 'border-brand-500 ring-4 ring-brand-100' : 'border-stone-200 hover:border-brand-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <Flag iso2={country?.iso2 ?? null} className="mt-1 text-lg" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-bold text-stone-950">{company.name}</h2>
                  <Link to={`/country/${company.countryIso3}`} className="text-xs font-semibold text-brand-700 hover:underline">
                    {country ? pick('zh', country.name) : company.countryIso3}
                  </Link>
                </div>
              </div>

              <p className="mt-3 text-sm leading-6 text-stone-600">{pick('zh', company.role)}</p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {company.industries.map((industryId) => {
                  const industry = industryById(industryId)
                  return industry ? (
                    <Link
                      key={industryId}
                      to={`/industry/${industryId}`}
                      className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                    >
                      {pick('zh', industry.name)}
                    </Link>
                  ) : null
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {company.segments.map((segment) => (
                  <span key={segment} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                    {segment}
                  </span>
                ))}
              </div>

              <a href={company.source.url} target="_blank" rel="noreferrer" className="mt-4 block text-xs text-stone-500 hover:text-brand-700">
                {company.source.label} · {company.source.year} · accessed {company.source.accessed} · 可信度 {confidenceLabel(company.source.confidence, 'zh')}
              </a>
            </article>
          )
        })}
      </section>
    </div>
  )
}

function filterButton(active: boolean) {
  return `rounded-full px-3 py-1.5 text-sm font-semibold transition ${
    active ? 'bg-brand-500 text-white shadow-sm' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
  }`
}
