'use client'

import { useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { ALTITUDE_TEMPERATURE } from '@/lib/weather/catalog'
import { closestTimeIndex, dayBreakIndices } from '@/lib/weather/chart'
import { paletteGradient, samplePalette } from '@/lib/weather/palette'
import { PRESSURE_LEVELS, type PointDetail } from '@/lib/weather/point'
import { cardinal, dayShortLabel, fmt, parseLocalIso } from '@/lib/weather/time'

const LEVELS_TOP_DOWN: number[] = [...PRESSURE_LEVELS].reverse()
const ROW_HEIGHT = 26

interface VerticalSectionProps {
  detail: PointDetail
  selectedTime: string | null
  onSelectTime: (time: string) => void
}

function cellBackground(temp: number, cloud: number): CSSProperties {
  const [r, g, b] = samplePalette(ALTITUDE_TEMPERATURE.stops, temp)
  const alpha = Number.isFinite(cloud) ? Math.max(0, Math.min(1, cloud / 100)) * 0.8 : 0
  return {
    backgroundColor: `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`,
    backgroundImage: `linear-gradient(rgba(244,248,252,${alpha.toFixed(3)}), rgba(244,248,252,${alpha.toFixed(3)}))`,
  }
}

function altitudeLabel(level: number, altitudes: Record<number, number>): string {
  const meters = altitudes[level]
  if (meters == null || !Number.isFinite(meters)) return '—'
  if (meters >= 1000) return `≈ ${fmt(meters / 1000, 1)} km`
  return `≈ ${fmt(Math.round(meters / 10) * 10, 0)} m`
}

export function VerticalSection({ detail, selectedTime, onSelectTime }: VerticalSectionProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ col: number; row: number } | null>(null)

  const times = detail.times
  const cols = times.length
  const selectedIndex = closestTimeIndex(times, selectedTime)
  const breaks = useMemo(() => dayBreakIndices(times), [times])

  const altitudes = useMemo(() => {
    const result: Record<number, number> = {}
    for (const level of LEVELS_TOP_DOWN) {
      const series = detail.hourly[`geopotential_height_${level}hPa`] ?? []
      const finite = series.filter((v): v is number => v != null && Number.isFinite(v))
      result[level] = finite.length ? finite.reduce((sum, v) => sum + v, 0) / finite.length : Number.NaN
    }
    return result
  }, [detail])

  const cells = useMemo<ReactNode[]>(() => {
    const nodes: ReactNode[] = []
    LEVELS_TOP_DOWN.forEach((level, rowIndex) => {
      const temps = detail.hourly[`temperature_${level}hPa`] ?? []
      const clouds = detail.hourly[`cloud_cover_${level}hPa`] ?? []
      const speeds = detail.hourly[`wind_speed_${level}hPa`] ?? []
      const directions = detail.hourly[`wind_direction_${level}hPa`] ?? []
      for (let col = 0; col < cols; col++) {
        const temp = temps[col]
        const cloud = clouds[col] ?? 0
        const speed = speeds[col]
        const direction = directions[col]
        const validTemp = temp != null && Number.isFinite(temp)
        const showArrow = col % 9 === 4 && speed != null && direction != null && Number.isFinite(speed)
        const style: CSSProperties = {
          ...(validTemp ? cellBackground(temp, cloud) : { backgroundColor: '#18252e' }),
          borderBottom: rowIndex < LEVELS_TOP_DOWN.length - 1 ? '1px solid rgba(6,12,16,0.3)' : undefined,
        }
        nodes.push(
          <div key={`${level}-${col}`} className="relative h-[26px]" style={style}>
            {showArrow && (
              <svg
                viewBox="0 0 16 16"
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 h-3.5 w-3.5"
                style={{ transform: `translate(-50%, -50%) rotate(${(direction ?? 0) + 180}deg)` }}
              >
                <path
                  d="M8 2L12.4 8H9.6V14H6.4V8H3.6Z"
                  fill="#f7fbfd"
                  stroke="#08111a"
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>,
        )
      }
    })
    return nodes
  }, [detail, cols])

  const hourTicks = useMemo(
    () =>
      times
        .map((iso, index) => ({ index, hour: parseLocalIso(iso).hour }))
        .filter(({ hour }) => hour % 6 === 0 && hour !== 0),
    [times],
  )

  function gridPosition(event: ReactMouseEvent<HTMLDivElement>) {
    const rect = gridRef.current?.getBoundingClientRect()
    if (!rect) return null
    const col = Math.max(0, Math.min(cols - 1, Math.floor(((event.clientX - rect.left) / rect.width) * cols)))
    const row = Math.max(
      0,
      Math.min(LEVELS_TOP_DOWN.length - 1, Math.floor(((event.clientY - rect.top) / rect.height) * LEVELS_TOP_DOWN.length)),
    )
    return { col, row }
  }

  const focus = hover ?? { col: selectedIndex, row: LEVELS_TOP_DOWN.indexOf(850) }
  const focusLevel = LEVELS_TOP_DOWN[focus.row]
  const focusTemp = detail.hourly[`temperature_${focusLevel}hPa`]?.[focus.col]
  const focusCloud = detail.hourly[`cloud_cover_${focusLevel}hPa`]?.[focus.col]
  const focusSpeed = detail.hourly[`wind_speed_${focusLevel}hPa`]?.[focus.col]
  const focusDir = detail.hourly[`wind_direction_${focusLevel}hPa`]?.[focus.col]

  return (
    <div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        Coupe heure par heure au-dessus du point : température en fond, nuages en blanc, vent en flèches. Cliquez pour
        caler l’heure.
      </p>

      <div className="mt-2.5 flex gap-1.5">
        <div className="flex w-[54px] shrink-0 flex-col" aria-hidden>
          {LEVELS_TOP_DOWN.map((level) => (
            <div key={level} className="flex h-[26px] flex-col justify-center">
              <span className="font-mono text-[10px] leading-none text-foreground/90">{level} hPa</span>
              <span className="mt-0.5 font-mono text-[8.5px] leading-none text-muted-foreground">
                {altitudeLabel(level, altitudes)}
              </span>
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            ref={gridRef}
            role="img"
            aria-label="Coupe verticale : température, nuages et vent par niveau de pression au fil des heures"
            className="relative cursor-crosshair overflow-hidden rounded-[4px] border border-hairline/80"
            onPointerMove={(event) => setHover(gridPosition(event))}
            onPointerLeave={() => setHover(null)}
            onClick={(event) => {
              const position = gridPosition(event)
              if (position) onSelectTime(times[position.col])
            }}
          >
            <div
              className="grid"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: `${ROW_HEIGHT}px` }}
            >
              {cells}
            </div>
            <div
              className="pointer-events-none absolute inset-y-0 border-x border-signal bg-white/[0.07]"
              style={{
                left: `${(selectedIndex / Math.max(1, cols)) * 100}%`,
                width: `${100 / Math.max(1, cols)}%`,
              }}
            />
          </div>

          <div className="relative mt-1 h-4" aria-hidden>
            {breaks.map((index) => (
              <span
                key={`day-${index}`}
                className="absolute top-0 whitespace-nowrap font-mono text-[8.5px] font-medium uppercase tracking-[0.08em] text-foreground/70"
                style={{ left: `${((index + 0.5) / cols) * 100}%`, transform: 'translateX(-50%)' }}
              >
                {dayShortLabel(times[index])}
              </span>
            ))}
            {hourTicks.map(({ index, hour }) => (
              <span
                key={`hour-${index}`}
                className="absolute top-0 -translate-x-1/2 font-mono text-[8px] tabular-nums text-muted-foreground/75"
                style={{ left: `${((index + 0.5) / cols) * 100}%` }}
              >
                {String(hour).padStart(2, '0')}h
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-md border border-hairline bg-raised/40 px-2.5 py-2">
        <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          <span>Température en altitude</span>
          <span className="text-muted-foreground/70">nuages : voile blanc</span>
        </div>
        <div
          className="mt-1.5 h-2 w-full rounded-[3px] border border-black/50"
          style={{ backgroundImage: paletteGradient(ALTITUDE_TEMPERATURE.stops, ALTITUDE_TEMPERATURE.domain) }}
        />
        <div className="mt-0.5 flex justify-between font-mono text-[9px] tabular-nums text-muted-foreground">
          {ALTITUDE_TEMPERATURE.ticks.map((tick) => (
            <span key={tick}>{fmt(tick, 0)}</span>
          ))}
          <span>°C</span>
        </div>
      </div>

      <p className="mt-2 min-h-[32px] rounded-md border border-hairline/70 bg-chassis/60 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-foreground/85">
        <span className="text-signal">{focusLevel} hPa</span> · {altitudeLabel(focusLevel, altitudes)} ·{' '}
        {fmt(focusTemp, 1)} °C · vent {fmt(focusSpeed, 0)} km/h {cardinal(focusDir)} · nuages {fmt(focusCloud, 0)} %
        <span className="mt-0.5 block text-[9px] text-muted-foreground">
          {hover ? 'Survol de la coupe' : `Heure sélectionnée · ${dayShortLabel(times[focus.col] ?? '')}`}
        </span>
      </p>
    </div>
  )
}
