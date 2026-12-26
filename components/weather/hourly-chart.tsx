'use client'

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { areaPath, closestTimeIndex, dayBreakIndices, linePath, niceScale } from '@/lib/weather/chart'
import type { PointDetail } from '@/lib/weather/point'
import { clockLabel, dayShortLabel, fmt, parseLocalIso } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

export type MetricId = 'temperature' | 'wind' | 'precipitation' | 'clouds'

const METRIC_OPTIONS: { id: MetricId; label: string }[] = [
  { id: 'temperature', label: 'Température' },
  { id: 'wind', label: 'Vent' },
  { id: 'precipitation', label: 'Pluie' },
  { id: 'clouds', label: 'Nuages' },
]

interface LineSpec {
  key: string
  label: string
  color: string
  width: number
  dashed?: boolean
  area?: boolean
}

interface MetricConfig {
  unit: string
  decimals: number
  lines: LineSpec[]
  bars?: { key: string; color: string; label: string }
  fixed?: { min: number; max: number; ticks: number[] }
  right?: { key: string; label: string; color: string; ticks: number[] }
  chips: { label: string; color: string; kind: 'line' | 'dashed' | 'bar' }[]
}

const METRIC_CONFIG: Record<MetricId, MetricConfig> = {
  temperature: {
    unit: '°C',
    decimals: 1,
    lines: [
      { key: 'temperature_2m', label: 'Température', color: '#f2a93b', width: 2, area: true },
      { key: 'apparent_temperature', label: 'Ressentie', color: '#9fb4c0', width: 1.3, dashed: true },
    ],
    chips: [
      { label: 'Température', color: '#f2a93b', kind: 'line' },
      { label: 'Ressentie', color: '#9fb4c0', kind: 'dashed' },
    ],
  },
  wind: {
    unit: 'km/h',
    decimals: 0,
    lines: [
      { key: 'wind_speed_10m', label: 'Vent moyen', color: '#f2a93b', width: 2, area: true },
      { key: 'wind_gusts_10m', label: 'Rafales', color: '#e06c4b', width: 1.3, dashed: true },
    ],
    chips: [
      { label: 'Vent moyen 10 m', color: '#f2a93b', kind: 'line' },
      { label: 'Rafales', color: '#e06c4b', kind: 'dashed' },
    ],
  },
  precipitation: {
    unit: 'mm/h',
    decimals: 1,
    bars: { key: 'precipitation', color: '#6fb1ef', label: 'Pluie' },
    lines: [],
    right: { key: 'precipitation_probability', label: 'Probabilité', color: '#e6eef3', ticks: [0, 50, 100] },
    chips: [
      { label: 'Pluie (mm/h)', color: '#6fb1ef', kind: 'bar' },
      { label: 'Probabilité (%)', color: '#e6eef3', kind: 'dashed' },
    ],
  },
  clouds: {
    unit: '%',
    decimals: 0,
    fixed: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] },
    lines: [
      { key: 'cloud_cover', label: 'Couverture totale', color: '#e9eef1', width: 2, area: true },
      { key: 'cloud_cover_low', label: 'Nuages bas', color: '#6fc3d9', width: 1.3 },
      { key: 'cloud_cover_mid', label: 'Nuages moyens', color: '#b8a6f5', width: 1.3 },
      { key: 'cloud_cover_high', label: 'Nuages hauts', color: '#f2c56b', width: 1.3 },
    ],
    chips: [
      { label: 'Totale', color: '#e9eef1', kind: 'line' },
      { label: 'Bas', color: '#6fc3d9', kind: 'line' },
      { label: 'Moyens', color: '#b8a6f5', kind: 'line' },
      { label: 'Hauts', color: '#f2c56b', kind: 'line' },
    ],
  },
}

const W = 360
const H = 204
const ML = 36
const MT = 14
const MB = 36

interface HourlyChartProps {
  detail: PointDetail
  selectedTime: string | null
  onSelectTime: (time: string) => void
}

export function HourlyChart({ detail, selectedTime, onSelectTime }: HourlyChartProps) {
  const [metric, setMetric] = useState<MetricId>('temperature')
  const svgRef = useRef<SVGSVGElement>(null)

  const times = detail.times
  const n = times.length
  const config = METRIC_CONFIG[metric]
  const selectedIndex = closestTimeIndex(times, selectedTime)
  const MR = config.right ? 26 : 10
  const PW = W - ML - MR
  const PH = H - MT - MB
  const bottom = MT + PH
  const x = (index: number) => ML + (n > 1 ? (index / (n - 1)) * PW : 0)

  const scale = useMemo(() => {
    if (config.fixed) return config.fixed
    const values: number[] = []
    for (const line of config.lines) {
      for (const value of detail.hourly[line.key] ?? []) if (value != null && Number.isFinite(value)) values.push(value)
    }
    if (config.bars) {
      for (const value of detail.hourly[config.bars.key] ?? []) if (value != null && Number.isFinite(value)) values.push(value)
    }
    if (metric === 'precipitation') {
      const nice = niceScale(values, { min: 0, count: 3 })
      return { min: 0, max: Math.max(2, nice.max), ticks: nice.ticks.filter((t) => t <= Math.max(2, nice.max)) }
    }
    return niceScale(values, { count: 4 })
  }, [config, detail, metric])

  const y = (value: number) => MT + (1 - (value - scale.min) / (scale.max - scale.min || 1)) * PH
  const rightY = (value: number) => MT + (1 - Math.max(0, Math.min(100, value)) / 100) * PH

  const breaks = useMemo(() => dayBreakIndices(times), [times])
  const hourTicks = useMemo(
    () =>
      times
        .map((iso, index) => ({ index, hour: parseLocalIso(iso).hour }))
        .filter(({ hour }) => hour % 6 === 0),
    [times],
  )

  function selectFromPointer(event: ReactPointerEvent<SVGRectElement>) {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || n < 2) return
    const localX = ((event.clientX - rect.left) / rect.width) * W
    const ratio = Math.max(0, Math.min(1, (localX - ML) / PW))
    onSelectTime(times[Math.round(ratio * (n - 1))])
  }

  const primaryValues = config.bars
    ? (detail.hourly[config.bars.key] ?? [])
    : (detail.hourly[config.lines[0]?.key ?? ''] ?? [])
  const cursorValue = primaryValues[selectedIndex]
  const gradientId = `hourly-area-${metric}`
  const barWidth = Math.max(2, (PW / Math.max(1, n)) * 0.62)
  const maxPrecip = detail.hourly.precipitation ?? []

  return (
    <div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Variable affichée dans le graphique">
        {METRIC_OPTIONS.map((option) => {
          const active = option.id === metric
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => setMetric(option.id)}
              className={cn(
                'h-7 rounded-md border px-2.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                active
                  ? 'border-signal/60 bg-signal/15 text-signal'
                  : 'border-hairline text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {config.chips.map((chip) => (
          <span key={chip.label} className="inline-flex items-center gap-1.5 font-mono text-[9.5px] text-muted-foreground">
            {chip.kind === 'bar' ? (
              <span className="h-2 w-2 rounded-[1px]" style={{ backgroundColor: chip.color }} aria-hidden />
            ) : (
              <span
                className="w-3.5 border-t-2"
                style={{ borderColor: chip.color, borderTopStyle: chip.kind === 'dashed' ? 'dashed' : 'solid' }}
                aria-hidden
              />
            )}
            {chip.label}
          </span>
        ))}
        <span className="ml-auto font-mono text-[9.5px] text-muted-foreground/75">
          {clockLabel(times[selectedIndex] ?? '')} · {fmt(cursorValue, config.decimals)} {config.unit}
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1.5 w-full select-none overflow-visible"
        role="img"
        aria-label={`Graphique horaire — ${METRIC_OPTIONS.find((m) => m.id === metric)?.label} sur ${times.length} heures. Cliquez pour caler l’heure.`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={config.lines[0]?.color ?? '#f2a93b'} stopOpacity="0.3" />
            <stop offset="100%" stopColor={config.lines[0]?.color ?? '#f2a93b'} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid + left ticks */}
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={ML}
              x2={ML + PW}
              y1={y(tick)}
              y2={y(tick)}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <text
              x={ML - 5}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="8.5"
              className="fill-current font-mono tabular-nums text-muted-foreground"
            >
              {fmt(tick, Number.isInteger(tick) ? 0 : 1)}
            </text>
          </g>
        ))}
        <text x={ML - 5} y={MT - 4} textAnchor="end" fontSize="8" className="fill-current font-mono text-muted-foreground/70">
          {config.unit}
        </text>

        {/* Right axis (precipitation probability) */}
        {config.right &&
          config.right.ticks.map((tick) => (
            <text
              key={tick}
              x={ML + PW + 5}
              y={MT + (1 - tick / 100) * PH + 3}
              textAnchor="start"
              fontSize="8"
              className="fill-current font-mono tabular-nums text-muted-foreground/80"
            >
              {tick} %
            </text>
          ))}

        {/* Day separators and x labels */}
        {breaks.map((index) => (
          <g key={`break-${index}`}>
            <line
              x1={x(index)}
              x2={x(index)}
              y1={MT}
              y2={bottom}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="2 3"
            />
            <text x={x(index) + 4} y={H - 4} fontSize="8.5" className="fill-current font-mono text-foreground/60">
              {dayShortLabel(times[index])}
            </text>
          </g>
        ))}
        <text x={ML} y={H - 4} fontSize="8.5" className="fill-current font-mono text-foreground/60">
          {dayShortLabel(times[0] ?? '')}
        </text>
        {hourTicks.map(({ index, hour }) => {
          if (hour === 0) return null
          return (
            <text
              key={`hour-${index}`}
              x={x(index)}
              y={bottom + 14}
              textAnchor="middle"
              fontSize="8"
              className="fill-current font-mono tabular-nums text-muted-foreground/70"
            >
              {String(hour).padStart(2, '0')}h
            </text>
          )
        })}
        <line x1={ML} x2={ML + PW} y1={bottom} y2={bottom} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />

        {/* Areas behind lines */}
        {config.lines.map((line) =>
          line.area ? (
            <path
              key={`area-${line.key}`}
              d={areaPath(detail.hourly[line.key] ?? [], x, y, bottom)}
              fill={`url(#${gradientId})`}
              stroke="none"
            />
          ) : null,
        )}

        {/* Precipitation bars */}
        {config.bars &&
          maxPrecip.map((value, index) => {
            if (value == null || !Number.isFinite(value) || value <= 0) return null
            const barTop = y(Math.min(value, scale.max))
            return (
              <rect
                key={`bar-${index}`}
                x={x(index) - barWidth / 2}
                y={barTop}
                width={barWidth}
                height={Math.max(1, bottom - barTop)}
                rx="1"
                fill={config.bars?.color ?? '#6fb1ef'}
                fillOpacity="0.88"
              />
            )
          })}

        {/* Lines */}
        {config.lines.map((line) => (
          <path
            key={`line-${line.key}`}
            d={linePath(detail.hourly[line.key] ?? [], x, y)}
            fill="none"
            stroke={line.color}
            strokeWidth={line.width}
            strokeDasharray={line.dashed ? '3 3' : undefined}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}

        {/* Right axis series (dashed) */}
        {config.right && detail.hourly[config.right.key] && (
          <path
            d={linePath(detail.hourly[config.right.key] ?? [], x, rightY)}
            fill="none"
            stroke={config.right.color}
            strokeWidth="1.4"
            strokeDasharray="3 3"
            strokeLinejoin="round"
          />
        )}

        {/* Selected time cursor */}
        <line x1={x(selectedIndex)} x2={x(selectedIndex)} y1={MT} y2={bottom} stroke="#f2a93b" strokeWidth="1.2" />
        {cursorValue != null && Number.isFinite(cursorValue) && (
          <circle
            cx={x(selectedIndex)}
            cy={config.bars ? y(Math.min(cursorValue, scale.max)) : y(cursorValue)}
            r="3.2"
            fill="#f2a93b"
            stroke="#0a1116"
            strokeWidth="1.4"
          />
        )}

        <rect
          x={ML}
          y={MT}
          width={PW}
          height={PH}
          fill="transparent"
          style={{ cursor: 'crosshair' }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            selectFromPointer(event)
          }}
          onPointerMove={(event) => {
            if (event.buttons > 0) selectFromPointer(event)
          }}
        />
      </svg>
    </div>
  )
}
