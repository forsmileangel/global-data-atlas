import atlasJson from '../data/atlas.json'

export type Lang = 'zh' | 'en'
export type IndustryId = 'memory' | 'power-semiconductors' | 'passive-components'
export type Confidence = 'high' | 'medium' | 'low'

export interface LocalizedText {
  zh: string
  en: string
}

export interface Source {
  label: string
  url: string
  year: number
  confidence: Confidence
  accessed: string
}

export interface Industry {
  id: IndustryId
  name: LocalizedText
  shortName: string
  color: string
  summary: LocalizedText
  keyQuestions: LocalizedText[]
}

export interface CountryRole {
  industryId: IndustryId
  label: LocalizedText
}

export interface Country {
  iso3: string
  iso2: string
  name: LocalizedText
  strength: Record<IndustryId, number>
  headline: LocalizedText
  roles: CountryRole[]
  source: Source
  /** Only ever `false` — omit entirely for countries that render on the map. */
  mapRendered?: false
}

export interface Company {
  id: string
  name: string
  countryIso3: string
  industries: IndustryId[]
  segments: string[]
  role: LocalizedText
  source: Source
}

export interface AtlasData {
  generated: string
  industries: Industry[]
  countries: Country[]
  companies: Company[]
}

export const atlas = atlasJson as AtlasData

export const pick = (lang: Lang, value: LocalizedText) => value[lang]

export function industryById(id: string | undefined): Industry | undefined {
  return atlas.industries.find((industry) => industry.id === id)
}

export function countryByIso3(iso3: string | undefined): Country | undefined {
  return atlas.countries.find((country) => country.iso3 === iso3?.toUpperCase())
}

export function companiesForIndustry(industryId: IndustryId): Company[] {
  return atlas.companies.filter((company) => company.industries.includes(industryId))
}

export function companiesForCountry(iso3: string): Company[] {
  return atlas.companies.filter((company) => company.countryIso3 === iso3)
}

export function countriesForIndustry(industryId: IndustryId): Country[] {
  return [...atlas.countries]
    .filter((country) => country.strength[industryId] > 0)
    .sort((a, b) => b.strength[industryId] - a.strength[industryId])
}

export function countryName(iso3: string, lang: Lang): string {
  const country = countryByIso3(iso3)
  return country ? pick(lang, country.name) : iso3
}

export function confidenceLabel(confidence: Confidence, lang: Lang): string {
  const labels: Record<Confidence, LocalizedText> = {
    high: { zh: '高', en: 'High' },
    medium: { zh: '中', en: 'Medium' },
    low: { zh: '低', en: 'Low' },
  }
  return pick(lang, labels[confidence])
}

export interface SearchResult {
  type: 'industry' | 'country' | 'company'
  id: string
  title: string
  subtitle: string
  path: string
}

export function searchAtlas(query: string, lang: Lang): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []

  const industries = atlas.industries
    .filter((industry) =>
      [industry.id, industry.shortName, industry.name.zh, industry.name.en].some((text) =>
        text.toLowerCase().includes(q)
      )
    )
    .map((industry) => ({
      type: 'industry' as const,
      id: industry.id,
      title: pick(lang, industry.name),
      subtitle: industry.shortName,
      path: `/industry/${industry.id}`,
    }))

  const countries = atlas.countries
    .filter((country) =>
      [country.iso3, country.iso2, country.name.zh, country.name.en].some((text) =>
        text.toLowerCase().includes(q)
      )
    )
    .map((country) => ({
      type: 'country' as const,
      id: country.iso3,
      title: pick(lang, country.name),
      subtitle: country.iso3,
      path: `/country/${country.iso3}`,
    }))

  const companies = atlas.companies
    .filter((company) =>
      [company.name, ...company.segments].some((text) => text.toLowerCase().includes(q))
    )
    .map((company) => ({
      type: 'company' as const,
      id: company.id,
      title: company.name,
      subtitle: countryName(company.countryIso3, lang),
      path: `/companies?focus=${company.id}`,
    }))

  return [...industries, ...countries, ...companies].slice(0, 10)
}
