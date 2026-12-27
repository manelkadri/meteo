'use client'

import { useMemo, useState, type PointerEvent } from 'react'
import { CHART_INK } from '@/frontend/domain/chart-colors'
import { cardinal, formatQuantity, NO_VALUE } from '@/frontend/domain/format'
import { ALTITUDE_TEMPERATURE } from '@/frontend/domain/layers'
import { rgbaCss, samplePalette } from '@/frontend/domain/palette'
import { clockLabel, dayOf, dayShortLabel, dayTinyLabel, hourOf } from '@/frontend/domain/time'
import { PaletteScale } from '@/frontend/ui/palette-scale'
import { PRESSURE_LEVELS, type PointForecast, type PressureLevel } from '@/shared/forecast'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'

const LEVELS = PRESSURE_LEVELS.toReversed()
const WIDTH = 340
const LEFT = 48
const ROW = 26
const HEIGHT = LEVELS.length * ROW
const PLOT = WIDTH - LEFT
const ARROW = 'M0-6 4 0H1.4V6H-1.4V0H-4Z'

function meanAltitude(forecast: PointForecast, level: PressureLevel): number | null {
  const heights = (forecast.hourly[`geopotential_height_${level}hPa`] ?? []).filter((value) => value !== null)
  return heights.length ? heights.reduce((sum, value) => sum + value, 0) / heights.length : null
}

function altitudeLabel(meters: number | null): string {
  if (meters === null) return NO_VALUE
  return meters >= 1000 ? formatQuantity(meters / 1000, 'km', 1) : formatQuantity(Math.round(meters / 10) * 10, 'm')
}

/** Temperature, clouds and wind above the point: one column per hour, one row per pressure level. */
export function VerticalSection({ forecast }: { forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const hours = usePlaceHours(times, timeZone)
  const [hovered, setHovered] = useState<number | null>(null)
  const focus = hovered ?? hours.index
  const column = PLOT / Math.max(1, times.length)
  const at = (index: number) => LEFT + index * column

  const cells = useMemo(
    () =>
      LEVELS.map((level, row) => (
        <g key={level}>
          {times.map((time, index) => {
            const temperature = hourly[`temperature_${level}hPa`]?.[index]
            const cloud = hourly[`cloud_cover_${level}hPa`]?.[index] ?? 0
            const box = { x: LEFT + index * column, y: row * ROW, width: column + 0.3, height: ROW - 1 }
            return (
              <g key={time}>
                <rect
                  {...box}
                  fill={
                    temperature == null ? CHART_INK.grid : rgbaCss(samplePalette(ALTITUDE_TEMPERATURE.stops, temperature))
                  }
                />
                {cloud > 0 && <rect {...box} fill="#fff" fillOpacity={(cloud / 100) * 0.8} />}
              </g>
            )
          })}
          {times.map((time, index) => {
            const direction = hourly[`wind_direction_${level}hPa`]?.[index]
            // One arrow out of nine hours, enough to follow a rotation of the wind.
            return index % 9 === 4 && direction != null ? (
              <path
                key={time}
                d={ARROW}
                transform={`translate(${LEFT + (index + 0.5) * column} ${(row + 0.5) * ROW}) rotate(${direction + 180})`}
                fill="#1d1d1f"
                stroke="#fff"
                strokeWidth={2}
                paintOrder="stroke"
              />
            ) : null
          })}
        </g>
      )),
    [hourly, times, column],
  )

  function indexAt(event: PointerEvent<SVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect()
    const position = ((event.clientX - box.left) / box.width) * WIDTH
    return Math.max(0, Math.min(times.length - 1, Math.floor((position - LEFT) / column)))
  }

  return (
    <figure className="m-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">Coupe verticale</span>
        <span className="text-xs tabular-nums text-ink-2">
          {times[focus] && `${dayTinyLabel(times[focus])}, ${clockLabel(times[focus])}`}
        </span>
      </figcaption>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT + 30}`}
        className="mt-2 block w-full touch-pan-y select-none text-[11px]"
        role="img"
        aria-label="Température, nuages et vent par altitude, heure par heure. Le tableau détaille l’heure choisie."
        onPointerDown={(event) => hours.select(indexAt(event))}
        onPointerMove={(event) => setHovered(indexAt(event))}
        onPointerLeave={() => setHovered(null)}
      >
        {LEVELS.map((level, row) => (
          <text key={level} x={0} y={(row + 0.5) * ROW + 4} fill={CHART_INK.label} className="tabular-nums">
            {altitudeLabel(meanAltitude(forecast, level))}
          </text>
        ))}
        {cells}
        <rect
          x={at(hours.index)}
          width={column}
          height={HEIGHT - 1}
          fill="none"
          stroke={CHART_INK.selection}
          strokeWidth={2}
        />
        {hovered !== null && (
          <rect x={at(hovered)} width={column} height={HEIGHT - 1} fill="none" stroke="#1d1d1f" />
        )}
        {times.map((iso, index) => {
          const hour = hourOf(iso)
          const newDay = index === 0 || dayOf(iso) !== dayOf(times[index - 1])
          return (
            <g key={iso} fill={CHART_INK.label}>
              {(hour === 6 || hour === 12 || hour === 18) && (
                <text x={at(index + 0.5)} y={HEIGHT + 12} textAnchor="middle" className="tabular-nums">
                  {hour}
                </text>
              )}
              {newDay && (
                <text x={at(index)} y={HEIGHT + 27}>
                  {dayShortLabel(iso)}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      <table className="mt-3 w-full text-xs tabular-nums">
        <thead className="text-ink-2">
          <tr className="[&>th]:pb-1 [&>th]:font-medium">
            <th className="text-left">Niveau</th>
            <th className="text-right">Altitude</th>
            <th className="text-right">Temp.</th>
            <th className="text-right">Vent</th>
            <th className="text-right">Nuages</th>
          </tr>
        </thead>
        <tbody>
          {LEVELS.map((level) => (
            <tr key={level} className="border-t border-line-soft [&>td]:py-1 [&>td]:text-right">
              <th scope="row" className="text-left font-normal">
                {level} hPa
              </th>
              <td>{altitudeLabel(meanAltitude(forecast, level))}</td>
              <td>{formatQuantity(hourly[`temperature_${level}hPa`]?.[focus], '°C', 1)}</td>
              <td>
                {formatQuantity(hourly[`wind_speed_${level}hPa`]?.[focus], 'km/h')}{' '}
                {cardinal(hourly[`wind_direction_${level}hPa`]?.[focus])}
              </td>
              <td>{formatQuantity(hourly[`cloud_cover_${level}hPa`]?.[focus], '%')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 text-xs text-ink-2">
        <p>Fond : température (°C). Voile blanc : nuages. Flèches : direction du vent.</p>
        <PaletteScale
          stops={ALTITUDE_TEMPERATURE.stops}
          domain={ALTITUDE_TEMPERATURE.domain}
          ticks={ALTITUDE_TEMPERATURE.ticks}
          className="mt-1.5"
        />
      </div>
    </figure>
  )
}
