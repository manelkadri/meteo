import type { GridVariable } from '@/shared/forecast'
import { formatNumber, formatQuantity } from './format'

export type LayerId =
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
  | 'mist'
  | 'bolts'
  | 'isolines'
  | 'arrows'
  | 'trails'

export interface LayerDef {
  id: LayerId
  name: string
  drawing: LayerDrawing
  /** Null for what is only observed. The layers of wind follow the chosen height: see `variableOf`. */
  variable: GridVariable | null
  unit: string
  domain: [number, number]
  ticks: number[]
  /** Writes a graduation in `unit`, when the data is in another one. */
  formatTick?: (value: number) => string
  /** Dashed lines, to tell two layers of lines apart. */
  dashed?: boolean
  /** Outline of the symbols, when the usual white one would not show them on a light map. */
  edge?: string
  stops: ColorStop[]
  format: (value: number) => string
  defaultVisible: boolean
  defaultOpacity: number
  summary: string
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

/** The thicker the fog, the darker. */
const VISIBILITY_STOPS: ColorStop[] = [stop(0, '#3f3325'), stop(5000, '#7a6a55'), stop(10_000, '#a89c8a')]

const STORM_STOPS: ColorStop[] = [stop(100, '#9d6bdf'), stop(1500, '#6d28d9'), stop(3000, '#3b0a80')]

const LIGHTNING_STOPS: ColorStop[] = [stop(1, '#ffe14d'), stop(40, '#ffb300')]

/** Ink, not colours: the wind stays readable on any temperature. */
export const WIND_STOPS: ColorStop[] = [stop(0, '#76818f'), stop(20, '#465160'), stop(50, '#1f2733'), stop(90, '#05070a')]

export const LAYERS: Record<LayerId, LayerDef> = {
  temperature: {
    id: 'temperature',
    name: 'Température',
    drawing: 'fill',
    variable: 'temperature_2m',
    unit: '°C',
    domain: [-12, 36],
    ticks: [-10, 0, 10, 20, 30],
    stops: TEMPERATURE_STOPS,
    format: (v) => `${formatNumber(v, 1)} °C`,
    defaultVisible: true,
    defaultOpacity: 0.76,
    summary: 'Température de l’air à 2 m du sol, interpolée entre les points de la grille.',
  },
  wind: {
    id: 'wind',
    name: 'Vent',
    drawing: 'arrows',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    format: (v) => `${formatNumber(v, 0)} km/h`,
    defaultVisible: false,
    defaultOpacity: 0.95,
    summary: 'Vitesse et direction du vent. La flèche pointe là où il va, plus grande et plus foncée s’il est fort.',
  },
  gusts: {
    id: 'gusts',
    name: 'Rafales',
    drawing: 'chevrons',
    variable: 'wind_gusts_10m',
    unit: 'km/h',
    domain: [0, 120],
    ticks: [0, 30, 60, 90, 120],
    stops: GUST_STOPS,
    format: (v) => `${formatNumber(v, 0)} km/h`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Coup de vent le plus fort de l’heure, à 10 m du sol. Les chevrons grandissent avec lui, de l’orange au violet.',
  },
  'wind-particles': {
    id: 'wind-particles',
    name: 'Vent animé',
    drawing: 'trails',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    format: (v) => `${formatNumber(v, 0)} km/h`,
    defaultVisible: true,
    defaultOpacity: 0.9,
    summary: 'Lignes qui avancent avec le vent, plus épaisses et plus foncées quand il est fort.',
  },
  'clouds-high': {
    id: 'clouds-high',
    name: 'Nuages hauts',
    drawing: 'clouds',
    variable: 'cloud_cover_high',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    format: (v) => `${formatNumber(v, 0)} %`,
    defaultVisible: true,
    defaultOpacity: 0.95,
    summary: 'Cirrus, au-dessus de 8 km. Vus par satellite jusqu’à maintenant, dessinés d’après la prévision ensuite.',
  },
  'clouds-mid': {
    id: 'clouds-mid',
    name: 'Nuages moyens',
    drawing: 'clouds',
    variable: 'cloud_cover_mid',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    format: (v) => `${formatNumber(v, 0)} %`,
    defaultVisible: true,
    defaultOpacity: 0.95,
    summary: 'Altocumulus et altostratus, entre 3 et 8 km. Le satellite ne montre que ceux que rien ne cache au-dessus.',
  },
  'clouds-low': {
    id: 'clouds-low',
    name: 'Nuages bas',
    drawing: 'clouds',
    variable: 'cloud_cover_low',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUD_STOPS,
    format: (v) => `${formatNumber(v, 0)} %`,
    defaultVisible: true,
    defaultOpacity: 0.95,
    summary: 'Stratus, cumulus et brouillard, sous 3 km. Le satellite ne montre que ceux que rien ne cache au-dessus.',
  },
  rain: {
    id: 'rain',
    name: 'Pluie',
    drawing: 'streaks',
    variable: 'precipitation',
    unit: 'mm/h',
    domain: [0, 8],
    ticks: [0, 2, 4, 6, 8],
    stops: RAIN_STOPS,
    format: (v) => `${formatNumber(v, 1)} mm/h`,
    defaultVisible: false,
    defaultOpacity: 0.85,
    summary: 'Eau tombée dans l’heure, y compris la neige une fois fondue. Les traits grandissent avec l’intensité, du bleu au rose.',
  },
  snow: {
    id: 'snow',
    name: 'Neige',
    drawing: 'flakes',
    variable: 'snowfall',
    unit: 'cm/h',
    domain: [0, 4],
    ticks: [0, 1, 2, 3, 4],
    stops: SNOW_STOPS,
    format: (v) => `${formatNumber(v, 1)} cm/h`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Neige fraîche tombée dans l’heure. Les flocons grandissent avec elle. L’épaisseur au sol est dans l’analyse d’un lieu.',
  },
  'storm-risk': {
    id: 'storm-risk',
    name: 'Risque d’orage',
    drawing: 'bolts',
    variable: 'cape',
    unit: 'J/kg',
    domain: [0, 3000],
    ticks: [0, 1000, 2000, 3000],
    stops: STORM_STOPS,
    format: (v) => `${formatNumber(v, 0)} J/kg`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary:
      'Énergie que l’air peut donner à un orage (CAPE). Faible sous 500 J/kg, forte au-delà de 1500. Il faut aussi un déclencheur : c’est un risque, pas un orage annoncé.',
  },
  lightning: {
    id: 'lightning',
    name: 'Éclairs',
    drawing: 'bolts',
    variable: null,
    unit: 'par heure',
    domain: [0, 40],
    ticks: [0, 10, 20, 30, 40],
    stops: LIGHTNING_STOPS,
    edge: '#3a2500',
    format: (v) => `${formatNumber(v, 0)} par heure`,
    defaultVisible: false,
    defaultOpacity: 1,
    summary: 'Éclairs vus par le satellite Meteosat dans l’heure qui précède, de jour comme de nuit. Le symbole grandit avec leur nombre.',
  },
  visibility: {
    id: 'visibility',
    name: 'Visibilité',
    drawing: 'mist',
    variable: 'visibility',
    unit: 'km',
    domain: [0, 10_000],
    ticks: [0, 2000, 4000, 6000, 8000, 10_000],
    formatTick: (v) => formatNumber(v / 1000),
    stops: VISIBILITY_STOPS,
    format: (v) => formatQuantity(v / 1000, 'km', v < 10_000 ? 1 : 0),
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Distance jusqu’où l’on voit. Le signe du brouillard grandit quand elle baisse, et disparaît au-delà de 10 km.',
  },
  'freezing-level': {
    id: 'freezing-level',
    name: 'Altitude du 0 °C',
    drawing: 'isolines',
    dashed: true,
    variable: 'freezing_level_height',
    unit: 'm',
    domain: [0, 5000],
    ticks: [],
    stops: FREEZING_STOPS,
    format: (v) => `${formatNumber(v, 0)} m`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Hauteur à partir de laquelle il gèle, écrite en mètres sur chaque ligne. La neige tient d’habitude quelques centaines de mètres plus bas.',
  },
  pressure: {
    id: 'pressure',
    name: 'Pression',
    drawing: 'isolines',
    variable: 'pressure_msl',
    unit: 'hPa',
    domain: [960, 1050],
    ticks: [],
    stops: PRESSURE_STOPS,
    format: (v) => `${formatNumber(v, 0)} hPa`,
    defaultVisible: false,
    defaultOpacity: 0.85,
    summary: 'Lignes d’égale pression, ramenée au niveau de la mer. Le vent les suit à peu près, et souffle fort là où elles se serrent.',
  },
  humidity: {
    id: 'humidity',
    name: 'Humidité',
    drawing: 'dots',
    variable: 'relative_humidity_2m',
    unit: '%',
    domain: [40, 100],
    ticks: [40, 60, 80, 100],
    stops: HUMIDITY_STOPS,
    format: (v) => `${formatNumber(v, 0)} %`,
    defaultVisible: false,
    defaultOpacity: 0.8,
    summary: 'Humidité relative de l’air à 2 m. Les points grossissent avec elle. Proche de 100 %, rosée et brouillard sont possibles.',
  },
}

/** Display order, top of the stack first. */
export const STACK_ORDER: LayerId[] = [
  'wind-particles',
  'wind',
  'gusts',
  'lightning',
  'storm-risk',
  'pressure',
  'freezing-level',
  'clouds-high',
  'clouds-mid',
  'clouds-low',
  'rain',
  'snow',
  'visibility',
  'humidity',
  'temperature',
]

/** Heights at which the wind can be shown. Above 10 m they are pressure levels: the altitude is a round value. */
export const WIND_HEIGHTS = [
  { id: '10m', name: '10 m du sol' },
  { id: '925hPa', name: '750 m d’altitude' },
  { id: '850hPa', name: '1500 m d’altitude' },
  { id: '700hPa', name: '3000 m d’altitude' },
  { id: '500hPa', name: '5500 m d’altitude' },
  { id: '300hPa', name: '9000 m d’altitude' },
] as const

export type WindHeight = (typeof WIND_HEIGHTS)[number]['id']

export const isWind = (id: LayerId) => id === 'wind' || id === 'wind-particles'

/** Variable of the forecast that a layer shows. */
export function variableOf(id: LayerId, windHeight: WindHeight): GridVariable | null {
  return isWind(id) ? `wind_speed_${windHeight}` : LAYERS[id].variable
}

/** The globe only draws clouds, as volumes. */
export const GLOBE_LAYER_IDS: LayerId[] = ['clouds-high', 'clouds-mid', 'clouds-low']

/** Layers drawn as one image stretched over the map. */
export const IMAGE_LAYER_IDS = STACK_ORDER.filter((id) => !['clouds', 'arrows', 'trails'].includes(LAYERS[id].drawing))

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
