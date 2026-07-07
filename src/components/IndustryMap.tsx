import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as echarts from 'echarts'
import EChart from './EChart'
import { atlas, countryByIso3, pick, type IndustryId } from '../lib/atlas'
import { basisLabel, formatAsOf } from '../lib/shareData'
import type { SegmentCountrySummary } from '../lib/shares'

interface ShareMode {
  /** Segment label from the registry, e.g. 'DRAM'. */
  label: string
  segment: SegmentCountrySummary
}

interface Props {
  industryId: IndustryId
  /** Provide to render verified segment market share; omit for the editorial-score view. */
  share?: ShareMode | null
  className?: string
}

const MAP_NAME = 'global-data-atlas-world'
let mapRegistered = false

// ECharts tooltips render returned strings as HTML; escape every interpolated value so
// curated-but-external data (country names, publishers from fetched artifacts) can never
// inject markup.
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export default function IndustryMap({ industryId, share, className = '' }: Props) {
  const navigate = useNavigate()
  const [ready, setReady] = useState(mapRegistered)
  const [failed, setFailed] = useState(false)
  const industry = atlas.industries.find((item) => item.id === industryId)

  useEffect(() => {
    if (mapRegistered) {
      setReady(true)
      return
    }

    fetch('/data/world.geo.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Map fetch failed: ${response.status}`)
        return response.json()
      })
      .then((geoJson) => {
        // A few features (N. Cyprus, Somaliland, Kosovo) have no iso3 property; ECharts
        // renders those as an unstyled default color instead of the "no data" gray. Give
        // them their name as a stand-in iso3 so they never match real country data and
        // fall back to the same gray as every other no-data region.
        const features = (geoJson as { features?: { properties?: { iso3?: string; name?: string } }[] }).features ?? []
        for (const feature of features) {
          if (feature.properties && !feature.properties.iso3 && feature.properties.name) {
            feature.properties.iso3 = feature.properties.name
          }
        }
        echarts.registerMap(MAP_NAME, geoJson as Parameters<typeof echarts.registerMap>[1])
        mapRegistered = true
        setReady(true)
      })
      .catch((error) => {
        console.error(error)
        setFailed(true)
      })
  }, [])

  const option = useMemo<echarts.EChartsOption>(() => {
    if (share) {
      const values = Object.entries(share.segment.shareByHQ)
        .filter(([iso3]) => countryByIso3(iso3)?.mapRendered !== false)
        .map(([iso3, pct]) => ({ name: iso3, value: pct }))

      return {
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'item',
          formatter: (params) => {
            const item = (Array.isArray(params) ? params[0] : params) as { name?: string | number; value?: number }
            const iso3 = String(item.name ?? '')
            const country = countryByIso3(iso3)
            const displayName = escapeHtml(country ? pick('zh', country.name) : iso3)
            const pct = share.segment.shareByHQ[iso3]
            if (pct === undefined) return `${displayName}<br/>此分項無市佔資料`
            const [firstSource] = share.segment.sources
            const publisher = escapeHtml(
              firstSource
                ? firstSource.publisher + (share.segment.sources.length > 1 ? ` 等 ${share.segment.sources.length} 個來源` : '')
                : '見來源註記'
            )
            return `${displayName}<br/>${escapeHtml(share.label)} 市佔（${escapeHtml(basisLabel(share.segment.basis))} · ${escapeHtml(formatAsOf(share.segment.asOf))}）：${pct.toFixed(1)}%<br/>來源：${publisher}`
          },
        },
        visualMap: {
          type: 'piecewise',
          left: 18,
          bottom: 16,
          textStyle: { color: '#57534e' },
          pieces: [
            { min: 50, label: '≥ 50%', color: '#134e4a' },
            { min: 30, max: 50, label: '30–50%', color: '#0f766e' },
            { min: 15, max: 30, label: '15–30%', color: '#10a37f' },
            { min: 5, max: 15, label: '5–15%', color: '#6ee7b7' },
            { min: 1, max: 5, label: '1–5%', color: '#a7f3d0' },
            { min: 0, max: 1, label: '< 1%', color: '#d1fae5' },
          ],
        },
        series: [
          {
            type: 'map',
            map: MAP_NAME,
            nameProperty: 'iso3',
            roam: true,
            scaleLimit: { min: 1, max: 8 },
            itemStyle: {
              borderColor: '#ffffff',
              borderWidth: 0.6,
              areaColor: '#e7e5e4',
            },
            emphasis: {
              label: { show: false },
              itemStyle: { areaColor: '#f59e0b' },
            },
            select: {
              itemStyle: { areaColor: '#0f766e' },
            },
            data: values,
          },
        ],
      }
    }

    const values = atlas.countries
      .filter((country) => country.mapRendered !== false)
      .map((country) => ({
        name: country.iso3,
        value: country.strength[industryId],
      }))

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          const item = (Array.isArray(params) ? params[0] : params) as { name?: string | number }
          const iso3 = String(item.name ?? '')
          const country = countryByIso3(iso3)
          if (!country || !industry) return escapeHtml(iso3)
          return `${escapeHtml(pick('zh', country.name))}<br/>${escapeHtml(pick('zh', industry.name))}編輯評分：${country.strength[industryId]}<br/>此分數尚非市佔或產能資料`
        },
      },
      visualMap: {
        min: 0,
        max: 100,
        left: 18,
        bottom: 16,
        calculable: false,
        inRange: {
          color: ['#e7e5e4', '#a7f3d0', '#10a37f', '#0f766e'],
        },
        text: ['高', '低'],
        textStyle: { color: '#57534e' },
      },
      series: [
        {
          type: 'map',
          map: MAP_NAME,
          nameProperty: 'iso3',
          roam: true,
          scaleLimit: { min: 1, max: 8 },
          itemStyle: {
            borderColor: '#ffffff',
            borderWidth: 0.6,
            areaColor: '#e7e5e4',
          },
          emphasis: {
            label: { show: false },
            itemStyle: { areaColor: '#f59e0b' },
          },
          select: {
            itemStyle: { areaColor: '#0f766e' },
          },
          data: values,
        },
      ],
    }
  }, [industry, industryId, share])

  if (failed) {
    return (
      <div className={`flex min-h-80 items-center justify-center rounded-2xl border border-stone-200 bg-white text-sm text-stone-500 ${className}`}>
        地圖資料載入失敗，請稍後重試。
      </div>
    )
  }

  if (!ready) {
    return (
      <div className={`flex min-h-80 items-center justify-center rounded-2xl border border-stone-200 bg-white text-sm text-stone-400 ${className}`}>
        載入世界地圖中...
      </div>
    )
  }

  return (
    <div className={`relative min-h-80 w-full ${className}`}>
      <EChart
        option={option}
        className="h-full min-h-80 w-full"
        onClick={(params) => {
          const iso3 = String(params.name ?? '')
          if (countryByIso3(iso3)) navigate(`/country/${iso3}`)
        }}
      />
      {share ? (
        <div className="pointer-events-none absolute left-3 right-3 top-3 rounded-xl border border-stone-200 bg-white/95 px-3 py-2 text-xs leading-5 text-stone-600 shadow-sm">
          {share.label} 市佔 · {basisLabel(share.segment.basis)} · {formatAsOf(share.segment.asOf)} · 依公司總部所在國彙總（by HQ）
        </div>
      ) : (
        <div className="pointer-events-none absolute left-3 right-3 top-3 rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs leading-5 text-amber-900 shadow-sm">
          目前地圖顏色為 MVP 編輯評分，僅用於排序與探索；v2 將改為可溯源的 segment 市佔或產能資料。
        </div>
      )}
    </div>
  )
}
