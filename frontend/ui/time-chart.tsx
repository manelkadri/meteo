'use client'

import { useState, type PointerEvent } from 'react'
import clsx from 'clsx'
import { areaPath, bandPath, linePath, niceScale, type Scale } from '@/frontend/domain/chart'
import { CHART_INK } from '@/frontend/domain/chart-colors'
import { formatNumber } from '@/frontend/domain/format'
import { clockLabel, dayOf, dayShortLabel, dayTinyLabel, hourOf } from '@/frontend/domain/time'
import type { HourlySeries } from '@/shared/forecast'

export interface ChartSeries {
  label: string
  color: string
  values: HourlySeries
  kind?: 'line' | 'area' | 'bar'
  /** Drawn thicker, for a total or a mean. */
  strong?: boolean
}

interface TimeChartProps {
  title: string
  unit: string
  digits?: number
  times: string[]
  series: ChartSeries[]
  /** Shaded area between two series. */
  band?: { upper: HourlySeries; lower: HourlySeries }
  scale?: Scale
  selectedIndex: number
  onSelect: (index: number) => void
  height?: number
  /** Name and value of every series above the plot. Leave out when another list shows them. */
  legend?: boolean
}

const WIDTH = 340
const LEFT = 30
const RIGHT = 6
const TOP = 8
const BOTTOM = 30

/** Hourly chart: hover to read, click or drag to select the hour. */
export function TimeChart({
  title,
  unit,
  digits = 0,
  times,
  series,
  band,
  scale = niceScale(series.flatMap((item) => item.values)),
  selectedIndex,
  onSelect,
  height = 170,
  legend = true,
}: TimeChartProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const last = Math.max(1, times.length - 1)
  const plotWidth = WIDTH - LEFT - RIGHT
  const bottom = height - BOTTOM
  const x = (index: number) => LEFT + (index / last) * plotWidth
  const y = (value: number) => bottom - ((value - scale.min) / (scale.max - scale.min)) * (bottom - TOP)
  const focus = hovered ?? selectedIndex

  function indexAt(event: PointerEvent<SVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect()
    const position = ((event.clientX - box.left) / box.width) * WIDTH
    return Math.max(0, Math.min(times.length - 1, Math.round(((position - LEFT) / plotWidth) * last)))
  }

  return (
    <figure className="m-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">
          {title} <span className="font-normal text-ink-3">({unit})</span>
        </span>
        <span className="text-xs tabular-nums text-ink-2">
          {times[focus] && `${dayTinyLabel(times[focus])}, ${clockLabel(times[focus])}`}
        </span>
      </figcaption>
      {legend && (
        <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs">
          {series.map(({ label, color, values, kind }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={clsx(kind === 'bar' ? 'size-2 rounded-[2px]' : 'h-0.5 w-3 rounded-full')}
                style={{ backgroundColor: color }}
              />
              <span className="text-ink-2">{label}</span>
              <span className="font-medium tabular-nums">{formatNumber(values[focus], digits)}</span>
            </li>
          ))}
        </ul>
      )}

      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="mt-1 block w-full touch-pan-y select-none text-[11px]"
        role="img"
        aria-label={`${title}, heure par heure. Les valeurs sont disponibles en tableau.`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          onSelect(indexAt(event))
        }}
        onPointerMove={(event) => {
          const index = indexAt(event)
          setHovered(index)
          if (event.buttons > 0) onSelect(index)
        }}
        onPointerLeave={() => setHovered(null)}
      >
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(tick)} y2={y(tick)} stroke={CHART_INK.grid} />
            <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" fill={CHART_INK.label} className="tabular-nums">
              {formatNumber(tick, Number.isInteger(tick) ? 0 : 1)}
            </text>
          </g>
        ))}
        {times.map((iso, index) => {
          const hour = hourOf(iso)
          const newDay = index === 0 || dayOf(iso) !== dayOf(times[index - 1])
          return (
            <g key={iso} fill={CHART_INK.label}>
              {newDay && index > 0 && (
                <line x1={x(index)} x2={x(index)} y1={TOP} y2={height} stroke={CHART_INK.axis} />
              )}
              {newDay && index < times.length - 6 && (
                <text x={x(index) + (index > 0 ? 5 : 0)} y={height - 3}>
                  {dayShortLabel(iso)}
                </text>
              )}
              {(hour === 6 || hour === 12 || hour === 18) && (
                <text x={x(index)} y={bottom + 13} textAnchor="middle" className="tabular-nums">
                  {hour}
                </text>
              )}
            </g>
          )
        })}
        <line x1={LEFT} x2={WIDTH - RIGHT} y1={bottom} y2={bottom} stroke={CHART_INK.axis} />

        {band && <path d={bandPath(band.upper, band.lower, x, y)} fill="#1d1d1f" fillOpacity={0.07} />}
        {series.map(({ label, color, values, kind = 'line', strong }) =>
          kind === 'bar' ? (
            <g key={label} fill={color}>
              {values.map((value, index) =>
                value ? (
                  <rect
                    key={index}
                    x={x(index) - (plotWidth / last) * 0.36}
                    width={(plotWidth / last) * 0.72}
                    y={y(value)}
                    height={bottom - y(value)}
                    rx={1}
                  />
                ) : null,
              )}
            </g>
          ) : (
            <g key={label}>
              {kind === 'area' && <path d={areaPath(values, x, y, bottom)} fill={color} fillOpacity={0.1} />}
              <path
                d={linePath(values, x, y)}
                fill="none"
                stroke={color}
                strokeWidth={strong ? 2.5 : 2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          ),
        )}

        <line
          x1={x(selectedIndex)}
          x2={x(selectedIndex)}
          y1={TOP - 4}
          y2={bottom}
          stroke={CHART_INK.selection}
          strokeWidth={1.5}
        />
        {hovered !== null && hovered !== selectedIndex && (
          <line x1={x(hovered)} x2={x(hovered)} y1={TOP} y2={bottom} stroke={CHART_INK.label} />
        )}
        {series.map(({ label, color, values, kind }) => {
          const value = values[focus]
          return value == null || kind === 'bar' ? null : (
            <circle key={label} cx={x(focus)} cy={y(value)} r={4} fill={color} stroke="#fff" strokeWidth={2} />
          )
        })}
      </svg>

      <button
        type="button"
        onClick={() => setShowTable((current) => !current)}
        aria-expanded={showTable}
        className="mt-1 rounded text-xs text-accent hover:underline"
      >
        {showTable ? 'Masquer le tableau' : 'Voir en tableau'}
      </button>
      {showTable && (
        <div className="mt-1.5 max-h-52 overflow-auto rounded-md border border-line-soft">
          <table className="w-full text-xs tabular-nums">
            <thead className="sticky top-0 bg-window text-ink-2">
              <tr>
                <th className="px-2 py-1 text-left font-medium">Heure</th>
                {series.map(({ label }) => (
                  <th key={label} className="px-2 py-1 text-right font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {times.map((iso, index) => (
                <tr key={iso} className={clsx('border-t border-line-soft', index === selectedIndex && 'bg-accent-soft')}>
                  <th scope="row" className="whitespace-nowrap px-2 py-0.5 text-left font-normal">
                    {dayTinyLabel(iso)} {clockLabel(iso)}
                  </th>
                  {series.map(({ label, values }) => (
                    <td key={label} className="px-2 py-0.5 text-right">
                      {formatNumber(values[index], digits)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  )
}
