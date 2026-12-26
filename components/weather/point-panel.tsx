'use client'

import useSWR from 'swr'
import { Loader2, MapPin, X } from 'lucide-react'
import {
  fetchCommune,
  fetchPointAir,
  fetchPointDetail,
  fetchPointFlood,
  fetchPointModels,
  type AnalysisTab,
} from '@/lib/weather/point'
import { errorMessage } from '@/lib/weather/http'
import { closestTimeIndex } from '@/lib/weather/chart'
import { cardinal, clockLabel, convertLocalIso, fmt, relativeDayLabel } from '@/lib/weather/time'
import { cn } from '@/lib/utils'
import { HourlyChart } from './hourly-chart'
import { VerticalSection } from './vertical-section'
import { ModelsChart } from './models-chart'
import { EnvironmentTab } from './environment-tab'

interface PointPanelProps {
  point: { lng: number; lat: number; label?: string }
  selectedTime: string | null
  tab: AnalysisTab
  onTab: (tab: AnalysisTab) => void
  onClose: () => void
  onSelectTime: (time: string) => void
  /** Real terrain altitude (ArcGIS World Elevation 3D) when the immersive globe probed this point. */
  terrainAltitude?: number | null
  /** IANA time zone currently used by the timeline / grid. */
  timeZone: string
  /** Called when the point's own IANA time zone (Open-Meteo `timezone=auto`) becomes known. */
  onTimeZoneDetected: (timeZone: string) => void
}

const TABS: { id: AnalysisTab; label: string; title: string }[] = [
  { id: 'hourly', label: 'Graphique', title: 'Graphique heure par heure' },
  { id: 'vertical', label: 'Coupe', title: 'Coupe verticale par altitude' },
  { id: 'models', label: 'Modèles', title: 'Comparaison des quatre modèles' },
  { id: 'environment', label: 'Environnement', title: 'Tableau de bord environnemental' },
]

const SWR_OPTIONS = { revalidateOnFocus: false, dedupingInterval: 600_000 } as const

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-md border border-hairline/80 bg-raised/40 px-2.5 py-2">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-[15px] leading-none tabular-nums text-foreground">{value}</p>
      {sub && <p className="mt-1 truncate font-mono text-[9.5px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

function TileSkeleton() {
  return (
    <div className="rounded-md border border-hairline/80 bg-raised/40 px-2.5 py-2">
      <div className="h-2 w-14 animate-pulse rounded bg-accent" />
      <div className="mt-2 h-3.5 w-20 animate-pulse rounded bg-accent" />
      <div className="mt-2 h-2 w-24 animate-pulse rounded bg-accent/70" />
    </div>
  )
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-md border border-hairline/70 bg-chassis/50 px-3 py-8 text-xs text-muted-foreground">
      <Loader2 className="size-3.5 animate-spin text-signal" aria-hidden />
      {label}
    </div>
  )
}

export function PointPanel({
  point,
  selectedTime,
  tab,
  onTab,
  onClose,
  onSelectTime,
  terrainAltitude,
  timeZone,
  onTimeZoneDetected,
}: PointPanelProps) {
  const coordinateKey = `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`
  const detail = useSWR(['point-detail', coordinateKey], () => fetchPointDetail(point.lat, point.lng), {
    ...SWR_OPTIONS,
    onSuccess: (result) => {
      if (result.timezone) onTimeZoneDetected(result.timezone)
    },
  })
  const air = useSWR(['point-air', coordinateKey], () => fetchPointAir(point.lat, point.lng), SWR_OPTIONS)
  const commune = useSWR(['point-commune', coordinateKey], () => fetchCommune(point.lat, point.lng), SWR_OPTIONS)
  const models = useSWR(
    tab === 'models' ? ['point-models', coordinateKey] : null,
    () => fetchPointModels(point.lat, point.lng),
    SWR_OPTIONS,
  )
  const flood = useSWR(
    tab === 'environment' ? ['point-flood', coordinateKey] : null,
    () => fetchPointFlood(point.lat, point.lng),
    SWR_OPTIONS,
  )

  const data = detail.data
  const times = data?.times ?? []
  // Open-Meteo answers in the point's own IANA time zone (`timezone=auto`).
  const dataTimeZone = data?.timezone ?? timeZone
  const selectedForPoint = selectedTime ? convertLocalIso(selectedTime, timeZone, dataTimeZone) : null
  const index = closestTimeIndex(times, selectedForPoint)
  const hour = data?.hourly ?? {}
  const handleSelectPointTime = (pointLocalTime: string) => {
    onSelectTime(convertLocalIso(pointLocalTime, dataTimeZone, timeZone))
  }

  const airTimes = air.data?.times ?? []
  const airIndex = closestTimeIndex(airTimes, times[index] ?? selectedTime)
  const airHour = air.data?.hourly ?? {}

  const title = point.label ?? commune.data?.nom ?? 'Point sélectionné'
  const metaParts: string[] = []
  if (commune.data?.region?.nom) metaParts.push(commune.data.region.nom)
  if (commune.data?.departement?.nom && commune.data.departement.nom !== commune.data.region?.nom) {
    metaParts.push(commune.data.departement.nom)
  }
  metaParts.push(`${fmt(Math.abs(point.lat), 4)}° ${point.lat >= 0 ? 'N' : 'S'}`)
  metaParts.push(`${fmt(Math.abs(point.lng), 4)}° ${point.lng >= 0 ? 'E' : 'O'}`)
  if (data?.elevation != null) metaParts.push(`alt. ${fmt(data.elevation, 0)} m`)
  const meta = metaParts.join(' · ')

  const pollenAt = (key: string) => fmt(airHour[key]?.[airIndex] ?? null, 0)
  const pollenLine = air.data
    ? `Pollens (grains/m³) · gram. ${pollenAt('grass_pollen')} · bouleau ${pollenAt('birch_pollen')} · ambroisie ${pollenAt('ragweed_pollen')} · aulne ${pollenAt('alder_pollen')}`
    : null

  const selectedClock = data && times[index] ? `${relativeDayLabel(times[index], dataTimeZone)} · ${clockLabel(times[index])}` : ''

  return (
    <section
      aria-label="Analyse du point sélectionné"
      className="mc-slide-in absolute bottom-10 right-3 top-3 z-20 flex w-[384px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-lg border border-hairline bg-panel/95 shadow-2xl backdrop-blur-md"
    >
      <header className="flex items-start justify-between gap-3 border-b border-hairline px-4 pb-3 pt-3.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-signal">
            <MapPin className="size-3" aria-hidden />
            Point d’analyse
          </p>
          <h2 className="mt-1 truncate text-[18px] font-semibold leading-tight text-foreground">{title}</h2>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground" title={meta}>
            {meta}
          </p>
          {terrainAltitude != null && (
            <p className="mt-0.5 font-mono text-[9.5px] text-signal/90">
              Relief MNT : {fmt(terrainAltitude, 0)} m <span className="text-muted-foreground">(ArcGIS World Elevation 3D)</span>
            </p>
          )}
          {selectedClock && (
            <p className="mt-1 text-[11px] text-muted-foreground" title={`Heure locale du lieu : ${dataTimeZone}`}>
              Prévision à <span className="text-foreground/90">{selectedClock}</span>{' '}
              <span className="font-mono text-[9px] opacity-80">(heure locale · {dataTimeZone})</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le panneau du point"
          className="grid size-8 shrink-0 place-items-center rounded-md border border-hairline text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="mc-scroll flex-1 overflow-y-auto">
        <div className="grid grid-cols-3 gap-1.5 px-4 pb-2 pt-3">
          {!data && !detail.error ? (
            Array.from({ length: 6 }).map((_, i) => <TileSkeleton key={i} />)
          ) : detail.error ? (
            <div className="col-span-3 flex flex-col items-center gap-2 rounded-md border border-hairline/70 bg-chassis/50 px-3 py-4 text-center">
              <p className="text-xs text-muted-foreground">
                Prévisions du point momentanément indisponibles : {errorMessage(detail.error)}
              </p>
              <button
                type="button"
                onClick={() => detail.mutate()}
                className="inline-flex h-7 items-center rounded-md bg-signal px-3 text-xs font-medium text-signal-ink transition-colors hover:bg-signal/85"
              >
                Réessayer
              </button>
            </div>
          ) : (
            <>
              <Tile
                label="Température"
                value={`${fmt(hour.temperature_2m?.[index], 1)} °C`}
                sub={`ressenti ${fmt(hour.apparent_temperature?.[index], 1)} °C`}
              />
              <Tile
                label="Vent"
                value={`${fmt(hour.wind_speed_10m?.[index], 0)} km/h`}
                sub={`${cardinal(hour.wind_direction_10m?.[index])} · raf. ${fmt(hour.wind_gusts_10m?.[index], 0)}`}
              />
              <Tile
                label="Pluie"
                value={`${fmt(hour.precipitation?.[index], 1)} mm`}
                sub={`prob. ${fmt(hour.precipitation_probability?.[index], 0)} %`}
              />
              <Tile
                label="Nuages"
                value={`${fmt(hour.cloud_cover?.[index], 0)} %`}
                sub={`bas ${fmt(hour.cloud_cover_low?.[index], 0)} %`}
              />
              <Tile
                label="Humidité"
                value={`${fmt(hour.relative_humidity_2m?.[index], 0)} %`}
                sub={`rosée ${fmt(hour.dew_point_2m?.[index], 1)} °C`}
              />
              <Tile
                label="Air & UV"
                value={air.data ? fmt(airHour.european_aqi?.[airIndex] ?? null, 0) : '…'}
                sub={
                  air.data
                    ? `UV ${fmt(airHour.uv_index?.[airIndex] ?? null, 1)} · PM ${fmt(airHour.pm2_5?.[airIndex] ?? null, 1)}`
                    : 'indice européen'
                }
              />
            </>
          )}
        </div>

        {pollenLine && (
          <p className="mx-4 mb-2 rounded-md border border-hairline/70 bg-chassis/50 px-2.5 py-1.5 font-mono text-[9.5px] leading-relaxed text-muted-foreground">
            {pollenLine}
          </p>
        )}

        <div
          role="tablist"
          aria-label="Analyse du point"
          className="sticky top-0 z-10 flex gap-1 border-y border-hairline bg-panel/95 px-4 py-2 backdrop-blur-md"
        >
          {TABS.map((item) => {
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={item.title}
                onClick={() => onTab(item.id)}
                className={cn(
                  'h-7 flex-1 rounded-md border px-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                  active
                    ? 'border-signal/60 bg-signal/15 text-signal'
                    : 'border-hairline text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground',
                )}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="px-4 pb-4 pt-3">
          {tab === 'hourly' && (
            <div role="tabpanel" aria-label="Graphique heure par heure">
              {!data && !detail.error && <LoadingBlock label="Chargement des prévisions du point…" />}
              {data && (
                <HourlyChart detail={data} selectedTime={selectedForPoint} onSelectTime={handleSelectPointTime} />
              )}
            </div>
          )}

          {tab === 'vertical' && (
            <div role="tabpanel" aria-label="Coupe verticale par altitude">
              {!data && !detail.error && <LoadingBlock label="Chargement des prévisions du point…" />}
              {data && (
                <VerticalSection detail={data} selectedTime={selectedForPoint} onSelectTime={handleSelectPointTime} />
              )}
            </div>
          )}

          {tab === 'models' && (
            <div role="tabpanel" aria-label="Comparaison des quatre modèles">
              {models.error && !models.data ? (
                <div className="flex flex-col items-center gap-2 rounded-md border border-hairline/70 bg-chassis/50 px-3 py-6 text-center">
                  <p className="text-xs text-muted-foreground">
                    Comparaison des modèles momentanément indisponible : {errorMessage(models.error)}
                  </p>
                  <button
                    type="button"
                    onClick={() => models.mutate()}
                    className="inline-flex h-7 items-center rounded-md bg-signal px-3 text-xs font-medium text-signal-ink transition-colors hover:bg-signal/85"
                  >
                    Réessayer
                  </button>
                </div>
              ) : models.data ? (
                <ModelsChart
                  models={models.data}
                  selectedTime={selectedForPoint}
                  onSelectTime={handleSelectPointTime}
                  timeZone={dataTimeZone}
                />
              ) : (
                <LoadingBlock label="Interrogation d’AROME HD, AROME, ICON-D2 et ECMWF…" />
              )}
            </div>
          )}

          {tab === 'environment' && (
            <div role="tabpanel" aria-label="Tableau de bord environnemental">
              <EnvironmentTab
                lat={point.lat}
                lng={point.lng}
                timeZone={dataTimeZone}
                selectedTime={selectedForPoint ?? selectedTime}
                detail={data}
                air={air.data}
                airError={air.error ? errorMessage(air.error) : null}
                airLoading={air.isLoading}
                flood={flood.data}
                floodError={flood.error ? errorMessage(flood.error) : null}
                floodLoading={flood.isLoading}
                onRetryAir={() => void air.mutate()}
                onRetryFlood={() => void flood.mutate()}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
