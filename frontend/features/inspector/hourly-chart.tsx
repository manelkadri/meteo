'use client'

import { useState } from 'react'
import { niceScale } from '@/frontend/domain/chart'
import { AGGREGATE_COLOR, CHART_COLORS } from '@/frontend/domain/chart-colors'
import { useLanguage } from '@/frontend/language/language-context'
import { Segmented } from '@/frontend/ui/segmented'
import { TimeChart } from '@/frontend/ui/time-chart'
import type { PointForecast, PointVariable } from '@/shared/forecast'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'

const METRICS = ['temperature', 'wind', 'rain', 'clouds'] as const

type Metric = (typeof METRICS)[number]

const PERCENT = { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }

export function HourlyChart({ forecast }: { forecast: PointForecast }) {
  const [metric, setMetric] = useState<Metric>('temperature')
  const { text } = useLanguage()
  const words = text.hourly
  const { times, hourly, timeZone } = forecast
  const hours = usePlaceHours(times, timeZone)
  const common = { times, selectedIndex: hours.index, onSelect: hours.select }
  const valuesOf = (variable: PointVariable) => hourly[variable] ?? times.map(() => null)

  return (
    <div className="space-y-3">
      <Segmented
        label={words.variable}
        segments={METRICS.map((id) => ({ id, label: words.metrics[id] }))}
        value={metric}
        onChange={setMetric}
        stretch
      />
      {metric === 'temperature' && (
        <TimeChart
          {...common}
          title={words.temperature}
          unit="°C"
          digits={1}
          series={[
            { label: words.air, color: CHART_COLORS.orange, values: valuesOf('temperature_2m') },
            { label: words.felt, color: CHART_COLORS.blue, values: valuesOf('apparent_temperature') },
          ]}
        />
      )}
      {metric === 'wind' && (
        <TimeChart
          {...common}
          title={words.wind}
          unit="km/h"
          scale={niceScale([...valuesOf('wind_speed_10m'), ...valuesOf('wind_gusts_10m')], { min: 0 })}
          series={[
            { label: words.meanWind, color: CHART_COLORS.blue, values: valuesOf('wind_speed_10m'), kind: 'area' },
            { label: words.gusts, color: CHART_COLORS.orange, values: valuesOf('wind_gusts_10m') },
          ]}
        />
      )}
      {metric === 'rain' && (
        <>
          <TimeChart
            {...common}
            title={words.rain}
            unit="mm/h"
            digits={1}
            height={130}
            legend={false}
            scale={niceScale(valuesOf('precipitation'), { min: 0, minMax: 2, count: 3 })}
            series={[{ label: words.rain, color: CHART_COLORS.blue, values: valuesOf('precipitation'), kind: 'bar' }]}
          />
          {valuesOf('snowfall').some((value) => value) && (
            <TimeChart
              {...common}
              title={words.snow}
              unit="cm/h"
              digits={1}
              height={130}
              legend={false}
              scale={niceScale(valuesOf('snowfall'), { min: 0, minMax: 2, count: 3 })}
              series={[{ label: words.snow, color: CHART_COLORS.aqua, values: valuesOf('snowfall'), kind: 'bar' }]}
            />
          )}
          <TimeChart
            {...common}
            title={words.rainProbability}
            unit="%"
            height={130}
            legend={false}
            scale={{ min: 0, max: 100, ticks: [0, 50, 100] }}
            series={[
              {
                label: words.probability,
                color: CHART_COLORS.blue,
                values: valuesOf('precipitation_probability'),
                kind: 'area',
              },
            ]}
          />
        </>
      )}
      {metric === 'clouds' && (
        <TimeChart
          {...common}
          title={words.clouds}
          unit="%"
          scale={PERCENT}
          series={[
            { label: words.low, color: CHART_COLORS.blue, values: valuesOf('cloud_cover_low') },
            { label: words.mid, color: CHART_COLORS.orange, values: valuesOf('cloud_cover_mid') },
            { label: words.high, color: CHART_COLORS.aqua, values: valuesOf('cloud_cover_high') },
            { label: words.total, color: AGGREGATE_COLOR, values: valuesOf('cloud_cover'), strong: true },
          ]}
        />
      )}
    </div>
  )
}
