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
    const values = atlas.countries.map((country) => ({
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
          return `${pick('zh', country.name)}<br/>${pick('zh', industry.name)}：${country.strength[industryId]}`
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
    <EChart
      option={option}
      className={`min-h-80 w-full ${className}`}
      onClick={(params) => {
        const iso3 = String(params.name ?? '')
        if (countryByIso3(iso3)) navigate(`/country/${iso3}`)
      }}
    />
  )
}
