import type { CesiumWidget } from 'cesium'
import { CESIUM_BASE_URL } from '@/frontend/domain/immersion'

/** NASA image, public domain. The one that comes with Cesium belongs to its author. */
const MOON_TEXTURE = '/globe/moon.jpg'

export type CesiumLibrary = typeof import('cesium')

export interface Globe {
  library: CesiumLibrary
  widget: CesiumWidget
}

export async function loadCesium(): Promise<CesiumLibrary> {
  // Read by Cesium when its module is evaluated.
  Object.assign(window, { CESIUM_BASE_URL })
  return import('cesium')
}

export function createGlobe(library: CesiumLibrary, container: HTMLElement): Globe {
  // The default credit is the logo of a commercial service this project does not use.
  library.CreditDisplay.cesiumCredit = new library.Credit('CesiumJS')
  const widget = new library.CesiumWidget(container, {
    baseLayer: false,
    shouldAnimate: false,
    // Frames are drawn on demand: an idle globe costs nothing.
    requestRenderMode: true,
    maximumRenderTimeChange: Number.POSITIVE_INFINITY,
    msaaSamples: 1,
    // Credits are written in our own attribution line.
    creditContainer: document.createElement('div'),
    showRenderLoopErrors: false,
    // The drawing buffer is kept to export the image.
    contextOptions: { webgl: { alpha: false, antialias: true, preserveDrawingBuffer: true } },
  })

  const { scene } = widget
  scene.backgroundColor = library.Color.fromCssColorString('#05090e')
  scene.fog.enabled = false
  if (scene.moon) scene.moon.textureUrl = MOON_TEXTURE
  scene.globe.baseColor = library.Color.fromCssColorString('#c3d3dd')
  scene.globe.depthTestAgainstTerrain = true
  scene.globe.tileCacheSize = 80
  // Cesium hides day and night below 10 000 km by default. Keep them at every scale.
  scene.globe.enableLighting = true
  scene.globe.lightingFadeOutDistance = 0
  scene.globe.lightingFadeInDistance = 1
  return { library, widget }
}
