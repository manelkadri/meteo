'use client'

import { useMemo, type ReactNode } from 'react'
import { Droplets, Info, Loader2, Sun, Thermometer, Wind } from 'lucide-react'
import { closestTimeIndex, niceScale } from '@/lib/weather/chart'
import {
  ENV_SOURCES,
  POLLENS,
  POLLUTANTS,
  VIGILANCE_INFO,
  bandLevel,
  eaqiLevel,
  isInPollenCoverage,
  precipRisk,
  uvLevel,
  type LevelInfo,
} from '@/lib/weather/environment'
import type { FloodForecast, PointAir, PointDetail } from '@/lib/weather/point'
import { cardinal, clockLabel, dayShortLabel, fmt, timeLabelInZone } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

interface EnvironmentTabProps {
  lat: number
  lng: number
  timeZone: string
  selectedTime: string | null
  detail: PointDetail | null | undefined
  air: PointAir | null | undefined
  airError: string | null
  airLoading: boolean
  flood: FloodForecast | null | undefined
  floodError: string | null
  floodLoading: boolean
  onRetryAir: () => void
  onRetryFlood: () => void
}

function LevelBadge({ level, fallback = 'Indisponible' }: { level: LevelInfo | null; fallback?: string }) {
  if (!level) {
    return (
      <span className="shrink-0 rounded-full border border-hairline px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
        {fallback}
      </span>
    )
  }
  return (
    <span
      className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em]"
      style={{ color: level.color, borderColor: `${level.color}66`, backgroundColor: `${level.color}1a` }}
    >
      {level.label}
    </span>
  )
}

function EnvCard({
  title,
  source,
  badge,
  children,
  className,
}: {
  title: string
  source?: string
  badge?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-md border border-hairline bg-raised/35 p-3', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[12px] font-semibold leading-tight text-foreground">{title}</h3>
          {source && <p className="mt-0.5 truncate font-mono text-[9px] text-muted-foreground/80">{source}</p>}
        </div>
        {badge}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function SkeletonLines() {
  return (
    <div className="space-y-1.5" aria-hidden>
      <div className="h-2.5 w-2/3 animate-pulse rounded bg-accent" />
      <div className="h-2.5 w-1/2 animate-pulse rounded bg-accent/70" />
      <div className="h-2.5 w-3/4 animate-pulse rounded bg-accent/50" />
    </div>
  )
}

function valueAt(series: Array<number | null> | undefined, index: number): number | null {
  if (!series) return null
  const value = series[index]
  return value != null && Number.isFinite(value) ? value : null
}

export function EnvironmentTab({
  lat,
  lng,
  timeZone,
  selectedTime,
  detail,
  air,
  airError,
  airLoading,
  flood,
  floodError,
  floodLoading,
  onRetryAir,
  onRetryFlood,
}: EnvironmentTabProps) {
  const detailTimes = useMemo(() => detail?.times ?? [], [detail])
  const detailIndex = closestTimeIndex(detailTimes, selectedTime)
  const selectedHour = detailTimes[detailIndex] ?? selectedTime

  const airTimes = useMemo(() => air?.times ?? [], [air])
  const airIndex = closestTimeIndex(airTimes, selectedHour)
  const airHour = useMemo(() => air?.hourly ?? {}, [air])

  const airData = useMemo(() => {
    if (!air) return null
    const aqi = valueAt(airHour.european_aqi, airIndex)
    const pollutants = POLLUTANTS.map((pollutant) => {
      const value = valueAt(airHour[pollutant.key], airIndex)
      return { ...pollutant, value, level: bandLevel(value, pollutant.thresholds) }
    })
    return { aqi, aqiLevel: eaqiLevel(aqi), pollutants }
  }, [air, airHour, airIndex])

  const uvData = useMemo(() => {
    if (!air) return null
    const current = valueAt(airHour.uv_index, airIndex)
    const currentTime = airTimes[airIndex]
    if (!currentTime) return { current, level: uvLevel(current), day: [], peak: null as { time: string; value: number } | null }
    const dayKey = currentTime.slice(0, 10)
    const day: { hour: number; value: number | null }[] = []
    let peak: { time: string; value: number } | null = null
    airTimes.forEach((time, index) => {
      if (!time.startsWith(dayKey)) return
      const value = valueAt(airHour.uv_index, index)
      day.push({ hour: Number(time.slice(11, 13)), value })
      if (value != null && (peak == null || value > peak.value)) peak = { time, value }
    })
    return { current, level: uvLevel(current), day, peak }
  }, [air, airHour, airIndex, airTimes])

  const pollenData = useMemo(() => {
    const covered = isInPollenCoverage(lng, lat)
    if (!covered) return { covered, rows: [], allMissing: true }
    const rows = POLLENS.map((pollen) => {
      const value = air ? valueAt(airHour[pollen.key], airIndex) : null
      return { ...pollen, value, level: bandLevel(value, pollen.thresholds) }
    })
    return { covered, rows, allMissing: rows.every((row) => row.value == null) }
  }, [air, airHour, airIndex, lat, lng])

  const precipData = useMemo(() => {
    if (!detail || detailTimes.length === 0) return null
    const precipitation = detail.hourly.precipitation ?? []
    const probability = detail.hourly.precipitation_probability ?? []
    const slice = precipitation.slice(detailIndex, detailIndex + 24)
    const next12 = precipitation.slice(detailIndex, detailIndex + 12)
    const finite = (list: Array<number | null>) => list.filter((v): v is number => v != null && Number.isFinite(v))
    const sum = (list: Array<number | null>) => finite(list).reduce((total, v) => total + v, 0)
    const cum12 = finite(next12).length > 0 ? sum(next12) : null
    const cum24 = finite(slice).length > 0 ? sum(slice) : null
    const maxHourly = finite(slice).length > 0 ? Math.max(0, ...finite(slice)) : null
    const maxProbability = finite(probability.slice(detailIndex, detailIndex + 12))
    const days = new Map<string, number>()
    detailTimes.forEach((time, index) => {
      if (index < detailIndex) return
      const key = time.slice(0, 10)
      const value = precipitation[index]
      if (value == null || !Number.isFinite(value)) return
      days.set(key, (days.get(key) ?? 0) + value)
    })
    const daily = Array.from(days.entries())
      .slice(0, 3)
      .map(([date, total]) => ({ date, total }))
    return {
      cum12,
      cum24,
      maxHourly,
      maxProbability: maxProbability.length ? Math.max(...maxProbability) : null,
      daily,
      risk: precipRisk(maxHourly, cum24),
    }
  }, [detail, detailTimes, detailIndex])

  const comfort = useMemo(() => {
    if (!detail) return null
    const feels = valueAt(detail.hourly.apparent_temperature, detailIndex)
    const speed = valueAt(detail.hourly.wind_speed_10m, detailIndex)
    const direction = valueAt(detail.hourly.wind_direction_10m, detailIndex)
    const gustNext = detail.hourly.wind_gusts_10m?.slice(detailIndex, detailIndex + 12) ?? []
    const gusts = gustNext.filter((v): v is number => v != null && Number.isFinite(v))
    const feelsNext = detail.hourly.apparent_temperature?.slice(detailIndex, detailIndex + 12) ?? []
    const feelsValues = feelsNext.filter((v): v is number => v != null && Number.isFinite(v))
    return {
      feels,
      speed,
      direction,
      gustMax: gusts.length ? Math.max(...gusts) : null,
      feelsMin: feelsValues.length ? Math.min(...feelsValues) : null,
      feelsMax: feelsValues.length ? Math.max(...feelsValues) : null,
    }
  }, [detail, detailIndex])

  const floodData = useMemo(() => {
    if (!flood) return null
    const points = flood.times
      .map((time, index) => ({ time, value: valueAt(flood.discharge, index), max: valueAt(flood.dischargeMax, index) }))
      .filter((point): point is { time: string; value: number; max: number | null } => point.value != null)
    if (points.length === 0) return { points, peak: null as { time: string; value: number } | null, trend: null as string | null, scale: null as null | ReturnType<typeof niceScale> }
    const peak = points.reduce((best, point) => (point.value > best.value ? point : best), points[0])
    const first = points[0].value
    const last = points[points.length - 1].value
    const trend =
      last > first * 1.1
        ? 'Débit prévu en hausse sur la semaine'
        : last < first * 0.9
          ? 'Débit prévu en baisse sur la semaine'
          : 'Débit globalement stable sur la semaine'
    return { points, peak, trend, scale: niceScale(points.map((p) => p.value), { min: 0, count: 3 }) }
  }, [flood])

  const hasAir = Boolean(air)
  const airUpdated = air ? timeLabelInZone(new Date(air.fetchedAt), timeZone) : null
  const floodUpdated = flood ? timeLabelInZone(new Date(flood.fetchedAt), timeZone) : null

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] leading-snug text-muted-foreground">
        Indicateurs au point sélectionné{selectedHour ? ` · ${clockLabel(selectedHour)}` : ''}. Chaque valeur provient
        de sa source ; une donnée absente est signalée comme indisponible, jamais remplacée par zéro.
      </p>

      {/* Qualité de l'air */}
      <EnvCard
        title="Qualité de l’air"
        source={
          hasAir
            ? `${ENV_SOURCES.air} · ${clockLabel(airTimes[airIndex] ?? '')} · maj ${airUpdated}`
            : ENV_SOURCES.air
        }
        badge={<LevelBadge level={airData?.aqiLevel ?? null} />}
      >
        {airLoading && !air ? (
          <SkeletonLines />
        ) : airError && !air ? (
          <div className="space-y-2">
            <p className="text-[11px] leading-snug text-muted-foreground">
              Qualité de l’air indisponible : {airError}
            </p>
            <button
              type="button"
              onClick={onRetryAir}
              className="inline-flex h-7 items-center rounded-md bg-signal px-2.5 text-[11px] font-medium text-signal-ink transition-colors hover:bg-signal/85"
            >
              Réessayer
            </button>
          </div>
        ) : airData ? (
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[26px] leading-none tabular-nums text-foreground">
                  {fmt(airData.aqi, 0)}
                  <span className="ml-1.5 text-[10px] text-muted-foreground">EAQI</span>
                </p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  {airData.aqiLevel?.advice ?? 'Indice européen de qualité de l’air indisponible.'}
                </p>
              </div>
              <p className="shrink-0 rounded-md border border-hairline/70 bg-chassis/60 px-2 py-1 font-mono text-[9px] text-muted-foreground">
                seuils EEA
              </p>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              {airData.pollutants.map((pollutant) => {
                const reference = pollutant.thresholds[2] * 1.25
                const width = pollutant.value == null ? 0 : Math.min(100, (pollutant.value / reference) * 100)
                return (
                  <li key={pollutant.key}>
                    <div className="flex items-baseline gap-2">
                      <span className="w-8 shrink-0 font-mono text-[10px] text-foreground/85">{pollutant.label}</span>
                      <span className="min-w-0 flex-1 font-mono text-[10px] tabular-nums text-muted-foreground">
                        {pollutant.value == null ? 'Donnée indisponible' : `${fmt(pollutant.value, pollutant.value < 10 ? 1 : 0)} ${pollutant.unit}`}
                      </span>
                      <LevelBadge level={pollutant.level} />
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{ width: `${width}%`, backgroundColor: pollutant.level?.color ?? '#41525d' }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 font-mono text-[9px] leading-snug text-muted-foreground/75">
              Seuils indicatifs OMS/UE pour les polluants ; EAQI pour l’indice global.
            </p>
          </>
        ) : null}
      </EnvCard>

      {/* Indice UV */}
      <EnvCard
        title="Indice UV"
        source={hasAir ? `${ENV_SOURCES.air} · ${clockLabel(airTimes[airIndex] ?? '')}` : ENV_SOURCES.air}
        badge={<LevelBadge level={uvData?.level ?? null} />}
      >
        {airLoading && !air ? (
          <SkeletonLines />
        ) : airError && !air ? (
          <p className="text-[11px] leading-snug text-muted-foreground">Indice UV indisponible : {airError}</p>
        ) : uvData ? (
          <>
            <div className="flex items-end justify-between gap-3">
              <p className="font-mono text-[26px] leading-none tabular-nums text-foreground">
                {uvData.current == null ? '—' : fmt(uvData.current, 1)}
                {uvData.current != null && <span className="ml-1.5 text-[10px] text-muted-foreground">UV</span>}
              </p>
              <p className="max-w-[220px] text-right text-[11px] leading-snug text-muted-foreground">
                {uvData.level?.advice ?? 'Valeur indisponible à cette heure.'}
              </p>
            </div>
            {uvData.peak && (
              <p className="mt-2 font-mono text-[10px] text-foreground/85">
                Maximum prévu aujourd’hui : <span className="text-signal">{fmt(uvData.peak.value, 1)}</span> à{' '}
                {clockLabel(uvData.peak.time)}
              </p>
            )}
            {uvData.day.length > 0 && (
              <div className="mt-2" aria-hidden>
                <svg viewBox="0 0 320 58" className="w-full">
                  {uvData.day.map((point, index) => {
                    const value = point.value
                    const level = uvLevel(value)
                    const height = value == null ? 0 : Math.max(1, (value / 11) * 44)
                    const barWidth = 320 / Math.max(uvData.day.length, 1) - 2
                    return (
                      <rect
                        key={point.hour}
                        x={index * (320 / Math.max(uvData.day.length, 1)) + 1}
                        y={48 - height}
                        width={barWidth}
                        height={height}
                        rx="1.5"
                        fill={level?.color ?? '#41525d'}
                        fillOpacity={index === uvData.day.findIndex((d) => clockLabel(`1970-01-01T${String(d.hour).padStart(2, '0')}:00`) === clockLabel(airTimes[airIndex] ?? '')) ? 1 : 0.55}
                      />
                    )
                  })}
                  <line x1="0" x2="320" y1="48.5" y2="48.5" stroke="rgba(255,255,255,0.12)" />
                </svg>
                <div className="mt-0.5 flex justify-between font-mono text-[9px] text-muted-foreground/75">
                  <span>00 h</span>
                  <span>06 h</span>
                  <span>12 h</span>
                  <span>18 h</span>
                  <span>23 h</span>
                </div>
              </div>
            )}
          </>
        ) : null}
      </EnvCard>

      {/* Pollens */}
      <EnvCard
        title="Pollens"
        source={pollenData.covered ? `${ENV_SOURCES.air} · seuils indicatifs` : ENV_SOURCES.air}
        badge={
          <LevelBadge
            level={pollenData.rows.reduce<(LevelInfo & { index: number }) | null>(
              (best, row) => (row.level && (!best || row.level.index > best.index) ? row.level : best),
              null,
            )}
            fallback="Non disponible"
          />
        }
      >
        {!pollenData.covered ? (
          <p className="text-[11px] leading-snug text-muted-foreground">
            Données non disponibles : la couverture pollens CAMS Europe s’arrête aux frontières du continent et ce lieu
            n’est pas couvert.
          </p>
        ) : airLoading && !air ? (
          <SkeletonLines />
        ) : airError && !air ? (
          <p className="text-[11px] leading-snug text-muted-foreground">Pollens indisponibles : {airError}</p>
        ) : pollenData.allMissing ? (
          <p className="text-[11px] leading-snug text-muted-foreground">
            Données non disponibles pour ce lieu à cette échéance.
          </p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {pollenData.rows.map((pollen) => (
                <li key={pollen.key} className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-[11px] text-foreground/85">{pollen.label}</span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                    {pollen.value == null ? '—' : fmt(pollen.value, 0)}
                  </span>
                  {pollen.level && (
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: pollen.level.color }}
                      title={pollen.level.label}
                    />
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 font-mono text-[9px] leading-snug text-muted-foreground/75">
              Concentration en grains/m³ · niveaux déduits de seuils indicatifs (faible, modéré, élevé, très élevé).
            </p>
          </>
        )}
      </EnvCard>

      {/* Précipitations */}
      <EnvCard
        title="Précipitations"
        source="Open-Meteo forecast (best match) · cumuls sur la prévision horaire"
        badge={
          precipData ? (
            <span
              className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em]"
              style={{
                color: precipData.risk.color,
                borderColor: `${precipData.risk.color}66`,
                backgroundColor: `${precipData.risk.color}1a`,
              }}
            >
              {precipData.risk.label}
            </span>
          ) : null
        }
      >
        {!detail ? (
          detailTimes.length === 0 ? <SkeletonLines /> : <p className="text-[11px] text-muted-foreground">Prévisions indisponibles.</p>
        ) : precipData ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Cumul 24 h</p>
                <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                  {fmt(precipData.cum24, 1)}
                  <span className="ml-1 text-[9px] text-muted-foreground">mm</span>
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Cumul 12 h</p>
                <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                  {fmt(precipData.cum12, 1)}
                  <span className="ml-1 text-[9px] text-muted-foreground">mm</span>
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Pic horaire</p>
                <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                  {fmt(precipData.maxHourly, 1)}
                  <span className="ml-1 text-[9px] text-muted-foreground">mm/h</span>
                </p>
              </div>
            </div>
            {precipData.daily.length > 0 && (
              <div className="mt-2.5 flex items-end gap-2">
                {precipData.daily.map((day) => {
                  const max = Math.max(1, ...precipData.daily.map((item) => item.total))
                  const height = Math.max(2, (day.total / max) * 44)
                  return (
                    <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                      <span className="font-mono text-[9.5px] tabular-nums text-foreground/85">{fmt(day.total, 1)} mm</span>
                      <div className="flex h-[46px] w-full items-end justify-center">
                        <div
                          className="w-7 rounded-t-[3px] bg-chart-2/80"
                          style={{ height: `${height}px`, minHeight: day.total > 0 ? '3px' : '1px' }}
                        />
                      </div>
                      <span className="font-mono text-[9px] text-muted-foreground">{dayShortLabel(`${day.date}T12:00`)}</span>
                    </div>
                  )
                })}
              </div>
            )}
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              {precipData.risk.detail} Probabilité maximale sur 12 h : {precipData.maxProbability == null ? '—' : `${fmt(precipData.maxProbability, 0)} %`}.
            </p>
            <p className="mt-1.5 font-mono text-[9px] leading-snug text-muted-foreground/75">
              Lecture indicative de la prévision de pluie : ce n’est pas une vigilance crues officielle.
            </p>
          </>
        ) : null}
      </EnvCard>

      {/* Hydrologie */}
      <EnvCard
        title="Rivières et crues"
        source={flood ? `${ENV_SOURCES.flood} · 7 jours · maj ${floodUpdated}` : ENV_SOURCES.flood}
        badge={
          floodData?.peak ? (
            <span className="shrink-0 rounded-full border border-hairline px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-chart-2">
              GloFAS
            </span>
          ) : null
        }
      >
        {floodLoading && !flood ? (
          <SkeletonLines />
        ) : floodError && !flood ? (
          <div className="space-y-2">
            <p className="text-[11px] leading-snug text-muted-foreground">
              Indicateur hydrologique indisponible : {floodError}
            </p>
            <button
              type="button"
              onClick={onRetryFlood}
              className="inline-flex h-7 items-center rounded-md bg-signal px-2.5 text-[11px] font-medium text-signal-ink transition-colors hover:bg-signal/85"
            >
              Réessayer
            </button>
          </div>
        ) : floodData && floodData.points.length > 0 && floodData.scale ? (
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  Débit prévu {dayShortLabel(`${floodData.points[0].time}T12:00`)}
                </p>
                <p className="mt-0.5 font-mono text-[20px] leading-none tabular-nums text-foreground">
                  {fmt(floodData.points[0].value, floodData.points[0].value < 10 ? 2 : 1)}
                  <span className="ml-1 text-[9px] text-muted-foreground">{flood?.unit ?? 'm³/s'}</span>
                </p>
              </div>
              {floodData.peak && (
                <p className="text-right font-mono text-[10px] leading-snug text-muted-foreground">
                  Pic prévu : <span className="text-foreground/85">{fmt(floodData.peak.value, 1)} {flood?.unit ?? 'm³/s'}</span>
                  <br />
                  {dayShortLabel(`${floodData.peak.time}T12:00`)}
                </p>
              )}
            </div>
            <svg viewBox="0 0 320 64" className="mt-2 w-full" role="img" aria-label="Débit prévu sur sept jours">
              {(() => {
                const scale = floodData.scale
                const points = floodData.points
                const xStep = points.length > 1 ? 300 / (points.length - 1) : 0
                const px = (index: number) => 10 + index * xStep
                const py = (value: number) => 54 - ((value - scale.min) / (scale.max - scale.min || 1)) * 44
                const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(p.value).toFixed(1)}`).join('')
                return (
                  <>
                    {scale.ticks.map((tick) => (
                      <g key={tick}>
                        <line x1="10" x2="310" y1={py(tick)} y2={py(tick)} stroke="rgba(255,255,255,0.06)" />
                        <text x="0" y={py(tick) + 2.5} fontSize="7.5" className="fill-current font-mono text-muted-foreground/75">
                          {fmt(tick, tick < 10 ? 1 : 0)}
                        </text>
                      </g>
                    ))}
                    <path d={path} fill="none" stroke="#6fc3d9" strokeWidth="1.6" strokeLinejoin="round" />
                    {points.map((p, i) => (
                      <circle key={p.time} cx={px(i)} cy={py(p.value)} r={i === 0 ? 2.6 : 1.8} fill="#6fc3d9" stroke="#0a1116" strokeWidth="1" />
                    ))}
                  </>
                )
              })()}
            </svg>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {floodData.trend}. Indicateur GloFAS (~5 km) : il ne remplace pas une prévision officielle de crue ni la
              vigilance Vigicrues.
            </p>
          </>
        ) : floodData && floodData.points.length === 0 ? (
          <p className="text-[11px] leading-snug text-muted-foreground">
            Aucun cours d’eau modélisé à proximité immédiate de ce point (GloFAS). Donnée indisponible.
          </p>
        ) : null}
      </EnvCard>

      {/* Confort : ressenti et vent */}
      <EnvCard title="Ressenti et vent" source="Open-Meteo forecast (best match)">
        {!detail ? (
          detailTimes.length === 0 ? <SkeletonLines /> : <p className="text-[11px] text-muted-foreground">Prévisions indisponibles.</p>
        ) : comfort ? (
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                <Thermometer className="size-3" aria-hidden />
                Ressenti
              </p>
              <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                {fmt(comfort.feels, 1)}
                <span className="ml-1 text-[9px] text-muted-foreground">°C</span>
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                {comfort.feelsMin == null ? '—' : `${fmt(comfort.feelsMin, 0)} → ${fmt(comfort.feelsMax, 0)} °C / 12 h`}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                <Wind className="size-3" aria-hidden />
                Vent 10 m
              </p>
              <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                {fmt(comfort.speed, 0)}
                <span className="ml-1 text-[9px] text-muted-foreground">km/h</span>
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                direction {cardinal(comfort.direction)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                <Droplets className="size-3" aria-hidden />
                Rafales max
              </p>
              <p className="mt-0.5 font-mono text-[16px] leading-none tabular-nums text-foreground">
                {fmt(comfort.gustMax, 0)}
                <span className="ml-1 text-[9px] text-muted-foreground">km/h</span>
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">sur 12 h</p>
            </div>
          </div>
        ) : null}
      </EnvCard>

      {/* Vigilance météorologique */}
      <EnvCard
        title="Vigilance météorologique"
        source={VIGILANCE_INFO.source}
        badge={<LevelBadge level={null} fallback="Non disponible" />}
      >
        <div className="flex items-start gap-2 rounded-md border border-hairline/70 bg-chassis/50 px-2.5 py-2">
          <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-[11px] leading-relaxed text-muted-foreground">{VIGILANCE_INFO.message}</p>
        </div>
        <p className="mt-2 font-mono text-[9px] leading-snug text-muted-foreground/75">
          Source officielle attendue : Météo-France (vigilance par département). Aucune donnée tierce non officielle
          n’est utilisée comme substitut.
        </p>
      </EnvCard>

      <p className="flex items-start gap-1.5 pt-0.5 text-[10px] leading-snug text-muted-foreground/70">
        {airLoading || floodLoading ? (
          <Loader2 className="mt-0.5 size-3 shrink-0 animate-spin" aria-hidden />
        ) : (
          <Sun className="mt-0.5 size-3 shrink-0" aria-hidden />
        )}
        <span>
          Données environnementales : Open-Meteo Air Quality (CAMS Europe) et Open-Meteo Flood (GloFAS), licence CC BY
          4.0. Les seuils de polluants, pollens, UV et pluie sont indicatifs et n’ont pas valeur de message sanitaire ou
          de sécurité.
        </span>
      </p>
    </div>
  )
}
