import { Link } from 'react-router-dom'
import Flag from '../components/Flag'
import {
  atlas,
  companiesForIndustry,
  countriesForIndustry,
  pick,
  type IndustryId,
} from '../lib/atlas'

const industryIds = atlas.industries.map((industry) => industry.id)

export default function Explore() {
  const countries = [...atlas.countries].sort((a, b) => {
    const scoreA = industryIds.reduce((sum, industryId) => sum + a.strength[industryId], 0)
    const scoreB = industryIds.reduce((sum, industryId) => sum + b.strength[industryId], 0)
    return scoreB - scoreA
  })

  return (
    <div className="space-y-10 pt-8">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold text-stone-950">產業</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600">
          第一版先聚焦三個半導體供應鏈相關產業。每個產業頁會列出重點國家、代表公司、資料來源與可信度。
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        {atlas.industries.map((industry) => (
          <IndustryCard key={industry.id} industryId={industry.id} />
        ))}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-stone-950">重點國家總覽</h2>
            <p className="mt-1 text-sm text-stone-500">國家角色以人工整理來源建立；表格數字是 MVP 編輯評分，尚非市佔或產能資料。</p>
          </div>
          <Link to="/companies" className="text-sm font-semibold text-brand-700 hover:underline">
            查看公司目錄
          </Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-400">
              <tr>
                <th className="py-3 pr-4">國家</th>
                {atlas.industries.map((industry) => (
                  <th key={industry.id} className="px-3 py-3">{pick('zh', industry.name)}</th>
                ))}
                <th className="py-3 pl-3">角色摘要</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {countries.map((country) => (
                <tr key={country.iso3} className="hover:bg-stone-50">
                  <td className="py-3 pr-4">
                    <Link to={`/country/${country.iso3}`} className="flex items-center gap-2 font-semibold text-stone-900 hover:text-brand-700">
                      <Flag iso2={country.iso2} />
                      {pick('zh', country.name)}
                      {country.mapRendered === false && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500">未顯示於地圖</span>
                      )}
                    </Link>
                  </td>
                  {atlas.industries.map((industry) => (
                    <td key={industry.id} className="px-3 py-3">
                      <Strength value={country.strength[industry.id]} />
                    </td>
                  ))}
                  <td className="max-w-md py-3 pl-3 text-stone-600">{pick('zh', country.headline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function IndustryCard({ industryId }: { industryId: IndustryId }) {
  const industry = atlas.industries.find((item) => item.id === industryId)!
  const countries = countriesForIndustry(industryId)
  const companies = companiesForIndustry(industryId)

  return (
    <Link
      to={`/industry/${industry.id}`}
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
    >
      <h2 className="text-lg font-bold text-stone-950">{pick('zh', industry.name)}</h2>
      <p className="mt-2 text-sm leading-6 text-stone-600">{pick('zh', industry.summary)}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600">{countries.length} 國家</span>
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-700">{companies.length} 公司</span>
      </div>
    </Link>
  )
}

function Strength({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${value}%` }} />
      </div>
      <span className="w-7 text-xs font-bold text-stone-700">{value}</span>
    </div>
  )
}
