export type QualityMode = 'performance' | 'realistic' | 'scientific'

export interface AtmosphereSettings {
  enabled: boolean
  /** Multiplier of the sky/ground atmosphere light intensity (default 1). */
  intensity: number
  /** Rayleigh/Mie scattering multiplier: visual haze and sky gradient density (default 1). */
  haze: number
  /** Sky hue shift (-0.5 to +0.5, default 0). */
  hue: number
  /** Ground-atmosphere brightness at the horizon (default 1). */
  horizon: number
}

export interface LightingSettings {
  /** Solar light multiplier (default 1). */
  sunIntensity: number
  /** Lunar light multiplier (0 to 2, default 1). */
  moonIntensity: number
  /** Ambient / diffuse lighting multiplier (default 1). */
  ambient: number
  /** Day/night contrast multiplier (0.4 flat to 2 harsh, default 1). */
  contrast: number
  /** Native Cesium terrain shadow maps (relief casts shadows toward the anti-solar direction). */
  shadows: boolean
}

export interface CloudSettings {
  /** Size of the cloud shapes (default 1). */
  scale: number
  /** Opacity multiplier (default 1). */
  density: number
  /**
   * Indicative drift speed (0 to 1). Clouds follow the mean 10 m wind of the zone: a visual
   * approximation, not a measured cloud motion.
   */
  drift: number
}

export interface ImmersionSettings {
  terrainEnabled: boolean
  sunEnabled: boolean
  moonEnabled: boolean
  moonLightEnabled: boolean
  autoRotate: boolean
  /** Rotation speed multiplier (0.1 to 2). */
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

interface Quality {
  label: string
  hint: string
  /** Error tolerated by Cesium before it loads finer terrain tiles, in pixels. */
  screenSpaceError: number
  cloudDensity: number
  /** Sheets stacked to give each cloud level its thickness. */
  cloudSheets: number
}

export const QUALITIES: Record<QualityMode, Quality> = {
  performance: {
    label: 'Rapide',
    hint: 'Relief moins détaillé et nuages allégés, pour les machines modestes.',
    screenSpaceError: 6,
    cloudDensity: 0.8,
    cloudSheets: 1,
  },
  realistic: {
    label: 'Équilibrée',
    hint: 'Bon compromis entre le détail et la fluidité.',
    screenSpaceError: 4,
    cloudDensity: 1,
    cloudSheets: 3,
  },
  scientific: {
    label: 'Fine',
    hint: 'Relief le plus détaillé et nuages pleins. Demande une bonne carte graphique.',
    screenSpaceError: 2,
    cloudDensity: 1.15,
    cloudSheets: 6,
  },
}

export const EXAGGERATION_MIN = 0.5
export const EXAGGERATION_MAX = 5
export const EXAGGERATION_STEP = 0.25
export const EXAGGERATION_DEFAULT = 1.5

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

export const TERRAIN_CREDIT =
  'Vantor, Airbus DS, USGS, NGA, NASA, CGIAR, GEBCO, N Robinson, NCEAS, NLS, OS, NMA, Geodatastyrelsen and the GIS User Community'

/** Folder of the static files Cesium loads at run time (workers, textures, star map). */
export const CESIUM_BASE_URL = '/cesium'
