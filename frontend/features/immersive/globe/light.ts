import { estimateMoonlight, type AstronomyInfo } from '@/frontend/domain/astronomy'
import type { AtmosphereSettings, ImmersionSettings } from '@/frontend/domain/immersion'
import type { LngLat } from '@/frontend/domain/topographic-profile'
import type { Globe } from './create-globe'

/** Below this altitude, in degrees, the sun no longer lights the place. */
const SUN_BELOW = -0.5

export function setClock({ library, widget }: Globe, instant: number) {
  widget.clock.currentTime = library.JulianDate.fromDate(new Date(instant))
  widget.scene.requestRender()
}

/**
 * By day the light comes from the real position of the sun. By night, Cesium would leave the
 * place black: the moon, or a faint glow of the sky, takes over.
 */
export function applyLight({ library, widget }: Globe, astronomy: AstronomyInfo, place: LngLat, settings: ImmersionSettings) {
  const { scene } = widget
  const { sunIntensity, moonIntensity, ambient, contrast, shadows } = settings.lighting
  if (scene.sun) scene.sun.show = settings.sunEnabled
  if (scene.moon) scene.moon.show = settings.moonEnabled
  scene.globe.lambertDiffuseMultiplier = ambient

  const moonlight = estimateMoonlight(astronomy, place.lat, place.lng)
  if (astronomy.sun.position.altitudeDeg > SUN_BELOW) {
    scene.light = new library.SunLight({ intensity: 2 * sunIntensity * contrast + 0.2 * ambient })
  } else if (settings.moonLightEnabled && moonlight.active && moonIntensity > 0) {
    const [x, y, z] = moonlight.toMoon
    scene.light = new library.DirectionalLight({
      direction: new library.Cartesian3(-x, -y, -z),
      color: library.Color.fromCssColorString('#c7d8ff'),
      intensity: (0.35 + 1.6 * moonlight.intensity) * moonIntensity * (0.6 + 0.4 * contrast) + 0.18 * ambient,
    })
  } else {
    scene.light = new library.DirectionalLight({
      direction: new library.Cartesian3(0, 0, -1),
      color: library.Color.fromCssColorString('#6d86b8'),
      intensity: 0.04 + 0.2 * ambient * (1.15 - 0.35 * contrast),
    })
  }

  scene.shadowMap.enabled = shadows
  scene.globe.shadows = shadows ? library.ShadowMode.ENABLED : library.ShadowMode.RECEIVE_ONLY
  scene.requestRender()
}

export interface CloudShade {
  brightness: number
  visibility: number
}

/** Cesium does not light the cloud sprites: they are darkened by hand at night. */
export function cloudShade(astronomy: AstronomyInfo, place: LngLat, moonlightEnabled: boolean): CloudShade {
  const day = Math.max(0, Math.min(1, (astronomy.sun.position.altitudeDeg + 6) / 12))
  const moonlight = estimateMoonlight(astronomy, place.lat, place.lng)
  const moon = moonlightEnabled && moonlight.active ? moonlight.intensity : 0
  return {
    brightness: Math.min(1, 0.24 + 0.76 * day + 0.42 * moon),
    visibility: Math.min(1, 0.4 + 0.6 * day + 0.36 * moon),
  }
}

/** Sky and haze. The settings multiply the default values of Cesium, read once here. */
export function createAtmosphere({ library, widget }: Globe) {
  const { scene } = widget
  const { globe } = scene
  const sky = scene.skyAtmosphere ?? new library.SkyAtmosphere()
  const { Cartesian3 } = library
  const defaults = {
    skyLight: sky.atmosphereLightIntensity,
    skyRayleigh: Cartesian3.clone(sky.atmosphereRayleighCoefficient),
    skyMie: Cartesian3.clone(sky.atmosphereMieCoefficient),
    groundLight: globe.atmosphereLightIntensity,
    groundRayleigh: Cartesian3.clone(globe.atmosphereRayleighCoefficient),
    groundMie: Cartesian3.clone(globe.atmosphereMieCoefficient),
  }
  const scaled = (vector: typeof defaults.skyMie, factor: number) =>
    Cartesian3.multiplyByScalar(vector, factor, new Cartesian3())

  return ({ enabled, intensity, haze, hue, horizon }: AtmosphereSettings) => {
    sky.show = enabled
    sky.hueShift = hue
    sky.atmosphereLightIntensity = defaults.skyLight * intensity
    sky.atmosphereRayleighCoefficient = scaled(defaults.skyRayleigh, haze)
    sky.atmosphereMieCoefficient = scaled(defaults.skyMie, haze)
    globe.showGroundAtmosphere = enabled
    globe.atmosphereLightIntensity = defaults.groundLight * horizon * intensity
    globe.atmosphereRayleighCoefficient = scaled(defaults.groundRayleigh, haze)
    globe.atmosphereMieCoefficient = scaled(defaults.groundMie, haze)
    scene.requestRender()
  }
}
