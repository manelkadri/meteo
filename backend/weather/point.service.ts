import 'server-only'
import { ApiError } from '@/shared/errors'
import {
  AUTO_MODEL,
  FORECAST_DAYS,
  LEVEL_QUANTITIES,
  PRESSURE_LEVELS,
  SURFACE_VARIABLES,
  type ModelChoice,
  type PointForecast,
  type PointVariable,
} from '@/shared/forecast'
import { MemoryCache } from '../cache/memory-cache'
import { withBackup } from '../http/with-backup'
import { loadFromFiles } from './file-forecast'
import { isFileChoice, isInArome, type FileChoice } from './file-models'
import { HOUR_MS, localHours } from './local-hours'
import {
  FORECAST_TTL_MS,
  STALE_FORECAST_MS,
  callOpenMeteo,
  hasValues,
  mergeModels,
  pointKey,
  pointParams,
  toTimes,
  type RawLocation,
} from './open-meteo'

const LEVEL_VARIABLES: PointVariable[] = PRESSURE_LEVELS.flatMap((level) =>
  LEVEL_QUANTITIES.map((quantity) => `${quantity}_${level}hPa` as const),
)

const VARIABLES: PointVariable[] = [...SURFACE_VARIABLES, ...LEVEL_VARIABLES]

const cache = new MemoryCache<PointForecast>(FORECAST_TTL_MS, 200, STALE_FORECAST_MS)

/** Variables asked to the same models, the finest model first. */
interface Part {
  variables: PointVariable[]
  models: string[]
}

/**
 * The same models as on the map: a click must not give another figure than the one under the pointer. Left alone, the
 * source would take the German model in half of France, where the one of Météo-France is twice as close to the stations.
 */
function partsFor(lat: number, lng: number, model: ModelChoice): Part[] {
  if (model !== AUTO_MODEL) return [{ variables: VARIABLES, models: [model] }]
  const near = isInArome(lat, lng)
  return [
    {
      variables: SURFACE_VARIABLES.filter((variable) => variable !== 'freezing_level_height'),
      models: near ? ['meteofrance_arome_france_hd', 'meteofrance_arome_france', 'ecmwf_ifs'] : ['ecmwf_ifs'],
    },
    { variables: LEVEL_VARIABLES, models: near ? ['meteofrance_arome_france', 'ecmwf_ifs025'] : ['ecmwf_ifs025'] },
    { variables: ['freezing_level_height'], models: ['gfs_global'] },
  ]
}

const callPart = (lat: number, lng: number, { variables, models }: Part) =>
  callOpenMeteo<RawLocation>('forecast', {
    ...pointParams(lat, lng),
    models: models.join(','),
    hourly: variables.join(','),
    forecast_days: FORECAST_DAYS,
    timezone: 'auto',
    wind_speed_unit: 'kmh',
  })

async function loadFromApi(lat: number, lng: number, parts: Part[]): Promise<PointForecast> {
  const answers = await Promise.all(parts.map((part) => callPart(lat, lng, part)))
  const [first] = answers
  return {
    latitude: first.latitude,
    longitude: first.longitude,
    elevation: first.elevation,
    timeZone: first.timezone ?? 'UTC',
    times: toTimes(first.hourly),
    hourly: Object.assign({}, ...answers.map(({ hourly }, index) => mergeModels(hourly, parts[index].variables, () => parts[index].models))),
  }
}

/** Time zone and altitude of a place, from a service that has a limit of its own. */
async function groundOf(lat: number, lng: number): Promise<{ timeZone: string; elevation: number | null }> {
  try {
    const raw = await callOpenMeteo<RawLocation>('air', {
      ...pointParams(lat, lng),
      hourly: 'uv_index',
      forecast_days: 1,
      timezone: 'auto',
    })
    return { timeZone: raw.timezone ?? 'UTC', elevation: raw.elevation }
  } catch {
    // The time of the sun. In the names of these zones, the sign is the other way round.
    const hours = Math.round(lng / 15)
    return { timeZone: hours === 0 ? 'UTC' : `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`, elevation: null }
  }
}

/** The same forecast from the open files, which have no limit. */
async function loadFromOpenFiles(lat: number, lng: number, choice: FileChoice): Promise<PointForecast> {
  const ground = groundOf(lat, lng)
  const [[{ start, values }], { timeZone, elevation }] = await Promise.all([
    loadFromFiles({
      variables: VARIABLES,
      choice,
      positions: [[lat, lng]],
      spacing: 0,
      elevation: ground.then((place) => place.elevation),
    }),
    ground,
  ])
  const { instants, labels } = localHours(timeZone, FORECAST_DAYS * 24)
  const hourly: PointForecast['hourly'] = {}
  for (const variable of VARIABLES) {
    const series = instants.map((instant) => {
      const value = values[variable]?.[Math.floor((instant - start) / HOUR_MS)] ?? NaN
      return Number.isNaN(value) ? null : Math.round(value * 100) / 100
    })
    if (hasValues(series)) hourly[variable] = series
  }
  if (!hourly.temperature_2m) throw new ApiError('unavailable', 'Aucune donnée météo disponible pour ce lieu.')
  return { latitude: lat, longitude: lng, elevation: elevation ?? 0, timeZone, times: labels, hourly }
}

/** Surface and upper-air forecast at one place, in the time zone of that place. */
export function getPointForecast(lat: number, lng: number, model: ModelChoice): Promise<PointForecast> {
  return cache.getOrLoad(`${model},${pointKey(lat, lng)}`, () => {
    const fromApi = () => loadFromApi(lat, lng, partsFor(lat, lng, model))
    return isFileChoice(model) ? withBackup(fromApi, () => loadFromOpenFiles(lat, lng, model)) : fromApi()
  })
}
