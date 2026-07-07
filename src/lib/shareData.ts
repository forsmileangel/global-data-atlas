import { useEffect, useState } from 'react'
import segmentsJson from '../../data-src/segments.json'
import type { IndustryId } from './atlas'
import type { BuildInfo, IndustryCountriesArtifact, SegmentDef } from './shares'

// Promise cache (not a result cache): StrictMode's double-mount and back-to-back
// navigation between pages only trigger one request per industry.
// Any failure (non-OK / non-JSON content-type / parse failure / shape check failure)
// resolves to null, which the UI treats as "no quantified data yet" and falls back
// to the editorial-score view.
// ⚠ CF Pages (and vite preview's SPA fallback) return 200 + text/html for missing
//   paths instead of 404 — the content-type check is the load-bearing guard here.
const artifactCache = new Map<IndustryId, Promise<IndustryCountriesArtifact | null>>()
let buildInfoCache: Promise<BuildInfo | null> | null = null

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' } })
    if (!res.ok) return null
    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('json')) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export function loadIndustryArtifact(industryId: IndustryId): Promise<IndustryCountriesArtifact | null> {
  let cached = artifactCache.get(industryId)
  if (!cached) {
    cached = fetchJson<IndustryCountriesArtifact>(`/data/${industryId}/countries.json`).then((json) =>
      json && json.industry === industryId && typeof json.segments === 'object' && json.segments !== null
        ? json
        : null
    )
    artifactCache.set(industryId, cached)
  }
  return cached
}

export function loadBuildInfo(): Promise<BuildInfo | null> {
  if (!buildInfoCache) buildInfoCache = fetchJson<BuildInfo>('/data/build-info.json')
  return buildInfoCache
}

export function useIndustryArtifact(industryId: IndustryId) {
  const [state, setState] = useState<{ artifact: IndustryCountriesArtifact | null; loading: boolean }>({
    artifact: null,
    loading: true,
  })
  useEffect(() => {
    let cancelled = false
    setState({ artifact: null, loading: true })
    loadIndustryArtifact(industryId).then((artifact) => {
      if (!cancelled) setState({ artifact, loading: false })
    })
    return () => {
      cancelled = true
    }
  }, [industryId])
  return state
}

export function useBuildInfo() {
  const [buildInfo, setBuildInfo] = useState<BuildInfo | null>(null)
  useEffect(() => {
    let cancelled = false
    loadBuildInfo().then((info) => {
      if (!cancelled) setBuildInfo(info)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return buildInfo
}

// The segment registry is the single source of truth for label + ordering
// (the build artifact schema deliberately has no label field).
export function segmentDefsFor(industryId: IndustryId): SegmentDef[] {
  const industry = segmentsJson.industries.find((item) => item.id === industryId)
  return (industry?.segments ?? []) as SegmentDef[]
}

/** Segments present in the artifact, ordered per the registry. Anything the artifact
 * has but the registry doesn't (shouldn't happen) is appended defensively. */
export function availableSegments(industryId: IndustryId, artifact: IndustryCountriesArtifact): SegmentDef[] {
  const defs = segmentDefsFor(industryId).filter((def) => def.id in artifact.segments)
  const known = new Set(defs.map((def) => def.id))
  const extras = Object.keys(artifact.segments)
    .filter((id) => !known.has(id))
    .map((id) => ({ id, label: id, basis: artifact.segments[id].basis }) as SegmentDef)
  return [...defs, ...extras]
}

export function basisLabel(basis: string): string {
  const labels: Record<string, string> = { revenue: '營收', shipments: '出貨量', capacity: '產能' }
  return labels[basis] ?? basis
}

/** '2026Q1' -> '2026 Q1' */
export function formatAsOf(asOf: string): string {
  return asOf.replace('Q', ' Q')
}
