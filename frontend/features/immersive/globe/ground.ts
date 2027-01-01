import type { Cartesian2, TerrainProvider } from 'cesium'
import { BASEMAPS, DARK_DRAWING, type BasemapId } from '@/frontend/domain/basemaps'
import { QUALITIES, type QualityMode } from '@/frontend/domain/immersion'
import { BASEMAP_TILES } from '@/frontend/domain/tiles'
import type { LngLat } from '@/frontend/domain/topographic-profile'
import type { Theme } from '@/shared/theme'
import type { Globe } from './create-globe'

export function setBasemap({ library, widget }: Globe, id: BasemapId) {
  const { url, maxZoom } = BASEMAP_TILES[id]
  widget.imageryLayers.removeAll()
  widget.imageryLayers.addImageryProvider(new library.UrlTemplateImageryProvider({ url, maximumLevel: maxZoom }))
  widget.scene.requestRender()
}

/** In the dark theme, the drawn maps are turned over, as on the flat map. */
export function setGroundTheme({ library, widget }: Globe, id: BasemapId, theme: Theme) {
  const { scene, imageryLayers } = widget
  const dark = theme === 'dark' && BASEMAPS.some((basemap) => basemap.id === id && basemap.drawn)
  const layer = imageryLayers.get(0)
  // A negative contrast turns the image over. Half a turn of the hues gives them back.
  layer.contrast = dark ? DARK_DRAWING.white - DARK_DRAWING.black : 1
  layer.hue = dark ? Math.PI : 0
  layer.saturation = dark ? DARK_DRAWING.colour : 1
  scene.globe.baseColor = library.Color.fromCssColorString(theme === 'dark' ? '#34373c' : '#c3d3dd')
  scene.requestRender()
}

/** Null gives a smooth globe. */
export function setTerrain({ library, widget }: Globe, terrain: TerrainProvider | null) {
  widget.terrainProvider = terrain ?? new library.EllipsoidTerrainProvider()
  widget.scene.requestRender()
}

export function setReliefDetail({ widget }: Globe, exaggeration: number, quality: QualityMode) {
  const { scene } = widget
  scene.verticalExaggeration = exaggeration
  scene.globe.maximumScreenSpaceError = QUALITIES[quality].screenSpaceError
  scene.requestRender()
}

/** Real altitudes read in the elevation model, whatever the vertical exaggeration. */
export async function sampleAltitudes(
  { library }: Globe,
  terrain: TerrainProvider,
  level: number,
  places: LngLat[],
): Promise<(number | null)[]> {
  const positions = places.map(({ lng, lat }) => library.Cartographic.fromDegrees(lng, lat))
  const sampled = await library.sampleTerrain(terrain, level, positions)
  return sampled.map(({ height }) => (Number.isFinite(height) ? height : null))
}

export interface GroundPlace extends LngLat {
  /** Height of the relief as it is drawn, in metres: it includes the vertical exaggeration. */
  height: number
  /** Metres from the camera. */
  distance: number
}

/** Place under a pixel: on the relief if it is loaded, otherwise on the ellipsoid. Null in the sky. */
export function pickGround({ library, widget }: Globe, pixel: Cartesian2): GroundPlace | null {
  const { scene, camera } = widget
  const ray = camera.getPickRay(pixel)
  const hit = (ray && scene.globe.pick(ray, scene)) ?? camera.pickEllipsoid(pixel, scene.globe.ellipsoid)
  if (!hit) return null
  const { longitude, latitude, height } = library.Cartographic.fromCartesian(hit)
  return {
    lng: library.Math.toDegrees(longitude),
    lat: library.Math.toDegrees(latitude),
    height,
    distance: library.Cartesian3.distance(camera.positionWC, hit),
  }
}

/** Reports the pixel of a place at each frame, null when it is out of sight. Returns the function that stops. */
export function followPlace(
  { library, widget }: Globe,
  { lng, lat }: LngLat,
  report: (pixel: { x: number; y: number } | null) => void,
): () => void {
  const { scene, camera } = widget
  const ground = library.Cartographic.fromDegrees(lng, lat)
  const up = scene.globe.ellipsoid.geodeticSurfaceNormalCartographic(ground)

  function locate() {
    // The height of the relief as it is drawn, like the pin.
    ground.height = scene.globe.getHeight(ground) ?? 0
    const position = library.Cartographic.toCartesian(ground)
    const toCamera = library.Cartesian3.subtract(camera.positionWC, position, new library.Cartesian3())
    const behindTheEarth = library.Cartesian3.dot(up, toCamera) < 0
    report(behindTheEarth ? null : (library.SceneTransforms.worldToWindowCoordinates(scene, position) ?? null))
  }

  locate()
  return scene.postRender.addEventListener(locate)
}

/** Marks the selected point. Returns the function that removes the mark. */
export function addPin({ library, widget }: Globe, { lng, lat }: LngLat): () => void {
  const pin = widget.entities.add({
    position: library.Cartesian3.fromDegrees(lng, lat),
    point: {
      pixelSize: 12,
      color: library.Color.fromCssColorString('#0071e3'),
      outlineColor: library.Color.WHITE,
      outlineWidth: 3,
      heightReference: library.HeightReference.CLAMP_TO_GROUND,
      // Never buried in the relief, but hidden behind the Earth when seen from afar.
      disableDepthTestDistance: 3_000_000,
    },
  })
  widget.scene.requestRender()
  return () => {
    if (widget.isDestroyed()) return
    widget.entities.remove(pin)
    widget.scene.requestRender()
  }
}
