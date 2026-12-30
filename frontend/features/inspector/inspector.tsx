'use client'

import type { ReactNode } from 'react'
import { MapPinOff } from 'lucide-react'
import { useAirForecast, useLocality, useModelsForecast, useRetryFailed } from '@/frontend/api/hooks'
import { eaqiLevel } from '@/frontend/domain/environment'
import { cardinal, formatCoordinates, formatNumber, formatQuantity, NO_VALUE } from '@/frontend/domain/format'
import { LAYERS } from '@/frontend/domain/layers'
import { modelText } from '@/frontend/domain/models'
import { clockLabel, dayShortLabel, timeZoneCity } from '@/frontend/domain/time'
import { IconButton } from '@/frontend/ui/button'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { Segmented, type Segment } from '@/frontend/ui/segmented'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import { useWorkspace, type AnalysisTab } from '@/frontend/workspace/workspace-context'
import { AUTO_MODEL, type PointForecast } from '@/shared/forecast'
import { EnvironmentTab } from './environment-tab'
import { HourlyChart } from './hourly-chart'
import { ModelsChart } from './models-chart'
import { NightTab } from './night-tab'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { VerticalSection } from './vertical-section'

const TABS: Segment<AnalysisTab>[] = [
  { id: 'hourly', label: 'Heures' },
  { id: 'night', label: 'Nuit' },
  { id: 'vertical', label: 'Altitude' },
  { id: 'models', label: 'Modèles' },
  { id: 'environment', label: 'Environnement' },
]

/** Right panel: everything known about the selected point. The toolbar folds it, like the layers on the left. */
export function Inspector({ point }: { point: SelectedPoint }) {
  const { analysisTab, setAnalysisTab, pointForecast, clearPoint, terrainAltitude } = useWorkspace()
  const locality = useLocality(point)
  const { data: forecast, error } = pointForecast
  const retry = useRetryFailed()
  const place = locality.data
  const area = [place?.department, place?.region].filter((name) => name && name !== point.name).join(', ')
  const unknownArea = locality.error
    ? 'Nom du lieu indisponible'
    : locality.isLoading
      ? null
      : 'Hors des communes connues'

  return (
    <aside
      aria-label="Analyse du point"
      className="flex w-[372px] max-w-full shrink-0 flex-col border-l border-line bg-window max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-float"
    >
      <header className="border-b border-line px-4 pb-3 pt-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">
              {point.name ?? place?.name ?? (locality.isLoading ? 'Recherche du lieu' : 'Point sans nom')}
            </h2>
            <p className="min-h-4 truncate text-xs text-ink-2">
              {area || unknownArea}
            </p>
          </div>
          <IconButton
            label="Retirer ce lieu de la carte"
            icon={<MapPinOff />}
            onClick={clearPoint}
            className="-mr-1.5 -mt-0.5"
          />
        </div>
        <p className="mt-0.5 text-xs tabular-nums text-ink-3">
          {formatCoordinates(point.lng, point.lat)}
          {forecast && `, altitude ${formatQuantity(terrainAltitude ?? forecast.elevation, 'm')}`}
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {forecast ? (
          <Conditions point={point} forecast={forecast} />
        ) : error ? (
          <Failure title="Prévisions du point indisponibles" message={error.message} onRetry={retry} />
        ) : (
          <Loading>Chargement des prévisions du point</Loading>
        )}

        <Segmented
          label="Analyse"
          segments={TABS}
          value={analysisTab}
          onChange={setAnalysisTab}
          stretch
          className="my-4"
        />

        {forecast && analysisTab === 'hourly' && <HourlyChart forecast={forecast} />}
        {forecast && analysisTab === 'night' && <NightTab forecast={forecast} />}
        {forecast && analysisTab === 'vertical' && <VerticalSection forecast={forecast} />}
        {analysisTab === 'models' && <ModelsTab point={point} />}
        {analysisTab === 'environment' && <EnvironmentTab point={point} forecast={forecast} />}
      </div>
    </aside>
  )
}

function ModelsTab({ point }: { point: SelectedPoint }) {
  const { data, error } = useModelsForecast(point)
  const retry = useRetryFailed()
  if (data) return <ModelsChart forecast={data} />
  if (error) {
    return <Failure title="Comparaison indisponible" message={error.message} onRetry={retry} />
  }
  return <Loading>Interrogation des quatre modèles</Loading>
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-2 border-t border-line-soft py-1">
      <dt className="text-ink-2">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  )
}

/** Weather of the selected hour. */
function Conditions({ point, forecast }: { point: SelectedPoint; forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const { model } = useWorkspace()
  const { index } = usePlaceHours(times, timeZone)
  const time = times[index]
  const { data: air } = useAirForecast(point)
  const airHours = usePlaceHours(air?.times ?? [], air?.timeZone ?? timeZone)
  const airAt = (name: keyof NonNullable<typeof air>['hourly']) => air?.hourly[name]?.[airHours.index]
  const aqi = airAt('european_aqi')
  const snowDepth = hourly.snow_depth?.[index]
  const visibility = hourly.visibility?.[index]

  return (
    <section aria-label="Conditions à l’heure choisie">
      <div className="flex items-end justify-between">
        <p className="text-[34px] font-semibold leading-9 tabular-nums tracking-tight">
          {formatQuantity(hourly.temperature_2m?.[index], '°C', 1)}
        </p>
        <p className="text-right text-xs text-ink-2">
          {dayShortLabel(time)}, {clockLabel(time)}
          <br />
          Heure de {timeZoneCity(timeZone)}
        </p>
      </div>
      <p className="mb-2 flex justify-between text-ink-2">
        <span>Ressenti {formatQuantity(hourly.apparent_temperature?.[index], '°C', 1)}</span>
        {model !== AUTO_MODEL && <span className="text-xs">Modèle {modelText(model).name}</span>}
      </p>

      <dl className="grid grid-cols-2 gap-x-6">
        <Row label="Vent">
          {formatQuantity(hourly.wind_speed_10m?.[index], 'km/h')} {cardinal(hourly.wind_direction_10m?.[index])}
        </Row>
        <Row label="Rafales">{formatQuantity(hourly.wind_gusts_10m?.[index], 'km/h')}</Row>
        <Row label="Pluie">{formatQuantity(hourly.precipitation?.[index], 'mm', 1)}</Row>
        <Row label="Probabilité">{formatQuantity(hourly.precipitation_probability?.[index], '%')}</Row>
        <Row label="Neige">{formatQuantity(hourly.snowfall?.[index], 'cm', 1)}</Row>
        <Row label="Neige au sol">{formatQuantity(snowDepth == null ? null : snowDepth * 100, 'cm')}</Row>
        <Row label="Nuages">{formatQuantity(hourly.cloud_cover?.[index], '%')}</Row>
        <Row label="Pression">{formatQuantity(hourly.pressure_msl?.[index], 'hPa')}</Row>
        <Row label="Humidité">{formatQuantity(hourly.relative_humidity_2m?.[index], '%')}</Row>
        <Row label="Point de rosée">{formatQuantity(hourly.dew_point_2m?.[index], '°C', 1)}</Row>
        <Row label="Air">
          {formatNumber(aqi)} {aqi != null && <span className="text-ink-2">{eaqiLevel(aqi)?.label.toLowerCase()}</span>}
        </Row>
        <Row label="Indice UV">{formatNumber(airAt('uv_index'), 1)}</Row>
        <Row label="Visibilité">{visibility == null ? NO_VALUE : LAYERS.visibility.format(visibility)}</Row>
        <Row label="0 °C à">{formatQuantity(hourly.freezing_level_height?.[index], 'm')}</Row>
        <Row label="Orage">
          <span title="Énergie que l’air peut donner à un orage (CAPE)">{formatQuantity(hourly.cape?.[index], 'J/kg')}</span>
        </Row>
        <Row label="Pollens">
          <PollenSummary
            values={[
              ['graminées', airAt('grass_pollen')],
              ['bouleau', airAt('birch_pollen')],
              ['ambroisie', airAt('ragweed_pollen')],
              ['aulne', airAt('alder_pollen')],
            ]}
          />
        </Row>
      </dl>
    </section>
  )
}

/** Names the strongest pollen; the detail is in the environment tab. */
function PollenSummary({ values }: { values: [name: string, value: number | null | undefined][] }) {
  const known = values.filter((entry): entry is [string, number] => entry[1] != null)
  if (known.length === 0) return formatNumber(null)
  const [name, value] = known.reduce((best, entry) => (entry[1] > best[1] ? entry : best))
  const detail = known.map(([label, grains]) => `${label} ${formatNumber(grains)}`).join(', ')
  return <span title={`Grains par m³ : ${detail}`}>{value < 1 ? 'aucun' : `${name} ${formatNumber(value)}`}</span>
}
