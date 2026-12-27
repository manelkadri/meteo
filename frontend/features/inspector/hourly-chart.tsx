'use client'

import { useState } from 'react'
import { niceScale } from '@/frontend/domain/chart'
import { AGGREGATE_COLOR, CHART_COLORS } from '@/frontend/domain/chart-colors'
import { Segmented } from '@/frontend/ui/segmented'
import { TimeChart } from '@/frontend/ui/time-chart'
import type { PointForecast, PointVariable } from '@/shared/forecast'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'

const METRICS = [
  { id: 'temperature', label: 'Température' },
  { id: 'wind', label: 'Vent' },
  { id: 'rain', label: 'Pluie' },
  { id: 'clouds', label: 'Nuages' },
] as const

type Metric = (typeof METRICS)[number]['id']

const PERCENT = { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }

export function HourlyChart({ forecast }: { forecast: PointForecast }) {
  const [metric, setMetric] = useState<Metric>('temperature')
  const { times, hourly, timeZone } = forecast
  const hours = usePlaceHours(times, timeZone)
  const common = { times, selectedIndex: hours.index, onSelect: hours.select }
  const valuesOf = (variable: PointVariable) => hourly[variable] ?? times.map(() => null)

  return (
    <div className="space-y-3">
      <Segmented label="Variable du graphique" segments={METRICS} value={metric} onChange={setMetric} stretch />
      {metric === 'temperature' && (
        <TimeChart
          {...common}
          title="Température"
          unit="°C"
          digits={1}
          series={[
            { label: 'Air', color: CHART_COLORS.orange, values: valuesOf('temperature_2m') },
            { label: 'Ressentie', color: CHART_COLORS.blue, values: valuesOf('apparent_temperature') },
          ]}
        />
      )}
      {metric === 'wind' && (
        <TimeChart
          {...common}
          title="Vent à 10 m"
          unit="km/h"
          scale={niceScale([...valuesOf('wind_speed_10m'), ...valuesOf('wind_gusts_10m')], { min: 0 })}
          series={[
            { label: 'Vent moyen', color: CHART_COLORS.blue, values: valuesOf('wind_speed_10m'), kind: 'area' },
            { label: 'Rafales', color: CHART_COLORS.orange, values: valuesOf('wind_gusts_10m') },
          ]}
        />
      )}
      {metric === 'rain' && (
        <>
          <TimeChart
            {...common}
            title="Pluie"
            unit="mm/h"
            digits={1}
            height={130}
            legend={false}
            scale={niceScale(valuesOf('precipitation'), { min: 0, minMax: 2, count: 3 })}
            series={[{ label: 'Pluie', color: CHART_COLORS.blue, values: valuesOf('precipitation'), kind: 'bar' }]}
          />
          {valuesOf('snowfall').some((value) => value) && (
            <TimeChart
              {...common}
              title="Neige"
              unit="cm/h"
              digits={1}
              height={130}
              legend={false}
              scale={niceScale(valuesOf('snowfall'), { min: 0, minMax: 2, count: 3 })}
              series={[{ label: 'Neige', color: CHART_COLORS.aqua, values: valuesOf('snowfall'), kind: 'bar' }]}
            />
          )}
          <TimeChart
            {...common}
            title="Probabilité de pluie"
            unit="%"
            height={130}
            legend={false}
            scale={{ min: 0, max: 100, ticks: [0, 50, 100] }}
            series={[
              {
                label: 'Probabilité',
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
          title="Couverture nuageuse"
          unit="%"
          scale={PERCENT}
          series={[
            { label: 'Bas', color: CHART_COLORS.blue, values: valuesOf('cloud_cover_low') },
            { label: 'Moyens', color: CHART_COLORS.orange, values: valuesOf('cloud_cover_mid') },
            { label: 'Hauts', color: CHART_COLORS.aqua, values: valuesOf('cloud_cover_high') },
            { label: 'Total', color: AGGREGATE_COLOR, values: valuesOf('cloud_cover'), strong: true },
          ]}
        />
      )}
    </div>
  )
}
