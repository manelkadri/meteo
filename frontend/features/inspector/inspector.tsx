'use client'

import type { ReactNode } from 'react'
import { MapPinOff } from 'lucide-react'
import { useAirForecast, useLocality, useModelsForecast, useRetryFailed, useSeaForecast } from '@/frontend/api/hooks'
import { airLevel } from '@/frontend/domain/environment'
import { NO_VALUE, capitalize } from '@/frontend/domain/format'
import { clockLabel } from '@/frontend/domain/time'
import { useLanguage } from '@/frontend/language/language-context'
import { IconButton } from '@/frontend/ui/button'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { InfoTip } from '@/frontend/ui/info-tip'
import { Segmented } from '@/frontend/ui/segmented'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import { useWorkspace, type AnalysisTab } from '@/frontend/workspace/workspace-context'
import { AUTO_MODEL, type AirForecast, type PointForecast } from '@/shared/forecast'
import { POLLENS } from '@/shared/pollen'
import { EnvironmentTab } from './environment-tab'
import { HourlyChart } from './hourly-chart'
import { ModelsChart } from './models-chart'
import { NightTab } from './night-tab'
import { SeaTab } from './sea-tab'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { usePlaceName } from '@/frontend/workspace/use-place-name'
import { VerticalSection } from './vertical-section'

const TABS: AnalysisTab[] = ['hourly', 'night', 'vertical', 'models', 'sea', 'environment']

/** Right panel: everything known about the selected point. The toolbar folds it, like the layers on the left. */
export function Inspector({ point }: { point: SelectedPoint }) {
  const { analysisTab, setAnalysisTab, pointForecast, clearPoint, terrainAltitude } = useWorkspace()
  const { text, describeError, formatCoordinates, formatQuantity } = useLanguage()
  const words = text.analysis
  const locality = useLocality(point)
  const { data: forecast, error } = pointForecast
  const retry = useRetryFailed()
  const name = usePlaceName(point)
  const sea = useSeaForecast(point)
  const place = locality.data
  const area = [place?.department, place?.region].filter((name) => name && name !== point.name).join(', ')
  const unknownArea = locality.error ? words.noArea : locality.isLoading || sea.data ? null : words.outside
  // Inland, there is no sea to speak of: the tab goes away, and the first one takes its place.
  const hasSea = Boolean(sea.data) || (analysisTab === 'sea' && (sea.isLoading || sea.error !== undefined))
  const tab = analysisTab === 'sea' && !hasSea ? 'hourly' : analysisTab

  return (
    <aside
      aria-label={words.label}
      className="flex w-[372px] max-w-full shrink-0 flex-col border-l border-line bg-window max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-float"
    >
      <header className="border-b border-line px-4 pb-3 pt-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">
              {name}
            </h2>
            <p className="min-h-4 truncate text-xs text-ink-2">
              {area || unknownArea}
            </p>
          </div>
          <IconButton
            label={words.removePlace}
            icon={<MapPinOff />}
            onClick={clearPoint}
            className="-mr-1.5 -mt-0.5"
          />
        </div>
        <p className="mt-0.5 text-xs tabular-nums text-ink-3">
          {formatCoordinates(point.lng, point.lat)}
          {forecast && `, ${words.altitude(formatQuantity(terrainAltitude ?? forecast.elevation, 'm'))}`}
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {forecast ? (
          <Conditions point={point} forecast={forecast} />
        ) : error ? (
          <Failure title={text.failures.place} message={describeError(error)} onRetry={retry} />
        ) : (
          <Loading>{text.loading.place}</Loading>
        )}

        <Segmented
          label={words.tabsLabel}
          segments={TABS.filter((id) => id !== 'sea' || hasSea).map((id) => ({ id, label: words.tabs[id] }))}
          value={tab}
          onChange={setAnalysisTab}
          stretch
          className="my-4"
        />

        {forecast && tab === 'hourly' && <HourlyChart forecast={forecast} />}
        {forecast && tab === 'night' && <NightTab forecast={forecast} />}
        {forecast && tab === 'vertical' && <VerticalSection forecast={forecast} />}
        {tab === 'models' && <ModelsTab point={point} />}
        {tab === 'sea' && <SeaPanel point={point} />}
        {tab === 'environment' && <EnvironmentTab point={point} forecast={forecast} />}
      </div>
    </aside>
  )
}

function ModelsTab({ point }: { point: SelectedPoint }) {
  const { data, error } = useModelsForecast(point)
  const { text, describeError } = useLanguage()
  const retry = useRetryFailed()
  if (data) return <ModelsChart forecast={data} />
  if (error) return <Failure title={text.failures.models} message={describeError(error)} onRetry={retry} />
  return <Loading>{text.loading.models}</Loading>
}

function SeaPanel({ point }: { point: SelectedPoint }) {
  const { data, error } = useSeaForecast(point)
  const { text, describeError } = useLanguage()
  const retry = useRetryFailed()
  if (data) return <SeaTab forecast={data} />
  if (error) return <Failure title={text.failures.sea} message={describeError(error)} onRetry={retry} />
  return <Loading>{text.loading.sea}</Loading>
}

function Row({ label, info, children }: { label: string; info?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-line-soft py-1">
      <dt className="flex items-center gap-0.5 whitespace-nowrap text-ink-2">
        {label}
        {info && <InfoTip title={label}>{info}</InfoTip>}
      </dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  )
}

/** Weather of the selected hour. */
function Conditions({ point, forecast }: { point: SelectedPoint; forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const { model } = useWorkspace()
  const { text, cardinal, dayShortLabel, formatLayerValue, formatNumber, formatQuantity, timeZonePlace } = useLanguage()
  const words = text.conditions
  const { index } = usePlaceHours(times, timeZone)
  const time = times[index]
  const { data: air } = useAirForecast(point)
  const airHours = usePlaceHours(air?.times ?? [], air?.timeZone ?? timeZone)
  const aqi = air?.hourly.european_aqi?.[airHours.index]
  const level = airLevel(aqi)
  const snowDepth = hourly.snow_depth?.[index]
  const visibility = hourly.visibility?.[index]

  return (
    <section aria-label={words.label}>
      <div className="flex items-end justify-between">
        <p className="text-[34px] font-semibold leading-9 tabular-nums tracking-tight">
          {formatQuantity(hourly.temperature_2m?.[index], '°C', 1)}
        </p>
        <p className="text-right text-xs text-ink-2">
          {dayShortLabel(time)}, {clockLabel(time)}
          <br />
          {capitalize(text.timeOf(timeZonePlace(timeZone)))}
        </p>
      </div>
      <p className="mb-2 flex items-center justify-between text-ink-2">
        <span className="flex items-center gap-1">
          {words.felt} {formatQuantity(hourly.apparent_temperature?.[index], '°C', 1)}
          <InfoTip title={words.felt}>{words.feltInfo}</InfoTip>
        </span>
        {model !== AUTO_MODEL && <span className="text-xs">{words.model(text.models[model].name)}</span>}
      </p>

      <dl className="grid grid-cols-[9fr_10fr] gap-x-5">
        <Row label={words.wind}>
          {formatQuantity(hourly.wind_speed_10m?.[index], 'km/h')} {cardinal(hourly.wind_direction_10m?.[index])}
        </Row>
        <Row label={words.gusts}>{formatQuantity(hourly.wind_gusts_10m?.[index], 'km/h')}</Row>
        <Row label={words.rain}>{formatQuantity(hourly.precipitation?.[index], 'mm', 1)}</Row>
        <Row label={words.probability} info={words.probabilityInfo}>
          {formatQuantity(hourly.precipitation_probability?.[index], '%')}
        </Row>
        <Row label={words.snow}>{formatQuantity(hourly.snowfall?.[index], 'cm', 1)}</Row>
        <Row label={words.snowDepth}>{formatQuantity(snowDepth == null ? null : snowDepth * 100, 'cm')}</Row>
        <Row label={words.clouds}>{formatQuantity(hourly.cloud_cover?.[index], '%')}</Row>
        <Row label={words.pressure} info={words.pressureInfo}>
          {formatQuantity(hourly.pressure_msl?.[index], 'hPa')}
        </Row>
        <Row label={words.humidity}>{formatQuantity(hourly.relative_humidity_2m?.[index], '%')}</Row>
        <Row label={words.dewPoint} info={words.dewPointInfo}>
          {formatQuantity(hourly.dew_point_2m?.[index], '°C', 1)}
        </Row>
        <Row label={words.air} info={words.airInfo}>
          {formatNumber(aqi)}{' '}
          {level && <span className="text-ink-2">{text.environment.airLevels[level.index].label.toLowerCase()}</span>}
        </Row>
        <Row label={words.uv} info={words.uvInfo}>
          {formatNumber(air?.hourly.uv_index?.[airHours.index], 1)}
        </Row>
        <Row label={words.visibility}>{visibility == null ? NO_VALUE : formatLayerValue('visibility', visibility)}</Row>
        <Row label={words.freezing} info={words.freezingInfo}>
          {formatQuantity(hourly.freezing_level_height?.[index], 'm')}
        </Row>
        <Row label={words.storm} info={words.stormInfo}>
          {formatQuantity(hourly.cape?.[index], 'J/kg')}
        </Row>
        <Row label={words.pollen} info={words.pollenInfo}>
          <PollenSummary air={air} index={airHours.index} />
        </Row>
      </dl>
    </section>
  )
}

/** Names the strongest pollen; the detail is in the environment tab. */
function PollenSummary({ air, index }: { air?: AirForecast; index: number }) {
  const { text, formatNumber } = useLanguage()
  const known = POLLENS.flatMap(({ key }) => {
    const value = air?.hourly[key]?.[index]
    return value == null ? [] : [{ name: text.environment.pollens[key].toLowerCase(), value }]
  })
  if (known.length === 0) return NO_VALUE
  const { name, value } = known.reduce((best, pollen) => (pollen.value > best.value ? pollen : best))
  return value < 1 ? text.conditions.noPollen : `${name} ${formatNumber(value)}`
}
