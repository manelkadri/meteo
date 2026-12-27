'use client'

import type { ReactNode } from 'react'
import { useAirForecast, useFloodForecast, useRetryFailed } from '@/frontend/api/hooks'
import { linePath, niceScale } from '@/frontend/domain/chart'
import { CHART_COLORS, CHART_INK, STATUS_COLORS } from '@/frontend/domain/chart-colors'
import {
  POLLENS,
  POLLUTANTS,
  bandLevel,
  eaqiLevel,
  isInPollenCoverage,
  precipRisk,
  uvLevel,
  type LevelInfo,
} from '@/frontend/domain/environment'
import { cardinal, formatNumber, formatQuantity } from '@/frontend/domain/format'
import { clockLabel, dayOf, dayTinyLabel, hourOf } from '@/frontend/domain/time'
import { Failure, Loading } from '@/frontend/ui/feedback'
import type { SelectedPoint } from '@/frontend/workspace/workspace-context'
import type { AirForecast, FloodForecast, HourlySeries, PointForecast } from '@/shared/forecast'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'

function known(series: HourlySeries | undefined): number[] {
  return (series ?? []).filter((value): value is number => value !== null)
}

const maxOf = (values: number[]) => (values.length ? Math.max(...values) : null)
const minOf = (values: number[]) => (values.length ? Math.min(...values) : null)
const sumOf = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) : null)

export function EnvironmentTab({ point, forecast }: { point: SelectedPoint; forecast?: PointForecast }) {
  const air = useAirForecast(point)
  const flood = useFloodForecast(point)
  const retry = useRetryFailed()
  return (
    <div className="space-y-5">
      {air.data ? (
        <AirSections air={air.data} covered={isInPollenCoverage(point.lng, point.lat)} />
      ) : air.error ? (
        <Failure title="Qualité de l’air indisponible" message={air.error.message} onRetry={retry} />
      ) : (
        <Loading>Chargement de la qualité de l’air</Loading>
      )}

      {forecast && <WeatherSections forecast={forecast} />}

      {flood.data ? (
        <FloodSection flood={flood.data} />
      ) : flood.error ? (
        <Failure title="Débit des rivières indisponible" message={flood.error.message} onRetry={retry} />
      ) : (
        <Loading>Chargement du débit des rivières</Loading>
      )}

      <Section title="Vigilance météo">
        <p className="text-xs text-ink-2">
          Non disponible : la vigilance de Météo-France demande une clé d’accès qui n’est pas configurée.{' '}
          <a
            href="https://vigilance.meteofrance.fr"
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:underline"
          >
            Voir la carte officielle
          </a>
        </p>
      </Section>
    </div>
  )
}

function Section({ title, level, children }: { title: string; level?: LevelInfo | null; children: ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        {level !== undefined && <Level level={level} />}
      </div>
      {children}
    </section>
  )
}

function Level({ level }: { level: LevelInfo | null }) {
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <span
        aria-hidden
        className="size-2.5 rounded-full"
        style={{ backgroundColor: level?.color ?? STATUS_COLORS.unknown }}
      />
      {level?.label ?? 'Pas de donnée'}
    </span>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="text-base font-medium tabular-nums">{value}</dd>
    </div>
  )
}

function AirSections({ air, covered }: { air: AirForecast; covered: boolean }) {
  const { times, hourly, timeZone } = air
  const { index } = usePlaceHours(times, timeZone)
  const index24 = hourly.european_aqi?.[index]
  const aqi = eaqiLevel(index24)
  const uv = hourly.uv_index?.[index]
  const uvInfo = uvLevel(uv)
  const pollens = POLLENS.map((pollen) => {
    const value = hourly[pollen.key]?.[index]
    return { ...pollen, value, level: bandLevel(value, pollen.thresholds) }
  })
  const strongest = pollens.reduce<ReturnType<typeof bandLevel>>(
    (best, { level }) => (level && (!best || level.index > best.index) ? level : best),
    null,
  )

  return (
    <>
      <Section title="Qualité de l’air" level={aqi}>
        <p className="text-xs text-ink-2">
          Indice européen : <strong className="font-medium text-ink">{formatNumber(index24)}</strong>.{' '}
          {aqi?.advice}
        </p>
        <table className="mt-2 w-full tabular-nums">
          <tbody>
            {POLLUTANTS.map(({ key, label, unit, thresholds }) => {
              const value = hourly[key]?.[index]
              const level = bandLevel(value, thresholds)
              return (
                <tr key={key} className="border-t border-line-soft">
                  <th scope="row" className="py-1 text-left font-normal">
                    {label}
                  </th>
                  <td className="py-1 text-right">{formatQuantity(value, unit, value != null && value < 10 ? 1 : 0)}</td>
                  <td className="w-24 py-1 pl-4">
                    <Level level={level} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Section>

      <Section title="Indice UV" level={uvInfo}>
        <p className="text-xs text-ink-2">
          Maintenant : <strong className="font-medium text-ink">{formatNumber(uv, 1)}</strong>. {uvInfo?.advice}
        </p>
        <UvDay air={air} index={index} />
      </Section>

      <Section title="Pollens" level={covered ? strongest : null}>
        {covered ? (
          <>
            <ul className="grid grid-cols-2 gap-x-6 tabular-nums">
              {pollens.map(({ key, label, value, level }) => (
                <li key={key} className="flex items-center justify-between border-t border-line-soft py-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: level?.color ?? STATUS_COLORS.unknown }}
                    />
                    {label}
                  </span>
                  <span title={level?.label}>{formatNumber(value)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-2xs text-ink-3">En grains par m³ d’air.</p>
          </>
        ) : (
          <p className="text-xs text-ink-2">Les prévisions de pollens ne couvrent que l’Europe.</p>
        )}
      </Section>
    </>
  )
}

/** UV index of the selected day, one bar per hour. */
function UvDay({ air, index }: { air: AirForecast; index: number }) {
  const { times, hourly } = air
  const hours = times.flatMap((time, i) =>
    dayOf(time) === dayOf(times[index] ?? '') ? [{ time, value: hourly.uv_index?.[i] ?? 0, selected: i === index }] : [],
  )
  const peak = hours.reduce((best, hour) => (hour.value > best.value ? hour : best), hours[0])
  const top = Math.max(3, peak?.value ?? 0)
  if (!peak) return null
  return (
    <>
      <svg viewBox="0 0 340 56" className="mt-2 block w-full text-[11px]" role="img" aria-label="Indice UV de la journée">
        {hours.map(({ time, value, selected }, i) => {
          const height = (value / top) * 38
          return (
            <g key={time}>
              <title>{`${clockLabel(time)} : ${formatNumber(value, 1)}`}</title>
              <rect x={i * 14 + 2} y={0} width={14} height={40} fill="transparent" />
              <rect
                x={i * 14 + 3}
                y={40 - height}
                width={12}
                height={height}
                rx={2}
                fill={selected ? CHART_INK.selection : '#9ec5f0'}
              />
              {hourOf(time) % 6 === 0 && (
                <text x={i * 14 + 9} y={53} textAnchor={i === 0 ? 'start' : 'middle'} fill={CHART_INK.label}>
                  {hourOf(time)} h
                </text>
              )}
            </g>
          )
        })}
        <line x1={0} x2={340} y1={40} y2={40} stroke={CHART_INK.axis} />
      </svg>
      <p className="text-xs text-ink-2">
        Maximum du jour : {formatNumber(peak.value, 1)} à {clockLabel(peak.time)}.
      </p>
    </>
  )
}

function WeatherSections({ forecast }: { forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const { index } = usePlaceHours(times, timeZone)
  const next = (series: HourlySeries | undefined, hours: number) => known(series?.slice(index, index + hours))

  const rain24 = next(hourly.precipitation, 24)
  const total24 = sumOf(rain24)
  const strongest = maxOf(rain24)
  const risk = precipRisk(strongest, total24)
  const days = [...new Set(times.map(dayOf))].map((day) => ({
    day,
    total: sumOf(known(hourly.precipitation?.filter((_, i) => dayOf(times[i]) === day))),
  }))
  const felt = next(hourly.apparent_temperature, 12)

  return (
    <>
      <Section title="Pluie des 24 prochaines heures" level={rain24.length ? risk : null}>
        <dl className="grid grid-cols-3 gap-3">
          <Figure label="Cumul 24 h" value={formatQuantity(total24, 'mm', 1)} />
          <Figure label="Cumul 12 h" value={formatQuantity(sumOf(next(hourly.precipitation, 12)), 'mm', 1)} />
          <Figure label="Heure la plus forte" value={formatQuantity(strongest, 'mm/h', 1)} />
        </dl>
        <p className="mt-1.5 text-xs text-ink-2">
          Probabilité maximale sur 12 h : {formatQuantity(maxOf(next(hourly.precipitation_probability, 12)), '%')}. Par
          jour :{' '}
          {days
            .map(({ day, total }) => `${dayTinyLabel(day).toLowerCase()} ${formatQuantity(total, 'mm', 1)}`)
            .join(', ')}
          .
        </p>
      </Section>

      <Section title="Ressenti et vent">
        <dl className="grid grid-cols-3 gap-3">
          <Figure label="Ressenti" value={formatQuantity(hourly.apparent_temperature?.[index], '°C', 1)} />
          <Figure
            label={`Vent ${cardinal(hourly.wind_direction_10m?.[index])}`}
            value={formatQuantity(hourly.wind_speed_10m?.[index], 'km/h')}
          />
          <Figure label="Rafales sur 12 h" value={formatQuantity(maxOf(next(hourly.wind_gusts_10m, 12)), 'km/h')} />
        </dl>
        <p className="mt-1.5 text-xs text-ink-2">
          Ressenti sur 12 h : de {formatNumber(minOf(felt))} à {formatQuantity(maxOf(felt), '°C')}.
        </p>
      </Section>
    </>
  )
}

function trendOf(first: number, last: number): string {
  if (last > first * 1.1) return 'en hausse'
  if (last < first * 0.9) return 'en baisse'
  return 'stable'
}

function FloodSection({ flood }: { flood: FloodForecast }) {
  const { times, discharge, unit } = flood
  const values = known(discharge)
  if (values.length === 0) {
    return (
      <Section title="Débit des rivières">
        <p className="text-xs text-ink-2">Aucun cours d’eau modélisé près de ce point.</p>
      </Section>
    )
  }
  const digits = values[0] < 10 ? 2 : 0
  const peak = Math.max(...values)
  const scale = niceScale(discharge, { min: 0, count: 2 })
  const x = (index: number) => 44 + (index / Math.max(1, times.length - 1)) * 268
  const y = (value: number) => 74 - ((value - scale.min) / (scale.max - scale.min)) * 64
  return (
    <Section title="Débit des rivières">
      <dl className="grid grid-cols-3 gap-3">
        <Figure label="Aujourd’hui" value={formatQuantity(values[0], unit, digits)} />
        <Figure label={`Pic, ${dayTinyLabel(times[discharge.indexOf(peak)]).toLowerCase()}`} value={formatQuantity(peak, unit, digits)} />
        <Figure label="Sur 7 jours" value={trendOf(values[0], values[values.length - 1])} />
      </dl>
      <svg viewBox="0 0 340 92" className="mt-2 block w-full text-[11px]" role="img" aria-label="Débit prévu sur sept jours">
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line x1={36} x2={334} y1={y(tick)} y2={y(tick)} stroke={CHART_INK.grid} />
            <text x={30} y={y(tick) + 4} textAnchor="end" fill={CHART_INK.label}>
              {formatNumber(tick, Number.isInteger(tick) ? 0 : 1)}
            </text>
          </g>
        ))}
        <path d={linePath(discharge, x, y)} fill="none" stroke={CHART_COLORS.blue} strokeWidth={2} strokeLinejoin="round" />
        {times.map((time, index) => {
          const value = discharge[index]
          return (
            <g key={time}>
              {value !== null && (
                <circle cx={x(index)} cy={y(value)} r={4} fill={CHART_COLORS.blue} stroke="#fff" strokeWidth={2}>
                  <title>
                    {`${dayTinyLabel(time)} : ${formatQuantity(value, unit, digits)} (scénario haut ${formatQuantity(flood.dischargeMax[index], unit, digits)})`}
                  </title>
                </circle>
              )}
              <text x={x(index)} y={89} textAnchor="middle" fill={CHART_INK.label}>
                {dayTinyLabel(time)}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-1 text-2xs text-ink-3">
        Modèle GloFAS, maille de 5 km. Pour une alerte de crue, consultez Vigicrues.
      </p>
    </Section>
  )
}
