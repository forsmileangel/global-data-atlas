import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

interface Props {
  option: echarts.EChartsOption
  className?: string
  onClick?: (params: echarts.ECElementEvent) => void
  onReady?: (chart: echarts.ECharts) => void
}

export default function EChart({ option, className, onClick, onReady }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const onClickRef = useRef(onClick)
  const onReadyRef = useRef(onReady)

  onClickRef.current = onClick
  onReadyRef.current = onReady

  useEffect(() => {
    if (!ref.current) return undefined

    const chart = echarts.init(ref.current)
    chartRef.current = chart
    chart.on('click', (params) => onClickRef.current?.(params))
    const resize = () => chart.resize()

    window.addEventListener('resize', resize)
    onReadyRef.current?.(chart)

    return () => {
      window.removeEventListener('resize', resize)
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    try {
      chartRef.current?.setOption(option, { notMerge: true })
    } catch (error) {
      console.error('EChart setOption failed:', error)
    }
  }, [option])

  return <div ref={ref} className={className} />
}
