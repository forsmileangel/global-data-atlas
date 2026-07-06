import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { searchAtlas, type Lang, type SearchResult } from '../lib/atlas'

interface Props {
  className?: string
  lang?: Lang
  placeholder?: string
}

const typeLabel: Record<SearchResult['type'], string> = {
  industry: '產業',
  country: '國家',
  company: '公司',
}

export default function AtlasSearch({
  className = '',
  lang = 'zh',
  placeholder = '搜尋國家、公司或產業',
}: Props) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchAtlas(query, lang), [query, lang])

  return (
    <div className={`relative w-full ${className}`}>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        className="h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 text-sm text-stone-900 shadow-sm outline-none transition placeholder:text-stone-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
      />
      {results.length > 0 && (
        <div className="absolute left-0 right-0 top-14 z-30 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
          {results.map((result) => (
            <Link
              key={`${result.type}-${result.id}`}
              to={result.path}
              onClick={() => setQuery('')}
              className="flex items-center gap-3 border-b border-stone-100 px-4 py-3 text-sm transition last:border-b-0 hover:bg-stone-50"
            >
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-500">
                {typeLabel[result.type]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-stone-900">{result.title}</span>
                <span className="block truncate text-xs text-stone-500">{result.subtitle}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
