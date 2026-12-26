import type { GridVariable } from './grid'
import { fmt } from './time'

export type LayerId =
  | 'temperature'
  | 'wind'
  | 'wind-particles'
  | 'clouds-low'
  | 'clouds-mid'
  | 'clouds-high'
  | 'rain'
  | 'humidity'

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

export interface LayerDef {
  id: LayerId
  name: string
  caption: string
  family: string
  kind: 'raster' | 'wind' | 'particles'
  variable: GridVariable
  unit: string
  domain: [number, number]
  ticks: number[]
  stops: ColorStop[]
  format: (value: number) => string
  stat: (mean: number) => string
  defaultVisible: boolean
  defaultOpacity: number
  summary: string
}

export interface LayerState {
  id: LayerId
  visible: boolean
  opacity: number
}

/** Thermal scale for surface air (−12 → 36 °C): indigo nights to deep red afternoons. */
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

/** Cloud layers carry their own alpha ramp: denser cover hides more of the map. */
const CLOUDS_LOW_STOPS: ColorStop[] = [
  stop(0, '#f1f7fb', 0),
  stop(15, '#eef5fa', 0.06),
  stop(40, '#eef5fa', 0.26),
  stop(70, '#f0f6fa', 0.56),
  stop(100, '#f2f8fc', 0.84),
]
const CLOUDS_MID_STOPS: ColorStop[] = [
  stop(0, '#f4f7fb', 0),
  stop(15, '#f2f6fb', 0.05),
  stop(40, '#f2f6fb', 0.22),
  stop(70, '#f4f8fc', 0.5),
  stop(100, '#f6fafe', 0.78),
]
const CLOUDS_HIGH_STOPS: ColorStop[] = [
  stop(0, '#e9f3ff', 0),
  stop(15, '#e7f1fd', 0.04),
  stop(40, '#e7f1fd', 0.18),
  stop(70, '#ebf4ff', 0.42),
  stop(100, '#eef6ff', 0.68),
]

const RAIN_STOPS: ColorStop[] = [
  stop(0, '#6fb1ef', 0),
  stop(0.2, '#6fb1ef', 0.5),
  stop(0.8, '#4a93e6', 0.85),
  stop(2, '#3c63cf'),
  stop(4, '#6f3fc4'),
  stop(8, '#d6468f'),
]

const HUMIDITY_STOPS: ColorStop[] = [
  stop(0, '#caa06a'),
  stop(25, '#d9c78f'),
  stop(50, '#a5d3b7'),
  stop(75, '#58b6a9'),
  stop(100, '#1f6f87'),
]

export const WIND_STOPS: ColorStop[] = [
  stop(0, '#4e7f99'),
  stop(15, '#2f9fb5'),
  stop(30, '#e3a93c'),
  stop(50, '#de6a35'),
  stop(75, '#b02e45'),
  stop(90, '#7a1f3d'),
]

export const WIND_COLOR_EXPRESSION = [
  'interpolate',
  ['linear'],
  ['get', 'speed'],
  0,
  '#4e7f99',
  15,
  '#2f9fb5',
  30,
  '#e3a93c',
  50,
  '#de6a35',
  75,
  '#b02e45',
  90,
  '#7a1f3d',
] as const

export const LAYERS: Record<LayerId, LayerDef> = {
  temperature: {
    id: 'temperature',
    name: 'Température',
    caption: 'Air à 2 m',
    family: 'Température',
    kind: 'raster',
    variable: 'temperature_2m',
    unit: '°C',
    domain: [-12, 36],
    ticks: [-10, 0, 10, 20, 30],
    stops: TEMPERATURE_STOPS,
    format: (v) => `${fmt(v, 1)} °C`,
    stat: (m) => `moy. ${fmt(m, 1)} °C`,
    defaultVisible: true,
    defaultOpacity: 0.76,
    summary: 'Température de l’air à 2 m du sol, interpolée sur la grille régionale.',
  },
  wind: {
    id: 'wind',
    name: 'Vent à 10 m',
    caption: 'Flèches · direction du vent',
    family: 'Vent',
    kind: 'wind',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    format: (v) => `${fmt(v, 0)} km/h`,
    stat: (m) => `moy. ${fmt(m, 0)} km/h`,
    defaultVisible: false,
    defaultOpacity: 0.95,
    summary: 'Vitesse et direction du vent à 10 m : la flèche pointe là où le vent va.',
  },
  'wind-particles': {
    id: 'wind-particles',
    name: 'Vent animé',
    caption: 'Particules · 10 m',
    family: 'Vent',
    kind: 'particles',
    variable: 'wind_speed_10m',
    unit: 'km/h',
    domain: [0, 90],
    ticks: [0, 15, 30, 45, 60, 75, 90],
    stops: WIND_STOPS,
    format: (v) => `${fmt(v, 0)} km/h`,
    stat: (m) => `moy. ${fmt(m, 0)} km/h`,
    defaultVisible: true,
    defaultOpacity: 0.9,
    summary:
      'Traînées animées qui suivent le vent réel à 10 m (direction et vitesse) ; vitesse et densité réglables dans le panneau des couches.',
  },
  'clouds-high': {
    id: 'clouds-high',
    name: 'Nuages hauts',
    caption: '8 km et plus',
    family: 'Nuages',
    kind: 'raster',
    variable: 'cloud_cover_high',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUDS_HIGH_STOPS,
    format: (v) => `${fmt(v, 0)} %`,
    stat: (m) => `moy. ${fmt(m, 0)} %`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Couverture nuageuse au-dessus de 8 km (cirrus).',
  },
  'clouds-mid': {
    id: 'clouds-mid',
    name: 'Nuages moyens',
    caption: '3 – 8 km',
    family: 'Nuages',
    kind: 'raster',
    variable: 'cloud_cover_mid',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUDS_MID_STOPS,
    format: (v) => `${fmt(v, 0)} %`,
    stat: (m) => `moy. ${fmt(m, 0)} %`,
    defaultVisible: false,
    defaultOpacity: 0.9,
    summary: 'Couverture nuageuse entre 3 et 8 km (altocumulus, altostratus).',
  },
  'clouds-low': {
    id: 'clouds-low',
    name: 'Nuages bas',
    caption: '0 – 3 km',
    family: 'Nuages',
    kind: 'raster',
    variable: 'cloud_cover_low',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: CLOUDS_LOW_STOPS,
    format: (v) => `${fmt(v, 0)} %`,
    stat: (m) => `moy. ${fmt(m, 0)} %`,
    defaultVisible: true,
    defaultOpacity: 0.58,
    summary: 'Couverture nuageuse sous 3 km (stratus, cumulus) — le plafond bas du brouillard.',
  },
  rain: {
    id: 'rain',
    name: 'Pluie',
    caption: 'Intensité horaire',
    family: 'Précipitations',
    kind: 'raster',
    variable: 'precipitation',
    unit: 'mm/h',
    domain: [0, 8],
    ticks: [0, 2, 4, 6, 8],
    stops: RAIN_STOPS,
    format: (v) => `${fmt(v, 1)} mm/h`,
    stat: (m) => `moy. ${fmt(m, 1)} mm/h`,
    defaultVisible: false,
    defaultOpacity: 0.85,
    summary: 'Pluie attendue sur l’heure, en millimètres par heure.',
  },
  humidity: {
    id: 'humidity',
    name: 'Humidité',
    caption: 'Relative · air à 2 m',
    family: 'Humidité',
    kind: 'raster',
    variable: 'relative_humidity_2m',
    unit: '%',
    domain: [0, 100],
    ticks: [0, 25, 50, 75, 100],
    stops: HUMIDITY_STOPS,
    format: (v) => `${fmt(v, 0)} %`,
    stat: (m) => `moy. ${fmt(m, 0)} %`,
    defaultVisible: false,
    defaultOpacity: 0.8,
    summary: 'Humidité relative de l’air à 2 m : proche de 100 %, la rosée ou le brouillard guettent.',
  },
}

/** Display order, top of the stack first. */
export const STACK_ORDER: LayerId[] = [
  'wind-particles',
  'wind',
  'clouds-high',
  'clouds-mid',
  'clouds-low',
  'rain',
  'humidity',
  'temperature',
]

export const RASTER_LAYER_IDS = STACK_ORDER.filter((id) => LAYERS[id].kind === 'raster')

export function defaultLayers(): LayerState[] {
  return STACK_ORDER.map((id) => ({
    id,
    visible: LAYERS[id].defaultVisible,
    opacity: LAYERS[id].defaultOpacity,
  }))
}

export interface WindAnimationState {
  playing: boolean
  /** Visual speed multiplier (0.3 → 2.5). */
  speed: number
  /** Particle density multiplier (0.25 → 1.5). */
  density: number
}

export const DEFAULT_WIND_ANIMATION: WindAnimationState = { playing: true, speed: 1, density: 0.75 }

/** Upper-air thermal scale for the vertical section (−55 → 15 °C). */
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
