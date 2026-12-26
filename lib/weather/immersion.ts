export type QualityMode = 'performance' | 'realistic' | 'scientific'

export interface AtmosphereSettings {
  enabled: boolean
  /** Multiplier of the sky/ground atmosphere light intensity (default 1). */
  intensity: number
  /** Rayleigh/Mie scattering multiplier: visual haze and sky gradient density (default 1). */
  haze: number
  /** Sky hue shift (−0.5 → +0.5, default 0). */
  hue: number
  /** Ground-atmosphere brightness at the horizon (default 1). */
  horizon: number
}

export interface LightingSettings {
  /** Solar light multiplier (default 1). */
  sunIntensity: number
  /** Lunar light multiplier (0 → 2, default 1). */
  moonIntensity: number
  /** Ambient / diffuse lighting multiplier (default 1). */
  ambient: number
  /** Day/night contrast multiplier (0.4 flat night → 2 harsh, default 1). */
  contrast: number
  /** Native Cesium terrain shadow maps (relief casts shadows toward the anti-solar direction). */
  shadows: boolean
}

export interface CloudSettings {
  /** Visual size multiplier of the 3D cloud volumes (default 1). */
  scale: number
  /** Visual density multiplier (alpha/threshold, default 1). */
  density: number
  /**
   * Indicative drift speed (0 → 1). When > 0 the cloud puffs drift with the 10 m wind of the
   * weather grid. This is a visual approximation, not a measured cloud-motion speed.
   */
  drift: number
}

export interface ImmersionSettings {
  terrainEnabled: boolean
  sunEnabled: boolean
  moonEnabled: boolean
  moonLightEnabled: boolean
  autoRotate: boolean
  /** Rotation speed multiplier (0.1 → 2). */
  rotationSpeed: number
  atmosphere: AtmosphereSettings
  lighting: LightingSettings
  clouds: CloudSettings
  quality: QualityMode
}

export const DEFAULT_ATMOSPHERE: AtmosphereSettings = {
  enabled: true,
  intensity: 1,
  haze: 1,
  hue: 0,
  horizon: 1,
}

export const DEFAULT_LIGHTING: LightingSettings = {
  sunIntensity: 1,
  moonIntensity: 1,
  ambient: 1,
  contrast: 1,
  shadows: false,
}

export const DEFAULT_CLOUDS: CloudSettings = {
  scale: 1,
  density: 1,
  drift: 0,
}

export const DEFAULT_IMMERSION: ImmersionSettings = {
  terrainEnabled: true,
  sunEnabled: true,
  moonEnabled: true,
  moonLightEnabled: true,
  autoRotate: false,
  rotationSpeed: 0.4,
  atmosphere: DEFAULT_ATMOSPHERE,
  lighting: DEFAULT_LIGHTING,
  clouds: DEFAULT_CLOUDS,
  quality: 'realistic',
}

export const QUALITY_LABELS: Record<QualityMode, string> = {
  performance: 'Performance',
  realistic: 'Réaliste',
  scientific: 'Scientifique',
}

export const QUALITY_HINTS: Record<QualityMode, string> = {
  performance: 'Terrain moins détaillé (SSE 6), nuages allégés',
  realistic: 'Équilibre qualité / fluidité (SSE 4)',
  scientific: 'Terrain très détaillé (SSE 2), nuages pleins',
}

export const EXAGGERATION_MIN = 0.5
export const EXAGGERATION_MAX = 5
export const EXAGGERATION_STEP = 0.25
export const EXAGGERATION_DEFAULT = 1.5
export const EXAGGERATION_PRESETS = [0.5, 1, 1.5, 2, 3, 5]

/**
 * Schematic altitudes of the three cloud layers used for the 3D cloud volumes.
 * Open-Meteo reports cloud cover by band, not a measured cloud-base altitude:
 * these heights are display conventions, never observations.
 */
export const CLOUD_LEVEL_ALTITUDES = {
  low: 1400,
  mid: 4800,
  high: 9000,
} as const

export const ARCGIS_TERRAIN_URL =
  'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer'

export const ARCGIS_TERRAIN_CREDIT =
  'Sources : Vantor, Airbus DS, USGS, NGA, NASA, CGIAR, GEBCO, N Robinson, NCEAS, NLS, OS, NMA, Geodatastyrelsen and the GIS User Community'

export const CESIUM_BASE_URL = '/cesium'

/** Approximate Cesium camera altitude for a MapLibre zoom level (metres above the ellipsoid). */
export function altitudeForZoom(zoom: number): number {
  const altitude = 40_000_000 / Math.pow(2, zoom)
  return Math.max(30_000, Math.min(24_000_000, altitude))
}
