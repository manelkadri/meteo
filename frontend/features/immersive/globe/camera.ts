import type { PerspectiveFrustum } from 'cesium'
import type { MapView } from '@/frontend/domain/grid'
import type { LngLat } from '@/frontend/domain/topographic-profile'
import type { Globe } from './create-globe'
import { pickGround, type GroundPlace } from './ground'

const EQUATOR_METERS = 40_075_016.7
/** Zoom levels of MapLibre refer to tiles of 512 px. */
const TILE_PX = 512
/** The map does not zoom out further, and the weather grid stays regional. */
const MIN_ZOOM = 4.2
const MAX_ZOOM = 12
const WHOLE_EARTH_METERS = 19_000_000

const REGIONAL_ZOOM = 6.5
const OBLIQUE_PITCH = -40
const VERTICAL_PITCH = -89
/** Steeper than this, the view counts as vertical. */
const STEEP_PITCH = -70
const DEFAULT_PITCH = -55

interface Shot {
  /** Same scale as the 2D map, so that both show the same area. */
  zoom?: number
  /** Distance to the place, instead of a zoom level. */
  range?: number
  /** Degrees, like the heading. */
  pitch?: number
  heading?: number
  seconds?: number
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Every movement aims at a place on the ground: it stays in the middle of the screen. */
export class GlobeCamera {
  constructor(private readonly globe: Globe) {}

  /** Close to a mountain, the height of the place counts: aimed at sea level, the camera would enter the ground. */
  show(
    { lng, lat, height = 0 }: LngLat & { height?: number },
    { zoom = REGIONAL_ZOOM, range, pitch = DEFAULT_PITCH, heading = 0, seconds = 1.4 }: Shot,
  ) {
    const { library, widget } = this.globe
    const distance = range ?? this.rangeAt(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)), lat)
    const center = library.Cartesian3.fromDegrees(lng, lat, height)
    widget.camera.flyToBoundingSphere(new library.BoundingSphere(center, 0), {
      offset: new library.HeadingPitchRange(radians(heading), radians(pitch), distance),
      duration: seconds,
    })
  }

  zoomBy(factor: number) {
    const { target, heading, pitch } = this.aim()
    this.show(target, { range: target.distance / factor, heading, pitch, seconds: 0.4 })
  }

  /** From above, or at an angle. */
  toggleTilt() {
    const { target, heading, pitch: current } = this.aim()
    const pitch = current < STEEP_PITCH ? OBLIQUE_PITCH : VERTICAL_PITCH
    this.show(target, { range: target.distance, heading, pitch, seconds: 1 })
  }

  showWholeEarth() {
    this.show({ lng: this.aim().target.lng, lat: 22 }, { range: WHOLE_EARTH_METERS, pitch: VERTICAL_PITCH })
  }

  /** Area to cover with weather data, in the terms of the 2D map. */
  view(): MapView {
    const { target, heading, pitch } = this.aim()
    const { clientWidth, clientHeight } = this.globe.widget.canvas
    const center = { lng: target.lng, lat: Math.max(-80, Math.min(80, target.lat)) }
    const zoom = Math.max(MIN_ZOOM, this.zoomAt(target.distance, center.lat))
    // The horizon reaches further than a flat map.
    const degreesPerPixel = 360 / (TILE_PX * 2 ** zoom)
    const halfWidth = clientWidth * degreesPerPixel * 0.56
    const halfHeight = clientHeight * degreesPerPixel * 0.56 * Math.cos(radians(center.lat))
    return {
      center,
      zoom,
      pitch,
      bearing: heading,
      range: target.distance,
      height: target.height,
      bounds: {
        west: Math.max(-180, center.lng - halfWidth),
        east: Math.min(180, center.lng + halfWidth),
        south: Math.max(-84, center.lat - halfHeight),
        north: Math.min(84, center.lat + halfHeight),
      },
    }
  }

  /** What the camera looks at, or what is right below when it looks at the sky. */
  private aim() {
    const { library, widget } = this.globe
    const { camera, canvas } = widget
    const middle = new library.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2)
    const { longitude, latitude, height } = camera.positionCartographic
    const target: GroundPlace = pickGround(this.globe, middle) ?? {
      lng: library.Math.toDegrees(longitude),
      lat: library.Math.toDegrees(latitude),
      height: 0,
      distance: height,
    }
    return { target, heading: library.Math.toDegrees(camera.heading), pitch: library.Math.toDegrees(camera.pitch) }
  }

  /** Width seen by the camera at a distance of one metre: the field of view covers the longest side. */
  private get metersSeenPerMeter() {
    const fov = (this.globe.widget.camera.frustum as PerspectiveFrustum).fov ?? Math.PI / 3
    return 2 * Math.tan(fov / 2)
  }

  private rangeAt(zoom: number, lat: number): number {
    const { clientWidth, clientHeight } = this.globe.widget.canvas
    const metersPerPixel = (EQUATOR_METERS * Math.cos(radians(lat))) / (TILE_PX * 2 ** zoom)
    return (metersPerPixel * Math.max(clientWidth, clientHeight)) / this.metersSeenPerMeter
  }

  private zoomAt(range: number, lat: number): number {
    return Math.log2(this.rangeAt(0, lat) / range)
  }
}

/** Slow turn around the axis of the Earth, suspended while the pointer holds the globe. */
export class AutoRotation {
  private stop: (() => void) | null = null
  private speed = 0
  private held = false
  private readonly listeners = new AbortController()

  constructor(private readonly globe: Globe) {
    const { signal } = this.listeners
    globe.widget.canvas.addEventListener('pointerdown', () => (this.held = true), { signal })
    window.addEventListener('pointerup', () => (this.held = false), { signal })
  }

  /** Zero stops the rotation. */
  setSpeed(speed: number) {
    this.speed = speed
    if (speed === 0) {
      this.stop?.()
      this.stop = null
      return
    }
    const { scene } = this.globe.widget
    let last = performance.now()
    this.stop ??= scene.preRender.addEventListener(() => {
      const now = performance.now()
      const seconds = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!this.held) this.turn(seconds)
      scene.requestRender()
    })
    scene.requestRender()
  }

  destroy() {
    this.listeners.abort()
  }

  private turn(seconds: number) {
    const { library, widget } = this.globe
    const { camera } = widget
    // Slower when close to the ground, otherwise the landscape rushes past.
    const nearness = Math.max(0.05, Math.min(1, camera.positionCartographic.height / 700_000))
    camera.rotate(library.Cartesian3.UNIT_Z, -0.28 * this.speed * nearness * seconds)
  }
}
