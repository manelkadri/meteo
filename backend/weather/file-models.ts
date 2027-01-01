import 'server-only'
import type { ModelChoice } from '@/shared/forecast'
import type { Cell } from '../files/open-file'

/** Where the open files keep each forecast, and which model answers for what. */

/** A cell of a model, with its centre. */
export interface ModelCell extends Cell {
  lat: number
  lng: number
}

export interface FileModel {
  /** Folder of its files. */
  folder: string
  /** Its name in the API. */
  api: string
  /** Hours from one value to the next. */
  stepHours: number
  /** Values of one cell in one file. The files follow each other since 1970. */
  steps: number
  /** Nearest cell to a place. Null outside the model. */
  cellAt: (lat: number, lng: number) => ModelCell | null
  /** Degrees from one cell to the next. */
  cellSize: number
  /** True when the humidity of the air is only given as a dew point. */
  dewPoint?: true
}

/** Cells at regular latitudes and longitudes, from the south-west. */
function regularGrid(
  south: number,
  west: number,
  step: number,
  rows: number,
  columns: number,
): Pick<FileModel, 'cellAt' | 'cellSize'> {
  const cellAt: FileModel['cellAt'] = (lat, lng) => {
    const row = Math.round((lat - south) / step)
    const column = Math.round((lng - west) / step)
    // A grid that goes round the world starts again after its last column.
    const around = columns * step > 359 ? (column + columns) % columns : column
    const inside = row >= 0 && row < rows && around >= 0 && around < columns
    return inside ? { row, column: around, lat: south + row * step, lng: west + column * step } : null
  }
  return { cellAt, cellSize: step }
}

/** Latitudes of the octahedral grid O1280 between a pole and the equator. */
const HALF_LINES = 1280
const LINE_STEP = 180 / (2 * HALF_LINES + 0.5)
const cellsOfLine = (line: number) => 20 + 4 * Math.min(line, 2 * HALF_LINES - 1 - line)

/** Cells before each line, from the north pole. */
const LINE_STARTS = [0]
for (let line = 0; line < 2 * HALF_LINES; line++) LINE_STARTS.push(LINE_STARTS[line] + cellsOfLine(line))

/** Grid of the European Centre: the closer to a pole, the fewer cells on a line. They are all in a single row. */
const octahedralCellAt: FileModel['cellAt'] = (lat, lng) => {
  const above = Math.max(0, Math.min(2 * HALF_LINES - 2, Math.floor(HALF_LINES - 0.5 - lat / LINE_STEP)))
  const [best] = [above, above + 1]
    .map((line) => {
      const count = cellsOfLine(line)
      const position = Math.round((lng / 360) * count)
      const centre = { lat: (HALF_LINES - line - 0.5) * LINE_STEP, lng: (position / count) * 360 }
      const distance = Math.hypot(centre.lat - lat, centre.lng - lng)
      return { distance, cell: { row: 0, column: LINE_STARTS[line] + ((position + count) % count), ...centre } }
    })
    .sort((a, b) => a.distance - b.distance)
  return best.cell
}

/** Météo-France, 1.3 km, for western Europe and two days. It has neither the pressure nor the upper air. */
const AROME_HD: FileModel = {
  folder: 'meteofrance_arome_france_hd',
  api: 'meteofrance_arome_france_hd',
  stepHours: 1,
  steps: 108,
  ...regularGrid(37.5, -12, 0.01, 1791, 2801),
}
/** The same forecast every 2.5 km, complete. */
const AROME: FileModel = {
  folder: 'meteofrance_arome_france0025',
  api: 'meteofrance_arome_france',
  stepHours: 1,
  steps: 108,
  ...regularGrid(37.5, -12, 0.025, 717, 1121),
}
/** True where Météo-France gives its fine forecast. */
export const isInArome = (lat: number, lng: number) => AROME.cellAt(lat, lng) !== null

/** Météo-France, 11 km, for Europe and four days. */
const ARPEGE_EUROPE: FileModel = {
  folder: 'meteofrance_arpege_europe',
  api: 'meteofrance_arpege_europe',
  stepHours: 1,
  steps: 186,
  ...regularGrid(20, -32, 0.1, 521, 741),
}
const ARPEGE_WORLD: FileModel = {
  folder: 'meteofrance_arpege_world025',
  api: 'meteofrance_arpege_world',
  stepHours: 1,
  steps: 210,
  ...regularGrid(-90, -180, 0.25, 721, 1440),
}
/** European Centre, 9 km, the whole world and more than a week. Without the upper air. */
const ECMWF: FileModel = {
  folder: 'ecmwf_ifs',
  api: 'ecmwf_ifs',
  stepHours: 1,
  steps: 504,
  cellAt: octahedralCellAt,
  cellSize: LINE_STEP,
  dewPoint: true,
}
const ECMWF_25_KM: FileModel = {
  folder: 'ecmwf_ifs025',
  api: 'ecmwf_ifs025',
  stepHours: 3,
  steps: 104,
  ...regularGrid(-90, -180, 0.25, 721, 1440),
}
/** Fifty forecasts of the same model: how many of them see rain gives its probability. */
const ECMWF_ENSEMBLE: FileModel = { ...ECMWF_25_KM, folder: 'ecmwf_ifs025_ensemble' }
/** American service. Only used for what the two others do not publish. */
const GFS: FileModel = {
  folder: 'ncep_gfs025',
  api: 'gfs_global',
  stepHours: 1,
  steps: 481,
  ...regularGrid(-90, -180, 0.25, 721, 1440),
}

const WAVE_GRID = { south: -80, west: -180, step: 1 / 12, rows: 2041, columns: 4320 }
/** Copernicus Marine, from Météo-France: every sea of the world, 8 km, ten days. */
export const WAVES = {
  folder: 'meteofrance_wave',
  api: 'meteofrance_wave',
  stepHours: 3,
  steps: 120,
  ...regularGrid(WAVE_GRID.south, WAVE_GRID.west, WAVE_GRID.step, WAVE_GRID.rows, WAVE_GRID.columns),
  grid: WAVE_GRID,
} satisfies FileModel & { grid: object }

/** Choices of model that the files can answer. The others go through the API. */
export type FileChoice = Extract<ModelChoice, 'best_match' | 'meteofrance_seamless' | 'ecmwf_ifs025'>

export const isFileChoice = (model: ModelChoice): model is FileChoice =>
  model === 'best_match' || model === 'meteofrance_seamless' || model === 'ecmwf_ifs025'

/** Degrees between two points below which the files of 1.3 km are worth their weight, then those of 9 km. */
const NEAR = { aromeHd: 0.15, ecmwf: 0.6 }

/** What only one model publishes. */
const ONLY: Record<string, FileModel> = {
  visibility: ECMWF,
  freezing_level_height: GFS,
  snow_depth: ECMWF,
  precipitation_probability: ECMWF_ENSEMBLE,
}
const NOT_IN_AROME_HD = ['pressure_msl', 'cloud_cover', 'shortwave_radiation']

/**
 * Models that give a variable, the finest first: each one fills the hours and the places that the former does not
 * have. When the points of the map are far from each other, the finest files weigh ten times more for nothing.
 */
export function modelsFor(variable: string, choice: FileChoice, spacing: number): FileModel[] {
  const inUpperAir = variable.endsWith('hPa')
  const only = ONLY[variable]
  const arome = spacing < NEAR.aromeHd && !inUpperAir && !NOT_IN_AROME_HD.includes(variable) ? AROME_HD : AROME
  switch (choice) {
    case 'meteofrance_seamless':
      return only ? [] : [arome, ARPEGE_EUROPE, ARPEGE_WORLD]
    case 'ecmwf_ifs025':
      if (only === ECMWF_ENSEMBLE) return [only]
      return variable === 'visibility' || only === GFS ? [] : [ECMWF_25_KM]
    case 'best_match':
      return only ? [only] : [arome, inUpperAir || spacing > NEAR.ecmwf ? ECMWF_25_KM : ECMWF]
  }
}

/** The same models in the API. The one of 1.3 km gives nearly the same figures as its 2.5 km version, and costs more. */
export const apiModelsFor = (variable: string, spacing: number) =>
  modelsFor(variable, 'best_match', Math.max(spacing, NEAR.aromeHd)).map(({ api }) => api)
