import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as echarts from 'echarts'
import EChart from './EChart'
import { atlas, countryByIso3, pick, type IndustryId } from '../lib/atlas'

interface Props {
  industryId: IndustryId
  className?: string
}

const MAP_NAME = 'global-data-atlas-world'
let mapRegistered = false

export default function IndustryMap({ industryId, className = '' }: Props) {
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
          if (!country || !industry) return iso3
          return `${pick('zh', country.name)}<br/>${pick('zh', industry.name)}編輯評分：${country.strength[industryId]}<br/>此分數尚非市佔或產能資料`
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
  }, [industry, industryId])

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
      <div className="pointer-events-none absolute left-3 right-3 top-3 rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs leading-5 text-amber-900 shadow-sm">
        目前地圖顏色為 MVP 編輯評分，僅用於排序與探索；v2 將改為可溯源的 segment 市佔或產能資料。
      </div>
    </div>
  )
}
