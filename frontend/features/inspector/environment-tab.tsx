'use client'

import type { ReactNode } from 'react'
import { useAirForecast, useFloodForecast, useRetryFailed } from '@/frontend/api/hooks'
import { linePath, niceScale } from '@/frontend/domain/chart'
import { CHART_COLORS, CHART_INK, STATUS_COLORS } from '@/frontend/domain/chart-colors'
import {
  POLLUTANTS,
  airLevel,
  bandLevel,
  isInPollenCoverage,
  rainLevel,
  uvLevel,
  type Level,
} from '@/frontend/domain/environment'
import { clockLabel, dayOf, hourOf } from '@/frontend/domain/time'
import { FRANCE } from '@/frontend/domain/countries'
import { LevelMark, OfficialLink, Period, useHazardName } from '@/frontend/features/alerts/vigilance-lines'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { InfoTip } from '@/frontend/ui/info-tip'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import type { AirForecast, FloodForecast, HourlySeries, PointForecast } from '@/shared/forecast'
import { POLLENS } from '@/shared/pollen'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

function known(series: HourlySeries | undefined): number[] {
  return (series ?? []).filter((value): value is number => value !== null)
}

const maxOf = (values: number[]) => (values.length ? Math.max(...values) : null)
const minOf = (values: number[]) => (values.length ? Math.min(...values) : null)
const sumOf = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) : null)

export function EnvironmentTab({ point, forecast }: { point: SelectedPoint; forecast?: PointForecast }) {
  const { text, describeError } = useLanguage()
  const air = useAirForecast(point)
  const flood = useFloodForecast(point)
  const retry = useRetryFailed()
  return (
    <div className="space-y-5">
      <WarningSection />

      {air.data ? (
        <AirSections air={air.data} covered={isInPollenCoverage(point.lng, point.lat)} />
      ) : air.error ? (
        <Failure title={text.failures.air} message={describeError(air.error)} onRetry={retry} />
      ) : (
        <Loading>{text.loading.air}</Loading>
      )}

      {forecast && <WeatherSections forecast={forecast} />}

      {flood.data ? (
        <FloodSection flood={flood.data} />
      ) : flood.error ? (
        <Failure title={text.failures.rivers} message={describeError(flood.error)} onRetry={retry} />
      ) : (
        <Loading>{text.loading.rivers}</Loading>
      )}
    </div>
  )
}

/** Official warnings of the place, the yellow ones included. */
function WarningSection() {
  const { warnings } = useWorkspace()
  const { text, countryName } = useLanguage()
  const nameOf = useHazardName()
  const retry = useRetryFailed()
  const words = text.alerts
  if (!warnings.place) return null
  const { country, department, knowledge, ahead, vague } = warnings.place
  const place = department ?? (country && countryName(country)) ?? ''

  /** What can be said when there is nothing to list. */
  function silence(): ReactNode {
    if (knowledge === 'failed') return <Failure title={text.failures.warnings} message={words.unknown} onRetry={retry} />
    if (knowledge === 'loading') return <Loading>{text.loading.warnings}</Loading>
    const reasons = {
      known: words.nonePlace(place),
      unshared: words.unshared(place),
      overseas: words.overseas,
      sea: words.noneAtSea,
    }
    return <p className="text-xs text-ink-2">{reasons[knowledge]}</p>
  }

  return (
    <Section title={words.title}>
      {ahead.length === 0 ? (
        silence()
      ) : (
        <>
          <p className="text-xs text-ink-2">{department ? words.place(department) : place}</p>
          <ul className="mt-1.5 space-y-1.5">
            {ahead.map((warning, index) => (
              <li key={index} className="flex items-start gap-2">
                <LevelMark level={warning.level} className="mt-1" />
                <span>
                  <span className="font-medium">{words.line(words.levels[warning.level], nameOf(warning))}</span>
                  <span className="block text-xs text-ink-2 first-letter:uppercase">
                    <Period {...warning} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {vague && <p className="mt-1.5 text-xs text-ink-2">{words.vague}</p>}
      <p className="mt-1.5 text-xs">
        <OfficialLink country={country ?? FRANCE} />
      </p>
    </Section>
  )
}

interface SectionProps {
  title: string
  /** Explanation behind an (i), beside the title. */
  info?: string
  /** Step of the scale and the words of its steps. Without a step, there is no data. */
  scale?: { level: Level | null; labels: string[] }
  children: ReactNode
}

function Section({ title, info, scale, children }: SectionProps) {
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 font-semibold">
          {title}
          {info && <InfoTip title={title}>{info}</InfoTip>}
        </h3>
        {scale && <LevelLabel {...scale} />}
      </div>
      {children}
    </section>
  )
}

function LevelDot({ level }: { level: Level | null }) {
  const { theme } = useTheme()
  return (
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: STATUS_COLORS[theme][level?.status ?? 'unknown'] }}
    />
  )
}

function LevelLabel({ level, labels }: { level: Level | null; labels: string[] }) {
  const { text } = useLanguage()
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <LevelDot level={level} />
      {level ? labels[level.index] : text.environment.noData}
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
  const { text, formatNumber, formatQuantity } = useLanguage()
  const words = text.environment
  const { index } = usePlaceHours(times, timeZone)
  const aqi = hourly.european_aqi?.[index]
  const aqiLevel = airLevel(aqi)
  const uv = hourly.uv_index?.[index]
  const uvStep = uvLevel(uv)
  const pollens = POLLENS.map(({ key, thresholds }) => {
    const value = hourly[key]?.[index]
    return { key, value, level: bandLevel(value, thresholds) }
  })
  const strongest = pollens.reduce<Level | null>(
    (best, { level }) => (level && (!best || level.index > best.index) ? level : best),
    null,
  )

  return (
    <>
      <Section
        title={words.air}
        info={words.airInfo}
        scale={{ level: aqiLevel, labels: words.airLevels.map(({ label }) => label) }}
      >
        <p className="text-xs text-ink-2">
          {words.airIndex} <strong className="font-medium text-ink">{formatNumber(aqi)}</strong>.{' '}
          {aqiLevel && words.airLevels[aqiLevel.index].advice}
        </p>
        <table className="mt-2 w-full tabular-nums">
          <tbody>
            {POLLUTANTS.map(({ key, thresholds }) => {
              const value = hourly[key]?.[index]
              const { label, info } = words.pollutants[key]
              return (
                <tr key={key} className="border-t border-line-soft">
                  <th scope="row" className="py-1 text-left font-normal">
                    <span className="flex items-center gap-1">
                      {label}
                      <InfoTip title={label}>{info}</InfoTip>
                    </span>
                  </th>
                  <td className="py-1 text-right">
                    {formatQuantity(value, 'µg/m³', value != null && value < 10 ? 1 : 0)}
                  </td>
                  <td className="w-24 py-1 pl-4">
                    <LevelLabel level={bandLevel(value, thresholds)} labels={words.levels} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Section>

      <Section
        title={words.uv}
        info={text.conditions.uvInfo}
        scale={{ level: uvStep, labels: words.uvLevels.map(({ label }) => label) }}
      >
        <p className="text-xs text-ink-2">
          {words.uvNow} <strong className="font-medium text-ink">{formatNumber(uv, 1)}</strong>.{' '}
          {uvStep && words.uvLevels[uvStep.index].advice}
        </p>
        <UvDay air={air} index={index} />
      </Section>

      <Section
        title={words.pollen}
        info={words.pollenInfo}
        scale={{ level: covered ? strongest : null, labels: words.levels }}
      >
        {covered ? (
          <ul className="grid grid-cols-2 gap-x-6 tabular-nums">
            {pollens.map(({ key, value, level }) => (
              <li key={key} className="flex items-center justify-between border-t border-line-soft py-1">
                <span className="flex items-center gap-1.5">
                  <LevelDot level={level} />
                  {words.pollens[key]}
                </span>
                <span title={level ? words.levels[level.index] : undefined}>{formatNumber(value)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-2">{words.pollenOutside}</p>
        )}
      </Section>
    </>
  )
}

/** UV index of the selected day, one bar per hour. */
function UvDay({ air, index }: { air: AirForecast; index: number }) {
  const { times, hourly } = air
  const { text, formatNumber } = useLanguage()
  const hours = times.flatMap((time, i) =>
    dayOf(time) === dayOf(times[index] ?? '') ? [{ time, value: hourly.uv_index?.[i] ?? 0, selected: i === index }] : [],
  )
  const peak = hours.reduce((best, hour) => (hour.value > best.value ? hour : best), hours[0])
  const top = Math.max(3, peak?.value ?? 0)
  if (!peak) return null
  return (
    <>
      <svg viewBox="0 0 340 56" className="mt-2 block w-full text-[11px]" role="img" aria-label={text.environment.uvDay}>
        {hours.map(({ time, value, selected }, i) => {
          const height = (value / top) * 38
          return (
            <g key={time}>
              <title>{`${clockLabel(time)}, ${formatNumber(value, 1)}`}</title>
              <rect x={i * 14 + 2} y={0} width={14} height={40} fill="transparent" />
              <rect
                x={i * 14 + 3}
                y={40 - height}
                width={12}
                height={height}
                rx={2}
                fill={CHART_INK.selection}
                fillOpacity={selected ? 1 : 0.4}
              />
              {hourOf(time) % 6 === 0 && (
                <text x={i * 14 + 9} y={53} textAnchor={i === 0 ? 'start' : 'middle'} fill={CHART_INK.label}>
                  {text.values.hour(hourOf(time))}
                </text>
              )}
            </g>
          )
        })}
        <line x1={0} x2={340} y1={40} y2={40} stroke={CHART_INK.axis} />
      </svg>
      <p className="text-xs text-ink-2">{text.environment.uvPeak(formatNumber(peak.value, 1), clockLabel(peak.time))}</p>
    </>
  )
}

function WeatherSections({ forecast }: { forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const { text, cardinal, dayInSentence, formatNumber, formatQuantity } = useLanguage()
  const words = text.environment
  const { index } = usePlaceHours(times, timeZone)
  const next = (series: HourlySeries | undefined, hours: number) => known(series?.slice(index, index + hours))

  const rain24 = next(hourly.precipitation, 24)
  const total24 = sumOf(rain24)
  const strongest = maxOf(rain24)
  const days = [...new Set(times.map(dayOf))].map((day) => {
    const total = sumOf(known(hourly.precipitation?.filter((_, i) => dayOf(times[i]) === day)))
    return `${dayInSentence(day)} ${formatQuantity(total, 'mm', 1)}`
  })
  const felt = next(hourly.apparent_temperature, 12)

  return (
    <>
      <Section
        title={words.rain}
        info={words.rainInfo}
        scale={{ level: rain24.length ? rainLevel(strongest, total24) : null, labels: words.rainLevels }}
      >
        <dl className="grid grid-cols-3 gap-3">
          <Figure label={words.total24} value={formatQuantity(total24, 'mm', 1)} />
          <Figure label={words.total12} value={formatQuantity(sumOf(next(hourly.precipitation, 12)), 'mm', 1)} />
          <Figure label={words.strongestHour} value={formatQuantity(strongest, 'mm/h', 1)} />
        </dl>
        <p className="mt-1.5 text-xs text-ink-2">
          {words.rainNote(formatQuantity(maxOf(next(hourly.precipitation_probability, 12)), '%'), days.join(', '))}
        </p>
      </Section>

      <Section title={words.feltAndWind}>
        <dl className="grid grid-cols-3 gap-3">
          <Figure label={words.felt} value={formatQuantity(hourly.apparent_temperature?.[index], '°C', 1)} />
          <Figure
            label={words.wind(cardinal(hourly.wind_direction_10m?.[index]))}
            value={formatQuantity(hourly.wind_speed_10m?.[index], 'km/h')}
          />
          <Figure label={words.gusts12} value={formatQuantity(maxOf(next(hourly.wind_gusts_10m, 12)), 'km/h')} />
        </dl>
        <p className="mt-1.5 text-xs text-ink-2">
          {words.feltRange(formatNumber(minOf(felt)), formatQuantity(maxOf(felt), '°C'))}
        </p>
      </Section>
    </>
  )
}

function trendOf(first: number, last: number): 'up' | 'down' | 'flat' {
  if (last > first * 1.1) return 'up'
  return last < first * 0.9 ? 'down' : 'flat'
}

function FloodSection({ flood }: { flood: FloodForecast }) {
  const { times, discharge, unit } = flood
  const { text, dayInSentence, dayTinyLabel, formatNumber, formatQuantity } = useLanguage()
  const words = text.environment
  const values = known(discharge)
  if (values.length === 0) {
    return (
      <Section title={words.rivers} info={words.riversInfo}>
        <p className="text-xs text-ink-2">{words.noRiver}</p>
      </Section>
    )
  }
  const digits = values[0] < 10 ? 2 : 0
  const peak = Math.max(...values)
  const scale = niceScale(discharge, { min: 0, count: 2 })
  const x = (index: number) => 44 + (index / Math.max(1, times.length - 1)) * 268
  const y = (value: number) => 74 - ((value - scale.min) / (scale.max - scale.min)) * 64
  return (
    <Section title={words.rivers} info={words.riversInfo}>
      <dl className="grid grid-cols-3 gap-3">
        <Figure label={text.values.today} value={formatQuantity(values[0], unit, digits)} />
        <Figure
          label={words.peak(dayInSentence(times[discharge.indexOf(peak)]))}
          value={formatQuantity(peak, unit, digits)}
        />
        <Figure label={words.trend} value={words.trends[trendOf(values[0], values[values.length - 1])]} />
      </dl>
      <svg viewBox="0 0 340 92" className="mt-2 block w-full text-[11px]" role="img" aria-label={words.riversChart}>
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
                <circle cx={x(index)} cy={y(value)} r={4} fill={CHART_COLORS.blue} stroke={CHART_INK.ring} strokeWidth={2}>
                  <title>
                    {words.riverDay(
                      dayTinyLabel(time),
                      formatQuantity(value, unit, digits),
                      formatQuantity(flood.dischargeMax[index], unit, digits),
                    )}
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
      <p className="mt-1 text-2xs text-ink-3">{words.riversNote}</p>
    </Section>
  )
}
