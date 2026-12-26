'use client'

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CloudRain, Info } from 'lucide-react'
import { bandPath, closestTimeIndex, dayBreakIndices, linePath, niceScale } from '@/lib/weather/chart'
import {
  MIN_MODELS_FOR_MEAN,
  MODEL_VARIABLES,
  MODEL_VARIABLE_BY_ID,
  statsForModels,
  type ModelVariable,
  type PointModels,
} from '@/lib/weather/point'
import { cardinal, clockLabel, dayShortLabel, fmt, parseLocalIso, relativeDayLabel, timeLabelInZone } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

const W = 360
const H = 204
const ML = 36
const MT = 14
const MB = 36
const MR = 12

const MEAN_COLOR = '#f4f7f9'

interface ModelsChartProps {
  models: PointModels
  selectedTime: string | null
  onSelectTime: (time: string) => void
  timeZone: string
}

function valueDigits(variable: ModelVariable): number {
  if (variable === 'temperature_2m' || variable === 'precipitation') return 1
  return 0
}

function formattedValue(variable: ModelVariable, value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const digits = valueDigits(variable)
  if (variable === 'wind_direction_10m') return `${fmt(value, 0)}° ${cardinal(value)}`
  if (variable === 'precipitation') return `${fmt(value, 1)} mm/h`
  if (variable === 'cloud_cover') return `${fmt(value, 0)} %`
  if (variable === 'wind_speed_10m') return `${fmt(value, 0)} km/h`
  return `${fmt(value, digits)} °C`
}

function spreadVerdict(variable: ModelVariable, spread: number | null): { text: string; className: string } {
  if (variable === 'wind_direction_10m') {
    return {
      text: 'Direction moyennée en vecteurs unitaires (moyenne circulaire) : l’écart n’est pas calculé.',
      className: 'text-muted-foreground',
    }
  }
  if (spread == null) {
    return { text: 'Écart non calculable : moins de deux modèles disponibles.', className: 'text-muted-foreground' }
  }
  const thresholds: Record<Exclude<ModelVariable, 'wind_direction_10m'>, [number, number]> = {
    temperature_2m: [1, 2.5],
    wind_speed_10m: [3, 8],
    precipitation: [0.5, 2],
    cloud_cover: [10, 25],
  }
  const [agreement, moderate] = thresholds[variable]
  if (spread <= agreement) return { text: 'Les modèles sont d’accord : la prévision est fiable.', className: 'text-chart-4' }
  if (spread <= moderate) {
    return { text: 'Accord partiel entre modèles : incertitude modérée.', className: 'text-signal' }
  }
  return { text: 'Les modèles divergent nettement : la prévision est incertaine.', className: 'text-chart-5' }
}

export function ModelsChart({ models, selectedTime, onSelectTime, timeZone }: ModelsChartProps) {
  const [variable, setVariable] = useState<ModelVariable>('temperature_2m')
  const svgRef = useRef<SVGSVGElement>(null)
  const meta = MODEL_VARIABLE_BY_ID[variable]
  const times = models.times
  const n = times.length
  const selectedIndex = closestTimeIndex(times, selectedTime)
  const PW = W - ML - MR
  const PH = H - MT - MB
  const bottom = MT + PH
  const x = (index: number) => ML + (n > 1 ? (index / (n - 1)) * PW : 0)

  const stats = useMemo(
    () => Array.from({ length: n }, (_, index) => statsForModels(models.models, variable, index)),
    [models, variable, n],
  )

  const { scale, meanSeries, minSeries, maxSeries } = useMemo(() => {
    const allValues: number[] = []
    for (const model of models.models) {
      for (const value of model.variables[variable] ?? []) {
        if (value != null && Number.isFinite(value)) allValues.push(value)
      }
    }
    let computedScale: { min: number; max: number; ticks: number[] }
    if (variable === 'wind_direction_10m') {
      computedScale = { min: 0, max: 360, ticks: [0, 90, 180, 270, 360] }
    } else if (variable === 'cloud_cover') {
      computedScale = { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }
    } else {
      computedScale = niceScale(allValues, variable === 'precipitation' ? { min: 0, count: 4 } : { count: 4 })
    }
    return {
      scale: computedScale,
      meanSeries: stats.map((s) => s.mean),
      minSeries: stats.map((s) => s.min),
      maxSeries: stats.map((s) => s.max),
    }
  }, [models, variable, stats])

  const y = (value: number) => MT + (1 - (value - scale.min) / (scale.max - scale.min || 1)) * PH
  const breaks = useMemo(() => dayBreakIndices(times), [times])
  const hourTicks = useMemo(
    () =>
      times
        .map((iso, index) => ({ index, hour: parseLocalIso(iso).hour }))
        .filter(({ hour }) => hour % 6 === 0 && hour !== 0),
    [times],
  )

  const selected = stats[selectedIndex] ?? {
    count: 0,
    mean: null,
    min: null,
    max: null,
    spread: null,
    std: null,
    perModel: [],
  }
  const selectedLabel = times[selectedIndex]
    ? `${relativeDayLabel(times[selectedIndex], timeZone)} · ${clockLabel(times[selectedIndex])}`
    : ''
  const totalModels = models.models.length
  const okModels = models.models.filter((model) => model.status === 'ok')
  const unavailableModels = models.models.filter((model) => model.status === 'unavailable')
  const erroredModels = models.models.filter((model) => model.status === 'error')
  const verdict = spreadVerdict(variable, selected.spread)
  const digits = valueDigits(variable)

  const seriesByModel = models.models.map((model) => ({
    model,
    series: model.variables[variable] ?? null,
    usable:
      model.status === 'ok' &&
      (model.variables[variable] ?? []).some((value) => value != null && Number.isFinite(value)),
  }))

  const rainReadout = useMemo(() => {
    const withPrecip = models.models.filter(
      (model) =>
        model.status === 'ok' &&
        (model.variables.precipitation ?? []).some((value) => value != null && Number.isFinite(value)),
    )
    if (withPrecip.length === 0) return { available: false, text: 'Pluie : données indisponibles pour ce lieu.' }
    const values = withPrecip
      .map((model) => model.variables.precipitation?.[selectedIndex] ?? null)
      .filter((value): value is number => value != null && Number.isFinite(value))
    const rainCount = values.filter((value) => value >= 0.1).length
    const max = values.length ? Math.max(...values) : 0
    if (rainCount === 0) {
      return {
        available: true,
        text: `Pluie : aucun des ${withPrecip.length} modèles disponibles n’en prévoit à cette heure (max ${fmt(max, 1)} mm/h).`,
      }
    }
    return {
      available: true,
      text: `Pluie : ${rainCount} modèle${rainCount > 1 ? 's' : ''} sur ${withPrecip.length} disponible${withPrecip.length > 1 ? 's' : ''} en prévoit · maximum ${fmt(max, 1)} mm/h.`,
    }
  }, [models, selectedIndex])

  const updatedAt = timeLabelInZone(new Date(models.fetchedAt), timeZone)

  function selectFromPointer(event: ReactPointerEvent<SVGRectElement>) {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || n < 2) return
    const localX = ((event.clientX - rect.left) / rect.width) * W
    const ratio = Math.max(0, Math.min(1, (localX - ML) / PW))
    onSelectTime(times[Math.round(ratio * (n - 1))])
  }

  if (n === 0) {
    return (
      <div className="rounded-md border border-hairline/70 bg-chassis/50 px-3 py-4 text-[11.5px] leading-relaxed text-muted-foreground">
        Aucune échéance n’a pu être récupérée pour les modèles. Vérifiez la connexion puis réessayez.
      </div>
    )
  }

  return (
    <div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        {meta.label} de chaque modèle, moyenne calculée sur les seuls modèles disponibles et écart entre eux.
      </p>

      <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Variable comparée entre modèles">
        {MODEL_VARIABLES.map((option) => {
          const active = option.id === variable
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => setVariable(option.id)}
              className={cn(
                'h-7 rounded-md border px-2.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                active
                  ? 'border-signal/60 bg-signal/15 text-signal'
                  : 'border-hairline text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground',
              )}
            >
              {option.shortLabel}
            </button>
          )
        })}
      </div>

      {okModels.length === 0 ? (
        <div className="mt-3 rounded-md border border-hairline/70 bg-chassis/50 px-3 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Aucun des quatre modèles ne fournit de données pour ce lieu.</p>
          <ul className="mt-1.5 space-y-1">
            {models.models.map((model) => (
              <li key={model.id}>
                <span className="font-mono text-[10.5px] text-foreground/85">{model.name}</span> :{' '}
                {model.statusMessage ?? 'indisponible'}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="mt-2 w-full select-none overflow-visible"
            role="img"
            aria-label={`Comparaison des modèles : ${meta.label} sur ${n} heures. Cliquez pour caler l’heure.`}
          >
            {scale.ticks.map((tick) => (
              <g key={tick}>
                <line x1={ML} x2={ML + PW} y1={y(tick)} y2={y(tick)} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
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
              {meta.unit}
            </text>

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
              {dayShortLabel(times[0])}
            </text>
            {hourTicks.map(({ index, hour }) => (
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
            ))}
            <line x1={ML} x2={ML + PW} y1={bottom} y2={bottom} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />

            {/* Envelope: spread between the warmest and the coolest available model */}
            <path d={bandPath(maxSeries, minSeries, x, y)} fill="rgba(233,238,241,0.12)" stroke="none" />

            {seriesByModel.map(({ model, series, usable }) =>
              usable && series ? (
                <path
                  key={model.id}
                  d={linePath(series, x, y)}
                  fill="none"
                  stroke={model.color}
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                  strokeOpacity="0.95"
                />
              ) : null,
            )}

            <path
              d={linePath(meanSeries, x, y)}
              fill="none"
              stroke={MEAN_COLOR}
              strokeWidth="2.3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            <line x1={x(selectedIndex)} x2={x(selectedIndex)} y1={MT} y2={bottom} stroke="#f2a93b" strokeWidth="1.2" />
            {selected.mean != null && (
              <circle
                cx={x(selectedIndex)}
                cy={y(selected.mean)}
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

          {/* Model readouts at selected hour */}
          <ul className="mt-2 space-y-1.5">
            {models.models.map((model) => {
              const value = selected.perModel.find((item) => item.id === model.id)?.value ?? null
              const usable = seriesByModel.find((item) => item.model.id === model.id)?.usable ?? false
              return (
                <li key={model.id} className="flex items-center gap-2">
                  <span
                    className="w-3.5 shrink-0 border-t-2"
                    style={{ borderColor: usable ? model.color : '#41525d' }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-[11.5px]', usable ? 'text-foreground/90' : 'text-muted-foreground')}>
                      {model.name}
                    </span>
                    <span className="block truncate font-mono text-[9px] text-muted-foreground/75">{model.origin}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-mono text-[11px] tabular-nums',
                      value != null ? 'text-foreground' : 'text-muted-foreground',
                    )}
                    title={model.status !== 'ok' ? model.statusMessage : undefined}
                  >
                    {model.status !== 'ok'
                      ? model.status === 'error'
                        ? 'Erreur API'
                        : 'Indisponible'
                      : value != null
                        ? formattedValue(variable, value)
                        : 'Valeur manquante'}
                  </span>
                </li>
              )
            })}
            <li className="flex items-center gap-2 border-t border-hairline/70 pt-1.5">
              <span className="w-3.5 shrink-0 border-t-[3px]" style={{ borderColor: MEAN_COLOR }} aria-hidden />
              <span className="min-w-0 flex-1 text-[11.5px] font-medium text-foreground">
                Moyenne des modèles disponibles
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground">
                {formattedValue(variable, selected.mean)}
              </span>
            </li>
          </ul>

          {selected.count < MIN_MODELS_FOR_MEAN && (
            <p className="mt-2 rounded-md border border-signal/35 bg-signal/10 px-2.5 py-2 text-[11px] leading-snug text-signal">
              Moyenne, écart et écart-type non affichés : il faut au moins {MIN_MODELS_FOR_MEAN} modèles disponibles à
              cette échéance (n = {selected.count}).
            </p>
          )}

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-md border border-hairline bg-raised/40 p-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                {variable === 'wind_direction_10m' ? 'Moyenne circulaire' : 'Moyenne'}
              </p>
              <p className="mt-1 font-mono text-[17px] leading-none tabular-nums text-foreground">
                {selected.mean == null ? '—' : `${fmt(selected.mean, digits)}${variable === 'wind_direction_10m' ? '°' : ''}`}
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                n = {selected.count}/{totalModels}
              </p>
            </div>
            <div className="rounded-md border border-hairline bg-raised/40 p-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Écart max−min</p>
              <p className={cn('mt-1 font-mono text-[17px] leading-none tabular-nums', verdict.className)}>
                {selected.spread == null ? '—' : `${fmt(selected.spread, digits)}`}
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">{meta.unit}</p>
            </div>
            <div className="rounded-md border border-hairline bg-raised/40 p-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Écart-type σ</p>
              <p className="mt-1 font-mono text-[17px] leading-none tabular-nums text-foreground">
                {selected.std == null ? '—' : fmt(selected.std, digits)}
              </p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                {variable === 'wind_direction_10m' ? 'non défini (circulaire)' : meta.unit}
              </p>
            </div>
          </div>

          <p className={cn('mt-2 text-[11.5px] leading-snug', verdict.className)}>
            {selectedLabel} — {verdict.text}
          </p>

          <p className="mt-2 flex items-start gap-2 rounded-md border border-hairline/70 bg-chassis/60 px-2.5 py-2 text-[11px] leading-snug text-foreground/85">
            <CloudRain className="mt-0.5 size-3.5 shrink-0 text-chart-2" aria-hidden />
            <span>{rainReadout.text}</span>
          </p>

          {(unavailableModels.length > 0 || erroredModels.length > 0) && (
            <div className="mt-2 space-y-1.5 rounded-md border border-hairline/70 bg-chassis/50 px-2.5 py-2 text-[10.5px] leading-snug text-muted-foreground">
              {unavailableModels.length > 0 && (
                <p className="flex items-start gap-2">
                  <Info className="mt-0.5 size-3 shrink-0 text-signal/80" aria-hidden />
                  <span>
                    <span className="text-foreground/85">Hors couverture :</span>{' '}
                    {unavailableModels.map((model) => model.name).join(', ')} — {unavailableModels[0].statusMessage}
                  </span>
                </p>
              )}
              {erroredModels.length > 0 && (
                <ul className="space-y-1">
                  {erroredModels.map((model) => (
                    <li key={model.id} className="flex items-start gap-2">
                      <Info className="mt-0.5 size-3 shrink-0 text-chart-5" aria-hidden />
                      <span>
                        <span className="text-foreground/85">{model.name} :</span> {model.statusMessage}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-muted-foreground/80">
            Dernière actualisation : {updatedAt} · échéance {n} h au pas horaire · moyenne, min, max, écart et σ calculés
            sur les seules valeurs disponibles. La bande claire représente l’écart entre le modèle le plus haut et le
            plus bas ; une direction est moyennée en vecteurs unitaires (moyenne circulaire).
          </p>
        </>
      )}
    </div>
  )
}
