import type { GridVariable } from '@/shared/forecast'
import type { Theme } from '@/shared/theme'
import { STATUS_COLORS, VIGILANCE_COLORS } from './chart-colors'

export type LayerId =
  | 'vigilance'
  | 'temperature'
  | 'wind'
  | 'wind-particles'
  | 'gusts'
  | 'clouds-low'
  | 'clouds-mid'
  | 'clouds-high'
  | 'rain'
  | 'snow'
  | 'storm-risk'
  | 'lightning'
  | 'visibility'
  | 'humidity'
  | 'pressure'
  | 'freezing-level'
  | 'waves'
  | 'air-quality'
  | 'uv'
  | 'pollen'

export interface ColorStop {
  value: number
  rgba: [number, number, number, number]
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function stop(value: number, hex: string, alpha = 1): ColorStop {
  return { value, rgba: [...hexToRgb(hex), alpha] }
}

/**
 * Each kind of layer is drawn its own way, so that several can be read one on top of the other:
 * only the temperature fills the map with colours.
 */
export type LayerDrawing =
  | 'fill'
  | 'clouds'
  | 'dots'
  | 'streaks'
  | 'flakes'
  | 'chevrons'
  | 'crests'
  | 'mist'
  | 'bolts'
  | 'hexagons'
  | 'suns'
  | 'flowers'
  | 'zones'
  | 'isolines'
  | 'arrows'
  | 'trails'

/** What a layer shows and how. Its name and its explanation are in the texts of each language. */
export interface LayerDef {
  id: LayerId
  drawing: LayerDrawing
  /** Null for what is not a forecast. The layers of wind follow the chosen height: see `variableOf`. */
  variable: GridVariable | null
  /** Null for a number of events in the hour, which is written in words. Empty for an index. */
  unit: string | null
  /** How much of the data makes one `unit`, when the data is in another one. */
  perUnit?: number
  digits: number
  /** From this value in `unit`, no decimal. */
  wholeFrom?: number
  /** The value is a step of a scale, which has a name. */
  named?: boolean
  domain: [number, number]
  ticks: number[]
  /** Nothing on land. */
  seaOnly?: boolean
  /** Dashed lines, to tell two layers of lines apart. */
  dashed?: boolean
  /** Outline of the symbols, when the usual white one would not show them. */
  edge?: string
  stops: ColorStop[]
  defaultVisible: boolean
  defaultOpacity: number
}

export interface LayerState {
  id: LayerId
  visible: boolean
  opacity: number
}

/** Thermal scale for surface air (-12 to 36 °C): indigo nights to deep red afternoons. */
const TEMPERATURE_STOPS: ColorStop[] = [
  stop(-12, '#3b3187'),
  stop(-8, '#3d52b5'),
  stop(-4, '#3d7fd1'),
  stop(0, '#52b3de'),
  stop(4, '#6fc9bd'),
  stop(8, '#8fd27f'),
  stop(12, '#e8d268'),
  stop(17, '#f3ab48'),
  stop(22, '#ee7f3c'),
  stop(28, '#dc4d38'),
  stop(36, '#8f2230'),
]

/** Outline of the symbols of the legend: on the map, clouds are volumes and take their colour from the sun. */
const CLOUD_STOPS: ColorStop[] = [stop(0, '#8595a8'), stop(100, '#8595a8')]

const RAIN_STOPS: ColorStop[] = [stop(0, '#2563eb'), stop(2, '#4338ca'), stop(4, '#7e22ce'), stop(8, '#be185d')]

const SNOW_STOPS: ColorStop[] = [stop(0, '#3a6ea8'), stop(4, '#173a6b')]

const PRESSURE_STOPS: ColorStop[] = [stop(960, '#5b2a6e'), stop(1050, '#5b2a6e')]

const HUMIDITY_STOPS: ColorStop[] = [stop(40, '#2b8a86'), stop(70, '#0f6b72'), stop(100, '#064650')]

const FREEZING_STOPS: ColorStop[] = [stop(0, '#0a4fa3'), stop(5000, '#0a4fa3')]

/** From a gust that shakes the trees to one that uproots them. */
const GUST_STOPS: ColorStop[] = [stop(20, '#d9660b'), stop(60, '#c2230f'), stop(100, '#6b0f3c')]

/** From a calm sea to a storm. Below the blue of the rain, and darker. */
const WAVE_STOPS: ColorStop[] = [stop(0, '#0a8f9c'), stop(2, '#0b6296'), stop(4, '#2b2f86'), stop(8, '#5a0f5e')]

/** The thicker the fog, the darker. */
const VISIBILITY_STOPS: ColorStop[] = [stop(0, '#3f3325'), stop(5000, '#7a6a55'), stop(10_000, '#a89c8a')]

const STORM_STOPS: ColorStop[] = [stop(100, '#9d6bdf'), stop(1500, '#6d28d9'), stop(3000, '#3b0a80')]

/** The colours of the steps, as in the analysis of a place, each in the middle of its step. */
function stepStops(theme: Theme) {
  const { good, warning, serious, critical, severe, extreme } = STATUS_COLORS[theme]
  return {
    'air-quality': [
      stop(10, good),
      stop(30, warning),
      stop(50, serious),
      stop(70, critical),
      stop(90, severe),
      stop(110, extreme),
    ],
    uv: [stop(1, good), stop(3.5, warning), stop(6, serious), stop(8.5, critical), stop(11, extreme)],
    pollen: [stop(0.5, good), stop(1.5, warning), stop(2.5, serious), stop(3.5, critical)],
  } satisfies Partial<Record<LayerId, ColorStop[]>>
}

const STEP_STOPS = stepStops('light')

const LIGHTNING_STOPS: ColorStop[] = [stop(1, '#ffe14d'), stop(40, '#ffb300')]

/** Ink, not colours: the wind stays readable on any temperature. */
const WIND_STOPS: ColorStop[] = [stop(0, '#76818f'), stop(20, '#465160'), stop(50, '#1f2733'), stop(90, '#05070a')]

export const LAYERS: Record<LayerId, LayerDef> = {
  vigilance: {
    id: 'vigilance',
    drawing: 'zones',
    variable: null,
    unit: '',
    digits: 0,
    domain: [3, 4],
    ticks: [],
    stops: [stop(3, VIGILANCE_COLORS[3]), stop(4, VIGILANCE_COLORS[4])],
    defaultVisible: true,
    defaultOpacity: 0.85,
  },
  temperature: {
    id: 'temperature',
    drawing: 'fill',
    variable: 'temperature_2m',
    unit: '°C',
    digits: 1,
    domain: [-12, 36],
    ticks: [-10, 0, 10, 20, 30],
    stops: TEMPERATURE_STOPS,
    defaultVisible: true,
    defaultOpacity: 0.76,
  },
  wind: {
    id: 'wind',
    drawing: 'arrows',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    digits: 0,
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.95,
  },
  gusts: {
    id: 'gusts',
    drawing: 'chevrons',
    variable: 'wind_gusts_10m',
    unit: 'km/h',
    digits: 0,
    domain: [0, 120],
    ticks: [0, 30, 60, 90, 120],
    stops: GUST_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  'wind-particles': {
    id: 'wind-particles',
    drawing: 'trails',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    digits: 0,
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    defaultVisible: true,
    defaultOpacity: 0.9,
  },
  'clouds-high': {
    id: 'clouds-high',
    drawing: 'clouds',
    variable: 'cloud_cover_high',
    unit: '%',
    digits: 0,
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    defaultVisible: true,
    defaultOpacity: 0.95,
  },
  'clouds-mid': {
    id: 'clouds-mid',
    drawing: 'clouds',
    variable: 'cloud_cover_mid',
    unit: '%',
    digits: 0,
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    defaultVisible: true,
    defaultOpacity: 0.95,
  },
  'clouds-low': {
    id: 'clouds-low',
    drawing: 'clouds',
    variable: 'cloud_cover_low',
    unit: '%',
    digits: 0,
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    defaultVisible: true,
    defaultOpacity: 0.95,
  },
  rain: {
    id: 'rain',
    drawing: 'streaks',
    variable: 'precipitation',
    unit: 'mm/h',
    digits: 1,
    domain: [0, 8],
    ticks: [0, 2, 4, 6, 8],
    stops: RAIN_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.85,
  },
  snow: {
    id: 'snow',
    drawing: 'flakes',
    variable: 'snowfall',
    unit: 'cm/h',
    digits: 1,
    domain: [0, 4],
    ticks: [0, 1, 2, 3, 4],
    stops: SNOW_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  'storm-risk': {
    id: 'storm-risk',
    drawing: 'bolts',
    variable: 'cape',
    unit: 'J/kg',
    digits: 0,
    domain: [0, 3000],
    ticks: [0, 1000, 2000, 3000],
    stops: STORM_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  lightning: {
    id: 'lightning',
    drawing: 'bolts',
    variable: null,
    unit: null,
    digits: 0,
    domain: [0, 40],
    ticks: [0, 10, 20, 30, 40],
    stops: LIGHTNING_STOPS,
    edge: '#3a2500',
    defaultVisible: false,
    defaultOpacity: 1,
  },
  visibility: {
    id: 'visibility',
    drawing: 'mist',
    variable: 'visibility',
    unit: 'km',
    perUnit: 1000,
    digits: 1,
    wholeFrom: 10,
    domain: [0, 10_000],
    ticks: [0, 2000, 4000, 6000, 8000, 10_000],
    stops: VISIBILITY_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  'freezing-level': {
    id: 'freezing-level',
    drawing: 'isolines',
    dashed: true,
    variable: 'freezing_level_height',
    unit: 'm',
    digits: 0,
    domain: [0, 5000],
    ticks: [],
    stops: FREEZING_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  pressure: {
    id: 'pressure',
    drawing: 'isolines',
    variable: 'pressure_msl',
    unit: 'hPa',
    digits: 0,
    domain: [960, 1050],
    ticks: [],
    stops: PRESSURE_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.85,
  },
  humidity: {
    id: 'humidity',
    drawing: 'dots',
    variable: 'relative_humidity_2m',
    unit: '%',
    digits: 0,
    domain: [40, 100],
    ticks: [40, 60, 80, 100],
    stops: HUMIDITY_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.8,
  },
  waves: {
    id: 'waves',
    drawing: 'crests',
    variable: 'wave_height',
    seaOnly: true,
    unit: 'm',
    digits: 1,
    domain: [0, 8],
    ticks: [0, 2, 4, 6, 8],
    stops: WAVE_STOPS,
    defaultVisible: false,
    defaultOpacity: 0.95,
  },
  'air-quality': {
    id: 'air-quality',
    drawing: 'hexagons',
    variable: 'european_aqi',
    unit: '',
    digits: 0,
    domain: [0, 120],
    ticks: [0, 20, 40, 60, 80, 100],
    stops: STEP_STOPS['air-quality'],
    defaultVisible: false,
    defaultOpacity: 0.9,
  },
  uv: {
    id: 'uv',
    drawing: 'suns',
    variable: 'uv_index',
    unit: '',
    digits: 1,
    domain: [0, 12],
    ticks: [0, 2, 5, 7, 10],
    stops: STEP_STOPS.uv,
    defaultVisible: false,
    defaultOpacity: 0.95,
  },
  pollen: {
    id: 'pollen',
    drawing: 'flowers',
    variable: 'pollen_level',
    unit: '',
    digits: 0,
    named: true,
    domain: [0, 4],
    ticks: [0.5, 1.5, 2.5, 3.5],
    stops: STEP_STOPS.pollen,
    defaultVisible: false,
    defaultOpacity: 0.95,
  },
}

const LIGHT_WIND_STOPS: ColorStop[] = [stop(0, '#949eac'), stop(20, '#bcc5d1'), stop(50, '#e4e9f0'), stop(90, '#ffffff')]

/** On a dark map, what was dark becomes light. The colours that already stand out stay the same. */
const DARK_STOPS: Partial<Record<LayerId, ColorStop[]>> = {
  ...stepStops('dark'),
  wind: LIGHT_WIND_STOPS,
  'wind-particles': LIGHT_WIND_STOPS,
  gusts: [stop(20, '#ffb066'), stop(60, '#ff7a5c'), stop(100, '#ff5c9a')],
  waves: [stop(0, '#5fe0dc'), stop(2, '#7fd0ff'), stop(4, '#b3b8ff'), stop(8, '#f0a8ff')],
  rain: [stop(0, '#6fb0ff'), stop(2, '#96a0ff'), stop(4, '#c78bff'), stop(8, '#ff7fb8')],
  snow: [stop(0, '#b4d8f7'), stop(4, '#ffffff')],
  pressure: [stop(960, '#e0bdf0'), stop(1050, '#e0bdf0')],
  'freezing-level': [stop(0, '#8fc6ff'), stop(5000, '#8fc6ff')],
  humidity: [stop(40, '#58aeaa'), stop(70, '#8bd8d4'), stop(100, '#ccfbf7')],
  // The thicker the fog, the lighter.
  visibility: [stop(0, '#f6ecdc'), stop(5000, '#bcae98'), stop(10_000, '#8d8170')],
  'storm-risk': [stop(100, '#a78bda'), stop(1500, '#bd93ff'), stop(3000, '#e7d5ff')],
}
const DARK_EDGE = 'rgba(20, 21, 25, 0.8)'

const DARK_LAYERS = Object.fromEntries(
  Object.entries(LAYERS).map(([id, def]) => [
    id,
    { ...def, stops: DARK_STOPS[def.id] ?? def.stops, edge: def.edge ?? DARK_EDGE },
  ]),
) as Record<LayerId, LayerDef>

/** The layers with their colours for a theme: those of the map, of the legend and of the list. */
export const layersIn = (theme: Theme) => (theme === 'dark' ? DARK_LAYERS : LAYERS)

/**
 * The layers by theme, in the order of the first visit: the top of the stack first. The families can be moved, and the
 * layers inside them, but a layer never changes family. Each layer has one.
 */
export const FAMILIES = {
  atmosphere: ['wind-particles', 'wind', 'gusts', 'pressure', 'freezing-level'],
  sea: ['waves'],
  storms: ['lightning', 'storm-risk'],
  environment: ['uv', 'pollen', 'air-quality', 'vigilance'],
  clouds: ['clouds-high', 'clouds-mid', 'clouds-low', 'visibility'],
  precipitation: ['rain', 'snow'],
  temperature: ['humidity', 'temperature'],
} as const satisfies Record<string, LayerId[]>

export type FamilyId = keyof typeof FAMILIES

/** Order of the first visit, top of the stack first. */
export const STACK_ORDER: LayerId[] = Object.values(FAMILIES).flat()

/** Heights at which the wind can be shown. Above 10 m they are pressure levels: the altitude is a round value. */
export const WIND_HEIGHTS = ['10m', '925hPa', '850hPa', '700hPa', '500hPa', '300hPa'] as const

export type WindHeight = (typeof WIND_HEIGHTS)[number]

export const isWind = (id: LayerId) => id === 'wind' || id === 'wind-particles'

/** Variable of the forecast that a layer shows. */
export function variableOf(id: LayerId, windHeight: WindHeight): GridVariable | null {
  return isWind(id) ? `wind_speed_${windHeight}` : LAYERS[id].variable
}

/** The globe only draws clouds, as volumes. */
export const GLOBE_LAYER_IDS: LayerId[] = ['clouds-high', 'clouds-mid', 'clouds-low']

/** Layers drawn as one image stretched over the map. */
export const IMAGE_LAYER_IDS = STACK_ORDER.filter(
  (id) => !['clouds', 'arrows', 'trails', 'zones'].includes(LAYERS[id].drawing),
)

export function defaultLayers(): LayerState[] {
  return STACK_ORDER.map((id) => ({
    id,
    visible: LAYERS[id].defaultVisible,
    opacity: LAYERS[id].defaultOpacity,
  }))
}

export interface WindAnimationState {
  /** Visual speed multiplier (0.3 to 2.5). */
  speed: number
  /** Particle density multiplier (0.25 to 1.5). */
  density: number
}

export const DEFAULT_WIND_ANIMATION: WindAnimationState = { speed: 1, density: 0.75 }

/** Upper-air thermal scale for the vertical section (-55 to 15 °C). */
export const ALTITUDE_TEMPERATURE = {
  domain: [-55, 15] as [number, number],
  ticks: [-50, -40, -30, -20, -10, 0, 10],
  stops: [
    stop(-55, '#241f52'),
    stop(-45, '#35318f'),
    stop(-35, '#3d4fc0'),
    stop(-25, '#3f74d6'),
    stop(-15, '#49a5df'),
    stop(-5, '#63c9c9'),
    stop(5, '#a6db93'),
    stop(15, '#f2d873'),
  ] as ColorStop[],
}
