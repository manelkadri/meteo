import 'server-only'
import { FORECAST_DAYS, type GridVariable, type PointVariable } from '@/shared/forecast'
import { readCells, type Cell } from '../files/open-file'
import { WAVES, modelsFor, type FileChoice, type FileModel } from './file-models'
import { HOUR_MS } from './local-hours'
import { placeCell, type PlaceCell } from './place-cell'
import { seaCells } from './sea-cells'

const DAY_HOURS = 24
/** From the day before, enough for any time zone, to the night after the last day. */
const HOURS = DAY_HOURS * (FORECAST_DAYS + 2)

/** Hours of one variable, one series for each point. NaN where a model has no value. */
type Series = Float32Array[]

export type FileVariable = GridVariable | PointVariable

export interface FileRequest {
  variables: readonly FileVariable[]
  choice: FileChoice
  positions: [lat: number, lng: number][]
  /** Degrees between two points. */
  spacing: number
  /** Altitude of a single place, in metres: the cell of a model is flat, and can be far above or below. */
  elevation?: Promise<number | null>
}

/** Fallen since the former value, and not at the instant. */
const SUMS = new Set(['precipitation', 'snowfall_water_equivalent'])

/** Value of an hour between two steps of a model. */
function valueAt(values: Float32Array, hour: number, stepHours: number, variable: string): number {
  if (stepHours === 1) return values[hour]
  const position = hour / stepHours
  if (SUMS.has(variable)) return values[Math.ceil(position)] / stepHours
  // 350° and 10° have no mean in figures.
  if (variable.endsWith('direction')) return values[Math.round(position)]
  const before = Math.floor(position)
  const share = position - before
  return share === 0 ? values[before] : values[before] * (1 - share) + values[before + 1] * share
}

/** Hours of a variable of one model. The places outside of it stay without values. */
async function readModel(model: FileModel, variable: string, cells: (Cell | null)[], start: number): Promise<Series> {
  const { folder, stepHours, steps } = model
  const first = start / HOUR_MS / stepHours
  const last = first + HOURS / stepHours
  const inside = cells.flatMap((cell, point) => (cell ? [{ cell, point }] : []))
  const read = inside.map(() => new Float32Array(last - first + 1).fill(NaN))
  const files: number[] = []
  if (inside.length > 0) for (let file = Math.floor(first / steps); file * steps <= last; file++) files.push(file)
  await Promise.all(
    files.map(async (file) => {
      const origin = file * steps
      const from = Math.max(first, origin)
      const part = await readCells(
        `${folder}/${variable}/chunk_${file}.om`,
        inside.map(({ cell }) => cell),
        { start: from - origin, end: Math.min(last + 1, origin + steps) - origin },
      )
      part?.forEach((values, index) => read[index].set(values, from - first))
    }),
  )

  const series = cells.map(() => new Float32Array(HOURS).fill(NaN))
  inside.forEach(({ point }, index) => {
    for (let hour = 0; hour < HOURS; hour++) series[point][hour] = valueAt(read[index], hour, stepHours, variable)
  })
  return series
}

const combine = (a: Series, b: Series, mix: (a: number, b: number) => number): Series =>
  a.map((values, point) => values.map((value, hour) => mix(value, b[point][hour])))

/** Relative humidity from the temperature and the dew point, by the formula of Magnus. */
function humidityOf(temperature: number, dewPoint: number): number {
  const pressure = (celsius: number) => Math.exp((17.625 * celsius) / (243.04 + celsius))
  return Math.min(100, (100 * pressure(dewPoint)) / pressure(temperature))
}

/** The same formula, the other way round. */
function dewPointOf(temperature: number, humidity: number): number {
  const share = Math.log(Math.max(1, humidity) / 100) + (17.625 * temperature) / (243.04 + temperature)
  return (243.04 * share) / (17.625 - share)
}

/** Temperature felt, by the formula of Steadman, as in the API. Wind in m/s, sunlight in W/m². */
function feltTemperature(temperature: number, humidity: number, wind: number, sunlight: number): number {
  const vapour = (humidity / 100) * 6.105 * Math.exp((17.27 * temperature) / (237.7 + temperature))
  const nearGround = wind * 0.75
  const absorbed = Math.max(0, 0.1 * (sunlight - 550))
  return temperature + 0.348 * vapour - 0.7 * nearGround + (0.7 * absorbed) / (nearGround + 10) - 4.25
}

/** Share of the sky covered at a pressure level, from its humidity: the files have no clouds there. */
function cloudsOf(humidity: number, pressure: number): number {
  const critical = 0.7 + 0.2 * Math.exp(1 - (1013.25 / pressure) ** 4)
  return 100 * Math.max(0, 1 - Math.sqrt(Math.max(0, 1 - humidity / 100) / (1 - critical)))
}

/** Codes of the World Meteorological Organization. The rest of the sky is told by the clouds and the amounts. */
const SKY = { clear: 0, fog: 45, thunderstorm: 95 }
function skyCode(visibility: number, energy: number, rain: number): number {
  if (energy >= 1000 && rain >= 1) return SKY.thunderstorm
  return visibility <= 1000 && !(rain > 0) ? SKY.fog : SKY.clear
}

/** Degrees lost for each metre of altitude. */
const LAPSE = 0.0065
const FALLS_WITH_ALTITUDE = new Set(['temperature_2m', 'dew_point_2m'])

const KMH_PER_MS = 3.6
const DEGREES = 180 / Math.PI
/** Centimetres of snow for a millimetre of water. */
const SNOW_CM_PER_MM = 0.7
/** No pressure in hectopascals goes that high: it is in pascals. */
const HIGHEST_HPA = 2000

/** Reads each variable once, in the names of the files: several variables of the map come from the same ones. */
function createReader({ choice, positions, spacing, elevation }: FileRequest, start: number) {
  const places = new Map<FileModel, Promise<(PlaceCell | null)[]>>()
  let cellsOfSea: Promise<(Cell | null)[]> | undefined
  const done = new Map<string, Promise<Series>>()
  const once = (key: string, load: () => Promise<Series>) => {
    const series = done.get(key) ?? load()
    done.set(key, series)
    return series
  }

  /** The points of a map take the nearest cell. A single place deserves a closer look. */
  async function findCells(model: FileModel): Promise<(PlaceCell | null)[]> {
    if (elevation) {
      const ground = await elevation
      return Promise.all(positions.map(([lat, lng]) => placeCell(model, lat, lng, ground)))
    }
    return positions.map(([lat, lng]) => {
      const cell = model.cellAt(lat, lng)
      return cell && { cell, height: null }
    })
  }

  function readFrom(model: FileModel, variable: string): Promise<Series> {
    return once(`${model.folder} ${variable}`, async () => {
      const found = places.get(model) ?? findCells(model)
      places.set(model, found)
      if (model.dewPoint && variable === 'relative_humidity_2m') {
        const [temperature, dewPoint] = await Promise.all([
          readFrom(model, 'temperature_2m'),
          readFrom(model, 'dew_point_2m'),
        ])
        return combine(temperature, dewPoint, humidityOf)
      }
      const cells = await found
      const series = await readModel(model, variable, cells.map((place) => place?.cell ?? null), start)
      if (FALLS_WITH_ALTITUDE.has(variable) && elevation) {
        const ground = await elevation
        const [place] = cells
        if (ground === null || place?.height == null) return series
        const warmer = (place.height - ground) * LAPSE
        return series.map((values) => values.map((value) => value + warmer))
      }
      if (variable !== 'pressure_msl') return series
      return series.map((values) => values.map((value) => (value > HIGHEST_HPA ? value / 100 : value)))
    })
  }

  /** The first model that has a value for the hour and the place gives it. */
  const read = (variable: string) =>
    once(variable, async () => {
      const [finest, ...others] = await Promise.all(
        modelsFor(variable, choice, spacing).map((model) => readFrom(model, variable)),
      )
      if (!finest) return positions.map(() => new Float32Array())
      return others.reduce((best, next) => combine(best, next, (a, b) => (Number.isNaN(a) ? b : a)), finest)
    })

  const readWaves = (variable: string) =>
    once(variable, async () => {
      cellsOfSea ??= seaCells(positions, spacing)
      return readModel(WAVES, variable, await cellsOfSea, start)
    })

  /** A variable of the map, in its own unit. */
  return async function load(variable: FileVariable): Promise<Series> {
    const wind = /^wind_(speed|direction)_(.+)$/.exec(variable)
    if (wind) {
      const [, quantity, height] = wind
      const [east, north] = await Promise.all([
        read(`wind_u_component_${height}`),
        read(`wind_v_component_${height}`),
      ])
      if (quantity === 'speed') return combine(east, north, (u, v) => Math.hypot(u, v) * KMH_PER_MS)
      // Where the wind comes from, clockwise from the north.
      return combine(east, north, (u, v) => (Math.atan2(-u, -v) * DEGREES + 360) % 360)
    }
    const clouds = /^cloud_cover_(\d+)hPa$/.exec(variable)
    if (clouds) {
      const pressure = Number(clouds[1])
      return (await read(`relative_humidity_${pressure}hPa`)).map((values) =>
        values.map((value) => cloudsOf(value, pressure)),
      )
    }
    switch (variable) {
      case 'dew_point_2m':
        return combine(await read('temperature_2m'), await read('relative_humidity_2m'), dewPointOf)
      case 'apparent_temperature': {
        const [temperature, humidity, wind, sunlight] = await Promise.all([
          read('temperature_2m'),
          read('relative_humidity_2m'),
          load('wind_speed_10m'),
          read('shortwave_radiation'),
        ])
        return temperature.map((values, point) =>
          values.map((value, hour) =>
            feltTemperature(value, humidity[point][hour], wind[point][hour] / KMH_PER_MS, sunlight[point][hour]),
          ),
        )
      }
      case 'weather_code': {
        const [visibility, energy, rain] = await Promise.all([read('visibility'), read('cape'), read('precipitation')])
        return rain.map((values, point) =>
          values.map((value, hour) =>
            Number.isNaN(value) ? NaN : skyCode(visibility[point][hour], energy[point][hour], value),
          ),
        )
      }
      case 'wind_gusts_10m':
        return (await read(variable)).map((values) => values.map((value) => value * KMH_PER_MS))
      case 'snowfall':
        return (await read('snowfall_water_equivalent')).map((values) => values.map((value) => value * SNOW_CM_PER_MM))
      case 'wave_height':
        return readWaves(variable)
      case 'wave_direction':
        // The file says where the waves go. Like the wind, we say where they come from.
        return (await readWaves(variable)).map((values) => values.map((value) => (value + 180) % 360))
      default:
        return read(variable)
    }
  }
}

export interface FileSeries {
  /** Instant of the first hour. */
  start: number
  values: Partial<Record<FileVariable, Float32Array>>
}

/** Forecast of several points, from the open files. */
export async function loadFromFiles(request: FileRequest): Promise<FileSeries[]> {
  const day = DAY_HOURS * HOUR_MS
  const start = (Math.floor(Date.now() / day) - 1) * day
  const load = createReader(request, start)
  const { positions, variables } = request
  const columns = await Promise.all(variables.map(load))
  return positions.map((_, point) => ({
    start,
    values: Object.fromEntries(variables.map((variable, index) => [variable, columns[index][point]])),
  }))
}
