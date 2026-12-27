import type { Map as MapLibreMap } from 'maplibre-gl'
import { sampleField, type WeatherGrid } from '@/frontend/domain/grid'
import { WIND_STOPS } from '@/frontend/domain/layers'
import { rgbaCss, samplePalette } from '@/frontend/domain/palette'

const MIN_PARTICLES = 140
const MAX_PARTICLES = 2200
/** Number of particles for a map of REFERENCE_AREA pixels at normal density. */
const BASE_PARTICLES = 1500
const REFERENCE_AREA = 700_000
/** Time is accelerated so that the movement reads as wind. */
const TIME_FACTOR = 2.3
const KM_PER_DEGREE = 111
const CALM_KMH = 0.4

/** Trails are grouped by classes of 10 km/h: one stroke call per colour. */
const CLASS_COLORS = Array.from({ length: 9 }, (_, index) => rgbaCss(samplePalette(WIND_STOPS, index * 10 + 5)))

export interface WindEngineState {
  grid: WeatherGrid | null
  timeIndex: number
  running: boolean
  opacity: number
  speed: number
  density: number
}

/** Particles carried by the wind field, drawn on a canvas laid over the map. */
export class WindEngine {
  private readonly context: CanvasRenderingContext2D
  private readonly lng = new Float64Array(MAX_PARTICLES)
  private readonly lat = new Float64Array(MAX_PARTICLES)
  private readonly x = new Float32Array(MAX_PARTICLES)
  private readonly y = new Float32Array(MAX_PARTICLES)
  /** Remaining life in seconds. */
  private readonly life = new Float32Array(MAX_PARTICLES)
  /** 1 when `x` and `y` hold the position of the previous frame. */
  private readonly drawn = new Uint8Array(MAX_PARTICLES)
  private readonly segments: number[][] = CLASS_COLORS.map(() => [])

  private state: WindEngineState = { grid: null, timeIndex: 0, running: false, opacity: 1, speed: 1, density: 1 }
  private count = 0
  private width = 0
  private height = 0
  private frame = 0
  private lastTime = 0
  private restart = true

  constructor(
    private readonly map: MapLibreMap,
    private readonly canvas: HTMLCanvasElement,
  ) {
    this.context = canvas.getContext('2d')!
    map.on('move', this.requestRestart)
  }

  update(state: WindEngineState) {
    const fieldChanged = state.grid !== this.state.grid || state.timeIndex !== this.state.timeIndex
    this.state = state
    if (fieldChanged) this.restart = true
    const active = state.running && state.grid !== null
    if (active && !this.frame) {
      this.lastTime = performance.now()
      this.frame = requestAnimationFrame(this.tick)
    } else if (!active && this.frame) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.restart = true
      this.context.clearRect(0, 0, this.width, this.height)
    }
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.map.off('move', this.requestRestart)
  }

  /** Trails are drawn in screen space: they are wiped as soon as the map moves. */
  private readonly requestRestart = () => {
    this.restart = true
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (clientWidth === this.width && clientHeight === this.height) return
    this.width = clientWidth
    this.height = clientHeight
    const ratio = Math.min(window.devicePixelRatio, 2)
    this.canvas.width = Math.round(clientWidth * ratio)
    this.canvas.height = Math.round(clientHeight * ratio)
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.restart = true
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    this.resize()
    const { grid, timeIndex, speed, density, opacity } = this.state
    if (!grid || this.width === 0 || this.height === 0) return
    const elapsed = Math.min(0.05, (now - this.lastTime) / 1000)
    this.lastTime = now

    const bounds = this.map.getBounds()
    const west = bounds.getWest()
    const south = bounds.getSouth()
    const spanLng = bounds.getEast() - west
    const spanLat = bounds.getNorth() - south
    const spawn = (i: number) => {
      this.lng[i] = west + Math.random() * spanLng
      this.lat[i] = south + Math.random() * spanLat
      this.life[i] = 0.9 + Math.random() * 1.9
      this.drawn[i] = 0
    }

    const target = BASE_PARTICLES * density * ((this.width * this.height) / REFERENCE_AREA)
    const count = Math.round(Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, target)))
    for (let i = this.count; i < count; i++) spawn(i)
    this.count = count

    const context = this.context
    if (this.restart) {
      context.clearRect(0, 0, this.width, this.height)
      this.drawn.fill(0)
      this.restart = false
    } else {
      // Fade what is already drawn: this is what makes the trails.
      context.globalCompositeOperation = 'destination-out'
      context.fillStyle = `rgba(0, 0, 0, ${Math.max(0.045, Math.min(0.2, 0.085 * speed))})`
      context.fillRect(0, 0, this.width, this.height)
      context.globalCompositeOperation = 'source-over'
    }

    // Degrees per km/h during this frame: constant speed on screen whatever the zoom.
    const step = (TIME_FACTOR * 2 ** (6 - this.map.getZoom()) * speed * elapsed) / KM_PER_DEGREE
    for (let i = 0; i < count; i++) {
      this.life[i] -= elapsed
      const lng = this.lng[i]
      const lat = this.lat[i]
      const east = sampleField(grid, grid.windEast, timeIndex, lng, lat)
      const north = sampleField(grid, grid.windNorth, timeIndex, lng, lat)
      const windSpeed = Math.hypot(east, north)
      const inView = lng >= west && lng <= west + spanLng && lat >= south && lat <= south + spanLat
      if (!inView || this.life[i] <= 0 || !(windSpeed >= CALM_KMH)) {
        spawn(i)
        continue
      }
      this.lng[i] = lng + (east * step) / Math.max(0.15, Math.cos((lat * Math.PI) / 180))
      this.lat[i] = lat + north * step
      const { x, y } = this.map.project([this.lng[i], this.lat[i]])
      if (this.drawn[i]) {
        const length = Math.hypot(x - this.x[i], y - this.y[i])
        // Below a quarter of a pixel, wait for the next frame. Very long jumps are artefacts.
        if (length < 0.25) continue
        if (length < 90) {
          const speedClass = Math.min(CLASS_COLORS.length - 1, Math.floor(windSpeed / 10))
          this.segments[speedClass].push(this.x[i], this.y[i], x, y)
        }
      }
      this.x[i] = x
      this.y[i] = y
      this.drawn[i] = 1
    }

    context.lineWidth = 1.4
    context.lineCap = 'round'
    context.globalAlpha = opacity
    this.segments.forEach((segments, speedClass) => {
      if (segments.length === 0) return
      context.strokeStyle = CLASS_COLORS[speedClass]
      context.beginPath()
      for (let k = 0; k < segments.length; k += 4) {
        context.moveTo(segments[k], segments[k + 1])
        context.lineTo(segments[k + 2], segments[k + 3])
      }
      context.stroke()
      segments.length = 0
    })
    context.globalAlpha = 1
  }
}
