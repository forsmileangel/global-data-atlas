import type { Confidence } from './atlas'

export type Basis = 'revenue' | 'capacity' | 'bit'
export type SourceKind = 'official' | 'filing' | 'research' | 'wiki' | 'news' | 'gov'

export interface SourceRef {
  url: string
  publisher: string
  title?: string
  date?: string
  kind: SourceKind
  accessed: string
  archiveUrl?: string
}

export interface ShareEntry {
  companyId: string
  pct: number
}

export interface ShareTable {
  industry: string
  segment: string
  basis: Basis
  asOf: string
  entries: ShareEntry[]
  othersPct: number
  sources: SourceRef[]
  confidence: Confidence
  notes?: string
}

export interface SegmentDef {
  id: string
  label: string
  basis: Basis
}

export interface SegmentRegistry {
  generated: string
  industries: { id: string; segments: SegmentDef[] }[]
}

export interface CompanyRecord {
  id: string
  name: string
  nameZh?: string
  hqCountry: string
  industries: string[]
  aliases?: string[]
  website?: string
  notes?: string
}

// --- sentinel rule shapes (G8) ---

export interface SentinelSegmentRange {
  id: string
  segment: string
  country: string
  min?: number
  max?: number
}

export interface SentinelIndustryRange {
  id: string
  industry: string
  country: string
  min?: number
  max?: number
}

export interface SentinelMinSum {
  id: string
  segment: string
  countries: string[]
  minSum: number
}

export interface SentinelCoverage {
  id: string
  scope: 'industry'
  minCountries: number
}

export interface SentinelMustInclude {
  id: string
  companyId: string
}

export type SentinelRule =
  | SentinelSegmentRange
  | SentinelIndustryRange
  | SentinelMinSum
  | SentinelCoverage
  | SentinelMustInclude

// --- build 產物型別 ---

export interface TopCompany {
  companyId: string
  name: string
  hqCountry: string
  pct: number
}

export interface SegmentCountrySummary {
  basis: Basis
  asOf: string
  confidence: Confidence
  shareByHQ: Record<string, number>
  othersPct: number
  topCompanies: TopCompany[]
  companyCount: number
  sources: SourceRef[]
}

export interface IndustryCountriesArtifact {
  generated: string
  industry: string
  segments: Record<string, SegmentCountrySummary>
}

export interface BuildInfo {
  generated: string
  strict: boolean
  allowShrink: boolean
  counts: {
    industries: number
    tablesLoaded: number
    segmentsBuilt: number
    companiesReferenced: number
    countries: number
  }
  perIndustry: Record<string, { segments: string[]; countries: number }>
  missingSegments: string[]
  unrenderedCountries: string[]
  skippedIndustries: string[]
  warnings: string[]
}
