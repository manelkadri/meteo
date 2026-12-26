'use client'

import { useEffect, useRef } from 'react'
import type { Map as MlMap } from 'maplibre-gl'
import { WIND_STOPS } from '@/lib/weather/catalog'
import { sampleGrid, type WeatherGrid } from '@/lib/weather/grid'
import { samplePalette } from '@/lib/weather/palette'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'

interface WindParticlesProps {
  map: MlMap | null
  grid: WeatherGrid | null
  timeIndex: number
  visible: boolean
  opacity: number
  /** Visual animation speed multiplier (0.3 → 2.5). */
  speed: number
  /** Particle density multiplier (0.25 → 1.5). */
  density: number
  playing: boolean
}

const MAX_PARTICLES = 2200
const MIN_PARTICLES = 140
const BASE_PARTICLES = 1500
const SPEED_CLASSES = 9
const REFERENCE_AREA = 700_000
/** Visual time acceleration: the animation reads as wind, not as a literal km/h clock. */
const BASE_TIME_FACTOR = 2.3

const COLOR_LUT: string[] = Array.from({ length: SPEED_CLASSES }, (_, index) => {
  const [r, g, b] = samplePalette(WIND_STOPS, (index + 0.5) * 10)
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
})

export function WindParticles({
  map,
  grid,
  timeIndex,
  visible,
  opacity,
  speed,
  density,
  playing,
}: WindParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef({ grid, timeIndex, visible, opacity, speed, density, playing })
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    stateRef.current = { grid, timeIndex, visible, opacity, speed, density, playing }
  }, [grid, timeIndex, visible, opacity, speed, density, playing])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !map || reducedMotion) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = 1
    canvas.height = 1

    let raf = 0
    let width = 0
    let height = 0
    let dpr = 1
    let lastTime = performance.now()
    let activeCount = 0
    let cleared = true
    let resetTrails = true
    let lastTimeIndex = stateRef.current.timeIndex
    let lastGrid: WeatherGrid | null = stateRef.current.grid

    // Particle state: geographic positions (lng / lat) and last projected screen position.
    const lng = new Float32Array(MAX_PARTICLES)
    const lat = new Float32Array(MAX_PARTICLES)
    const prevX = new Float32Array(MAX_PARTICLES)
    const prevY = new Float32Array(MAX_PARTICLES)
    const age = new Float32Array(MAX_PARTICLES)
    const life = new Float32Array(MAX_PARTICLES)
    const hasPrev = new Uint8Array(MAX_PARTICLES)
    const buckets: number[][] = Array.from({ length: SPEED_CLASSES }, () => [])

    function resize() {
      const parent = canvas!.parentElement
      if (!parent) return
      width = parent.clientWidth
      height = parent.clientHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.max(1, Math.round(width * dpr))
      canvas!.height = Math.max(1, Math.round(height * dpr))
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      resetTrails = true
      cleared = false
    }

    function spawn(index: number) {
      const bounds = map!.getBounds()
      const west = bounds.getWest()
      const east = bounds.getEast()
      const south = bounds.getSouth()
      const north = bounds.getNorth()
      lng[index] = west + Math.random() * (east - west)
      lat[index] = south + Math.random() * (north - south)
      age[index] = 0
      life[index] = 55 + Math.random() * 115
      hasPrev[index] = 0
    }

    const handleMove = () => {
      resetTrails = true
    }
    map.on('move', handleMove)
    resize()

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const parent = canvas!.parentElement
      if (parent && (parent.clientWidth !== width || parent.clientHeight !== height)) resize()
      if (width === 0 || height === 0) {
        lastTime = now
        return
      }

      const state = stateRef.current
      const currentGrid = state.grid
      if (!currentGrid || !state.visible || !state.playing) {
        if (!cleared) {
          ctx!.clearRect(0, 0, width, height)
          cleared = true
          activeCount = 0
        }
        lastTime = now
        return
      }
      if (cleared) {
        ctx!.clearRect(0, 0, width, height)
        cleared = false
        resetTrails = true
      }
      if (currentGrid !== lastGrid || state.timeIndex !== lastTimeIndex) {
        lastGrid = currentGrid
        lastTimeIndex = state.timeIndex
        resetTrails = true
      }

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05)
      lastTime = now
      const zoom = map!.getZoom()
      const timeFactor = BASE_TIME_FACTOR * Math.pow(2, -(zoom - 6)) * state.speed
      const bounds = map!.getBounds()
      const view = {
        west: bounds.getWest(),
        east: bounds.getEast(),
        south: bounds.getSouth(),
        north: bounds.getNorth(),
      }

      // Density adapts to the visible area; the engine never allocates beyond MAX_PARTICLES.
      const targetCount = Math.round(
        Math.min(MAX_PARTICLES, Math.max(MIN_PARTICLES, BASE_PARTICLES * state.density * ((width * height) / REFERENCE_AREA))),
      )
      if (targetCount !== activeCount) {
        for (let i = activeCount; i < targetCount; i++) spawn(i)
        for (let i = targetCount; i < activeCount; i++) hasPrev[i] = 0
        activeCount = targetCount
      }

      // Progressive trails: erase the previous frame slightly, fully on resets (map move, resize, time step).
      const justReset = resetTrails
      if (justReset) {
        ctx!.clearRect(0, 0, width, height)
        resetTrails = false
      } else {
        ctx!.globalCompositeOperation = 'destination-out'
        const fade = Math.min(0.2, Math.max(0.045, 0.085 * state.speed))
        ctx!.fillStyle = `rgba(0, 0, 0, ${fade})`
        ctx!.fillRect(0, 0, width, height)
        ctx!.globalCompositeOperation = 'source-over'
      }

      for (const bucket of buckets) bucket.length = 0

      for (let i = 0; i < activeCount; i++) {
        age[i] += dt * 60
        let particleLng = lng[i]
        let particleLat = lat[i]

        const windSpeed = sampleGrid(currentGrid, 'wind_speed_10m', state.timeIndex, particleLng, particleLat)
        const windDirection = sampleGrid(currentGrid, 'wind_direction_10m', state.timeIndex, particleLng, particleLat)
        const outsideView =
          particleLng < view.west ||
          particleLng > view.east ||
          particleLat < view.south ||
          particleLat > view.north
        if (
          outsideView ||
          age[i] > life[i] ||
          !Number.isFinite(windSpeed) ||
          !Number.isFinite(windDirection) ||
          windSpeed < 0.4
        ) {
          spawn(i)
          hasPrev[i] = 0
          continue
        }

        const dirRad = (windDirection * Math.PI) / 180
        // Meteorological direction is where the wind comes from: the flow moves towards dir + 180°.
        const eastward = -windSpeed * Math.sin(dirRad)
        const northward = -windSpeed * Math.cos(dirRad)
        const latRad = (particleLat * Math.PI) / 180
        const dLng = (eastward * timeFactor * dt) / (111.32 * Math.max(0.15, Math.cos(latRad)))
        const dLat = (northward * timeFactor * dt) / 110.57
        particleLng += dLng
        particleLat += dLat
        lng[i] = particleLng
        lat[i] = particleLat

        const point = map!.project([particleLng, particleLat])
        if (hasPrev[i] && !justReset) {
          const dx = point.x - prevX[i]
          const dy = point.y - prevY[i]
          const step = Math.hypot(dx, dy)
          if (step > 0.25 && step < 90) {
            const speedClass = Math.max(0, Math.min(SPEED_CLASSES - 1, Math.floor(windSpeed / 10)))
            const bucket = buckets[speedClass]
            bucket.push(prevX[i], prevY[i], point.x, point.y)
          }
        }
        prevX[i] = point.x
        prevY[i] = point.y
        hasPrev[i] = 1
      }

      ctx!.lineWidth = 1.35
      ctx!.lineCap = 'round'
      ctx!.globalAlpha = Math.max(0, Math.min(1, state.opacity))
      for (let c = 0; c < SPEED_CLASSES; c++) {
        const bucket = buckets[c]
        if (bucket.length === 0) continue
        ctx!.strokeStyle = COLOR_LUT[c]
        ctx!.beginPath()
        for (let k = 0; k < bucket.length; k += 4) {
          ctx!.moveTo(bucket[k], bucket[k + 1])
          ctx!.lineTo(bucket[k + 2], bucket[k + 3])
        }
        ctx!.stroke()
      }
      ctx!.globalAlpha = 1
    }

    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      map.off('move', handleMove)
    }
  }, [map, reducedMotion])

  return (
    <div className="pointer-events-none absolute inset-0 z-[5]" aria-hidden>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
