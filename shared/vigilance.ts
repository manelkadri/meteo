import type { LanguageId } from './language'

/** Official weather warnings: what `backend/` returns. */

/** The nine of Météo-France, in its order: it numbers them from 1. */
export const FRENCH_HAZARDS = ['wind', 'rain', 'storm', 'flood', 'snow', 'heat', 'cold', 'avalanche', 'waves'] as const

/** The other countries also warn of these. */
export const HAZARDS = [
  ...FRENCH_HAZARDS,
  'cyclone',
  'tornado',
  'tsunami',
  'landslide',
  'fire',
  'dust',
  'fog',
  'air',
  'dryness',
  'road',
  'other',
] as const

export type Hazard = (typeof HAZARDS)[number]

/** Yellow, orange, red. Anything lower is not a warning, and is left out. */
export type VigilanceLevel = 2 | 3 | 4

/** Mainland France and Corsica, from Météo-France. */
export interface Vigilance {
  issuedAt: number
  /** Period that the bulletin covers: until the evening of the next day. */
  from: number
  to: number
  /** Summary written by Météo-France, in French. It gives the name of the storm, if there is one. */
  summary: string[]
  warnings: FrenchWarning[]
}

export interface FrenchWarning {
  /** Code of the department, such as "33" or "2A". Its coast is included. */
  department: string
  hazard: Hazard
  level: VigilanceLevel
  /** Instants in epoch milliseconds. */
  from: number
  to: number
}

/** The other countries, from the World Meteorological Organization, which gathers the warnings of their services. */
export interface WorldWarnings {
  /** When the server read them. */
  readAt: number
  /** Countries that share their warnings, by ISO code. Nothing can be said of the others. */
  services: Record<string, WeatherService>
  /** Outlines, simplified. Several warnings can have the same one. */
  zones: GeoJSON.Position[][][][]
  warnings: WorldWarning[]
}

export interface WeatherService {
  /** In each language of the interface, or else in the nearest one that the service gives. Null when it is not known. */
  name: Record<LanguageId, string> | null
  link: string | null
}

export interface WorldWarning {
  /** ISO code, such as "ES". */
  country: string
  hazard: Hazard
  /** Words of the service, when the hazard is none of the known ones. */
  title?: string
  level: VigilanceLevel
  from: number
  /** Null when the service does not say. */
  to: number | null
  /** Names given by the service, in its language. */
  areas: string[]
  /** True when the list of names was too long to be sent whole. */
  cut?: true
  /** Positions in `zones`. Empty when the service gives no outline. */
  zones: number[]
}

/** The yellow ones are many, and only asked for the analysis of a place. */
export const WORLD_LEVELS = ['alerts', 'yellow'] as const

export type WorldLevels = (typeof WORLD_LEVELS)[number]
