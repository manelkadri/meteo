import { fetchJson } from './http'

export type ZoomBand = 'national' | 'regional' | 'local'

export interface BBox {
  west: number
  south: number
  east: number
  north: number
}

export interface ViewportInfo {
  bounds: BBox
  zoom: number
  center: { lng: number; lat: number }
}

export interface GridRequest {
  key: string
  band: ZoomBand
  bounds: BBox
  cols: number
  rows: number
  /** IANA time zone used for the hourly labels of this grid (follows the active location). */
  timeZone: string
}

export interface GridMeta {
  band: ZoomBand
  bandLabel: string
  cols: number
  rows: number
  cells: number
  west: number
  east: number
  south: number
  north: number
  stepLon: number
  stepLat: number
  model: string
  source: string
  fetchedAt: number
  forecastDays: number
  units: Record<string, string>
  timeZone: string
}

export const FRANCE_BOUNDS: [[number, number], [number, number]] = [
  [-5.4, 41.1],
  [9.9, 51.3],
]

export const DEFAULT_CENTER = { lng: 2.25, lat: 46.6 }

export const FORECAST_DAYS = 3
export const GRID_CACHE_TTL_MS = 25 * 60_000
export const GRID_CACHE_MAX_ENTRIES = 16
export const BAND_LABELS: Record<ZoomBand, string> = {
  national: 'Vue nationale',
  regional: 'Vue régionale',
  local: 'Vue locale',
}

export const GRID_VARIABLES = [
  'temperature_2m',
  'relative_humidity_2m',
  'precipitation',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
] as const

export type GridVariable = (typeof GRID_VARIABLES)[number]

export interface WeatherGrid {
  cols: number
  rows: number
  cells: number
  west: number
  east: number
  south: number
  north: number
  times: string[]
  lats: Float32Array
  lons: Float32Array
  elevations: Float32Array
  /** Flat arrays indexed as `time * cells + cell`, cells ordered north → south, west → east. */
  values: Record<GridVariable, Float32Array>
  fetchedAt: number
  meta: GridMeta
}

interface RawLocation {
  latitude: number
  longitude: number
  elevation: number
  hourly_units?: Record<string, string>
  hourly: Record<string, Array<number | string | null>>
}

/**
 * Resolution decreases with the zoom level: a national view samples ~1.3° cells, a local
 * view ~0.1–0.2°. These are sampling grids for visual interpolation, not a claim about the
 * native model resolution (AROME France is 1.5–2.5 km).
 */
const BAND_CONFIG: Record<ZoomBand, { targetCells: number; minSpacingDeg: number }> = {
  national: { targetCells: 170, minSpacingDeg: 0.85 },
  regional: { targetCells: 150, minSpacingDeg: 0.16 },
  local: { targetCells: 130, minSpacingDeg: 0.07 },
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function bandForZoom(zoom: number): ZoomBand {
  if (zoom < 6.2) return 'national'
  if (zoom < 8.6) return 'regional'
  return 'local'
}

export function computeGridRequest(view: ViewportInfo, timeZone: string = 'Europe/Paris'): GridRequest {
  const band = bandForZoom(view.zoom)
  const spanLon = Math.max(view.bounds.east - view.bounds.west, 0.05)
  const spanLat = Math.max(view.bounds.north - view.bounds.south, 0.05)
  const padLon = Math.max(spanLon * 0.16, 0.12)
  const padLat = Math.max(spanLat * 0.16, 0.1)

  const west = clamp(view.bounds.west - padLon, -179.5, 179.5)
  const east = clamp(view.bounds.east + padLon, -179.5, 179.5)
  const south = clamp(view.bounds.south - padLat, -84, 84)
  const north = clamp(view.bounds.north + padLat, -84, 84)
  const widthDeg = Math.max(east - west, 0.05)
  const heightDeg = Math.max(north - south, 0.05)

  const config = BAND_CONFIG[band]
  const midLatRad = (((south + north) / 2) * Math.PI) / 180
  const aspect = (widthDeg * Math.cos(midLatRad)) / heightDeg

  let cols = Math.round(Math.sqrt(config.targetCells * aspect))
  let rows = Math.round(config.targetCells / Math.max(cols, 1))

  cols = clamp(cols, 6, 26)
  rows = clamp(rows, 6, 22)
  cols = Math.max(6, Math.min(cols, Math.floor(widthDeg / config.minSpacingDeg) + 1))
  rows = Math.max(6, Math.min(rows, Math.floor(heightDeg / config.minSpacingDeg) + 1))
  while (cols * rows > 340) {
    if (cols >= rows) cols--
    else rows--
  }

  const bounds: BBox = {
    west: Number(west.toFixed(3)),
    east: Number(east.toFixed(3)),
    south: Number(south.toFixed(3)),
    north: Number(north.toFixed(3)),
  }
  const key = `${band}:${cols}x${rows}:${bounds.west},${bounds.south},${bounds.east},${bounds.north}:${timeZone}`
  return { key, band, bounds, cols, rows, timeZone }
}

/** Rebuild a grid request from its SWR key (band:colsxrows:west,south,east,north:timeZone). */
export function gridRequestFromKey(key: string): GridRequest {
  const [band, dims, coords, timeZone = 'Europe/Paris'] = key.split(':')
  const [cols, rows] = dims.split('x').map(Number)
  const [west, south, east, north] = coords.split(',').map(Number)
  return { key, band: band as ZoomBand, cols, rows, bounds: { west, south, east, north }, timeZone }
}

/** True when the current grid still covers the displayed view at the same resolution band. */
export function gridRequestCoversView(
  request: GridRequest | null,
  view: ViewportInfo,
  timeZone: string = 'Europe/Paris',
): boolean {
  if (!request) return false
  if (request.timeZone !== timeZone) return false
  if (bandForZoom(view.zoom) !== request.band) return false
  const marginLon = (request.bounds.east - request.bounds.west) * 0.015
  const marginLat = (request.bounds.north - request.bounds.south) * 0.015
  return (
    view.bounds.west >= request.bounds.west + marginLon &&
    view.bounds.east <= request.bounds.east - marginLon &&
    view.bounds.south >= request.bounds.south + marginLat &&
    view.bounds.north <= request.bounds.north - marginLat
  )
}

interface CacheEntry {
  grid: WeatherGrid
  expiresAt: number
}

const gridCache = new Map<string, CacheEntry>()

function readCache(key: string): WeatherGrid | null {
  const entry = gridCache.get(key)
  if (!entry) return null
  if (entry.expiresAt < Date.now()) {
    gridCache.delete(key)
    return null
  }
  // Refresh recency for the small LRU.
  gridCache.delete(key)
  gridCache.set(key, entry)
  return entry.grid
}

function writeCache(key: string, grid: WeatherGrid): void {
  gridCache.set(key, { grid, expiresAt: Date.now() + GRID_CACHE_TTL_MS })
  while (gridCache.size > GRID_CACHE_MAX_ENTRIES) {
    const oldest = gridCache.keys().next().value
    if (oldest === undefined) break
    gridCache.delete(oldest)
  }
}

export function clearGridCache(): void {
  gridCache.clear()
}

const GRID_ENDPOINT = 'https://api.open-meteo.com/v1/forecast'

/**
 * One grouped request covers the visible zone: all grid points are sent as comma-separated
 * coordinate lists, which Open-Meteo supports natively. Responses are cached per request key.
 */
export async function fetchGrid(request: GridRequest, signal?: AbortSignal): Promise<WeatherGrid> {
  const cached = readCache(request.key)
  if (cached) return cached

  const { cols, rows, bounds } = request
  const cells = cols * rows
  const lats: string[] = []
  const lons: string[] = []
  for (let r = 0; r < rows; r++) {
    const lat = bounds.north + ((bounds.south - bounds.north) * r) / (rows - 1)
    for (let c = 0; c < cols; c++) {
      const lon = bounds.west + ((bounds.east - bounds.west) * c) / (cols - 1)
      lats.push(lat.toFixed(4))
      lons.push(lon.toFixed(4))
    }
  }

  const params = new URLSearchParams({
    latitude: lats.join(','),
    longitude: lons.join(','),
    hourly: GRID_VARIABLES.join(','),
    forecast_days: String(FORECAST_DAYS),
    timezone: request.timeZone,
    wind_speed_unit: 'kmh',
  })

  const payload = await fetchJson<RawLocation[]>(`${GRID_ENDPOINT}?${params.toString()}`, {
    signal,
    timeoutMs: 25_000,
    api: 'Open-Meteo forecast',
  })
  if (!Array.isArray(payload)) throw new Error('Réponse Open-Meteo inattendue')
  if (payload.length !== cells) throw new Error('Grille météo incomplète')

  const times = (payload[0].hourly.time ?? []).map(String)
  const steps = times.length
  if (steps === 0) throw new Error('Aucune échéance renvoyée par Open-Meteo')

  const values = {} as Record<GridVariable, Float32Array>
  for (const variable of GRID_VARIABLES) values[variable] = new Float32Array(steps * cells)

  const cellLats = new Float32Array(cells)
  const cellLons = new Float32Array(cells)
  const elevations = new Float32Array(cells)
  let finiteTemperature = 0

  payload.forEach((location, cell) => {
    cellLats[cell] = location.latitude
    cellLons[cell] = location.longitude
    elevations[cell] = location.elevation
    for (const variable of GRID_VARIABLES) {
      const series = location.hourly[variable]
      const target = values[variable]
      for (let t = 0; t < steps; t++) {
        const raw = series ? series[t] : null
        const numeric = raw == null ? Number.NaN : Number(raw)
        if (variable === 'temperature_2m' && Number.isFinite(numeric)) finiteTemperature++
        target[t * cells + cell] = numeric
      }
    }
  })

  if (finiteTemperature === 0) {
    throw new Error('Aucune donnée météo disponible pour cette zone : hors couverture d’Open-Meteo.')
  }

  const fetchedAt = Date.now()
  const meta: GridMeta = {
    band: request.band,
    bandLabel: BAND_LABELS[request.band],
    cols,
    rows,
    cells,
    west: bounds.west,
    east: bounds.east,
    south: bounds.south,
    north: bounds.north,
    stepLon: (bounds.east - bounds.west) / (cols - 1),
    stepLat: (bounds.north - bounds.south) / (rows - 1),
    model: 'best_match (AROME France en priorité)',
    source: 'Open-Meteo',
    fetchedAt,
    forecastDays: FORECAST_DAYS,
    units: payload[0].hourly_units ?? {},
    timeZone: request.timeZone,
  }

  const grid: WeatherGrid = {
    cols,
    rows,
    cells,
    ...bounds,
    times,
    lats: cellLats,
    lons: cellLons,
    elevations,
    values,
    fetchedAt,
    meta,
  }
  writeCache(request.key, grid)
  return grid
}

/**
 * Bilinear sample of a gridded variable at any coordinate (used by the wind particle engine
 * and for value probes). Returns NaN outside of the sampled grid.
 */
export function sampleGrid(
  grid: WeatherGrid,
  variable: GridVariable,
  timeIndex: number,
  lng: number,
  lat: number,
): number {
  const { cols, rows, cells, times } = grid
  const safeTime = Math.max(0, Math.min(times.length - 1, timeIndex))
  const u = ((lng - grid.west) / (grid.east - grid.west)) * (cols - 1)
  const v = ((grid.north - lat) / (grid.north - grid.south)) * (rows - 1)
  if (u < 0 || v < 0 || u > cols - 1 || v > rows - 1) return Number.NaN
  const c0 = Math.min(cols - 1, Math.floor(u))
  const r0 = Math.min(rows - 1, Math.floor(v))
  const c1 = Math.min(cols - 1, c0 + 1)
  const r1 = Math.min(rows - 1, r0 + 1)
  const fx = u - c0
  const fy = v - r0
  const base = safeTime * cells
  const data = grid.values[variable]
  const v00 = data[base + r0 * cols + c0]
  const v10 = data[base + r0 * cols + c1]
  const v01 = data[base + r1 * cols + c0]
  const v11 = data[base + r1 * cols + c1]
  if (!Number.isFinite(v00) || !Number.isFinite(v10) || !Number.isFinite(v01) || !Number.isFinite(v11)) {
    return Number.NaN
  }
  const top = v00 + (v10 - v00) * fx
  const bottom = v01 + (v11 - v01) * fx
  return top + (bottom - top) * fy
}
