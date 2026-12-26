'use client'

import 'cesium/Build/Cesium/Widgets/widgets.css'
import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { Billboard, BillboardCollection, TerrainProvider, Viewer as CesiumViewerInstance } from 'cesium'
import type { LayerId, LayerState } from '@/lib/weather/catalog'
import type { GridVariable, WeatherGrid } from '@/lib/weather/grid'
import type { AstronomyInfo } from '@/lib/weather/astronomy'
import { estimateMoonlight } from '@/lib/weather/astronomy'
import {
  ARCGIS_TERRAIN_URL,
  CESIUM_BASE_URL,
  CLOUD_LEVEL_ALTITUDES,
  altitudeForZoom,
  type ImmersionSettings,
} from '@/lib/weather/immersion'
import { localIsoToDate } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

export interface CesiumFlyTarget {
  lng: number
  lat: number
  zoom: number
  key: number
}

export interface CesiumController {
  resetCamera: () => void
  viewGlobal: () => void
  viewRegional: () => void
  viewOblique: () => void
  viewTopDown: () => void
  profile: {
    finish: () => void
    clear: () => void
    hover: (index: number | null) => void
  }
}

export interface CloudDriftEntry {
  billboard: Billboard
  baseLon: number
  baseLat: number
  altitude: number
  /** Eastward / northward wind components of the 10 m wind at the cell (km/h). */
  u: number
  v: number
  spanLon: number
  spanLat: number
  phase: number
}

export interface CesiumViewerProps {
  grid: WeatherGrid | null
  timeIndex: number
  selectedTime: string | null
  point: { lng: number; lat: number } | null
  flyTo: CesiumFlyTarget | null
  layers: LayerState[]
  immersion: ImmersionSettings
  exaggeration: number
  astronomy: AstronomyInfo
  center: { lng: number; lat: number }
  timeZone: string
  initialView: { lng: number; lat: number; altitude: number }
  onMapClick: (coords: { lng: number; lat: number }) => void
  onCenterChange: (center: { lng: number; lat: number }) => void
  onProbe: (altitude: number | null) => void
  onController: (controller: CesiumController | null) => void
  onError: (message: string | null) => void
  /** Topographic profile tool: when true, clicks on the globe add vertices instead of selecting a point. */
  profileMode: boolean
  onProfileUpdate: (state: TopoProfileState) => void
  onProfileHover: (index: number | null) => void
}

const WMTS_PLAN_IGN =
  'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'

const CLOUD_LAYERS: {
  id: LayerId
  variable: GridVariable
  altitude: number
  tint: string
  alphaScale: number
  sizeScale: number
  texture: 'dense' | 'wispy'
}[] = [
  { id: 'clouds-low', variable: 'cloud_cover_low', altitude: CLOUD_LEVEL_ALTITUDES.low, tint: '#ffffff', alphaScale: 0.95, sizeScale: 1, texture: 'dense' },
  { id: 'clouds-mid', variable: 'cloud_cover_mid', altitude: CLOUD_LEVEL_ALTITUDES.mid, tint: '#f4f8fc', alphaScale: 0.85, sizeScale: 1.05, texture: 'dense' },
  { id: 'clouds-high', variable: 'cloud_cover_high', altitude: CLOUD_LEVEL_ALTITUDES.high, tint: '#e8f2ff', alphaScale: 0.72, sizeScale: 1.25, texture: 'wispy' },
]

export interface ProfileSample {
  distanceKm: number
  lon: number
  lat: number
  altitude: number
}

export interface ProfileStats {
  distanceKm: number
  minAltitude: number
  maxAltitude: number
  meanAltitude: number
  gainMeters: number
  lossMeters: number
  /** Signed average slope (end − start) / distance, in %. */
  meanSlopePct: number
  /** Steepest sample-to-sample slope (signed value with the largest magnitude), in %. */
  maxSlopePct: number
  maxSlopeDistanceKm: number
  sampleCount: number
  validCount: number
  terrainLevel: number
  sampleSpacingMeters: number
}

export interface TopoProfileState {
  status: 'drawing' | 'sampling' | 'ready' | 'error'
  vertices: { lng: number; lat: number }[]
  draftLengthKm: number
  error?: string
  profile?: {
    points: ProfileSample[]
    stats: ProfileStats
    terrainLevel: number
  }
}

function haversineKm(a: { lng: number; lat: number }, b: { lng: number; lat: number }): number {
  const R = 6371.0088
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)))
}

function polylineLengthKm(vertices: { lng: number; lat: number }[]): number {
  let total = 0
  for (let i = 1; i < vertices.length; i++) total += haversineKm(vertices[i - 1], vertices[i])
  return total
}

function samplePolyline(
  vertices: { lng: number; lat: number }[],
  totalKm: number,
  maxSamples: number,
  minSpacingMeters: number,
): { lon: number; lat: number; distanceKm: number }[] {
  if (vertices.length < 2 || totalKm <= 0) return []
  const spacing = Math.max(minSpacingMeters, (totalKm * 1000) / maxSamples)
  const count = Math.max(2, Math.min(maxSamples, Math.ceil((totalKm * 1000) / spacing) + 1))
  const segmentLengths: number[] = []
  for (let i = 1; i < vertices.length; i++) segmentLengths.push(haversineKm(vertices[i - 1], vertices[i]))
  const samples: { lon: number; lat: number; distanceKm: number }[] = []
  let segment = 0
  let segmentStartDistance = 0
  for (let i = 0; i < count; i++) {
    const target = (totalKm * i) / (count - 1)
    while (
      segment < segmentLengths.length - 1 &&
      target > segmentStartDistance + segmentLengths[segment]
    ) {
      segmentStartDistance += segmentLengths[segment]
      segment++
    }
    const length = segmentLengths[segment] || 1e-9
    const t = Math.max(0, Math.min(1, (target - segmentStartDistance) / length))
    const a = vertices[segment]
    const b = vertices[segment + 1]
    samples.push({ lon: a.lng + (b.lng - a.lng) * t, lat: a.lat + (b.lat - a.lat) * t, distanceKm: target })
  }
  return samples
}

function buildProfileStats(points: ProfileSample[], terrainLevel: number): ProfileStats {
  const valid = points.filter((point) => Number.isFinite(point.altitude))
  const distanceKm = points.length > 0 ? points[points.length - 1].distanceKm : 0
  const sampleSpacingMeters =
    points.length > 1 ? Math.round(((distanceKm * 1000) / (points.length - 1)) * 10) / 10 : 0
  if (valid.length === 0) {
    return {
      distanceKm,
      minAltitude: Number.NaN,
      maxAltitude: Number.NaN,
      meanAltitude: Number.NaN,
      gainMeters: Number.NaN,
      lossMeters: Number.NaN,
      meanSlopePct: Number.NaN,
      maxSlopePct: Number.NaN,
      maxSlopeDistanceKm: Number.NaN,
      sampleCount: points.length,
      validCount: 0,
      terrainLevel,
      sampleSpacingMeters,
    }
  }
  let minAltitude = Number.POSITIVE_INFINITY
  let maxAltitude = Number.NEGATIVE_INFINITY
  let sum = 0
  let gain = 0
  let loss = 0
  let maxSlope = 0
  let maxSlopeDistanceKm = 0
  for (let i = 0; i < points.length; i++) {
    const point = points[i]
    if (!Number.isFinite(point.altitude)) continue
    minAltitude = Math.min(minAltitude, point.altitude)
    maxAltitude = Math.max(maxAltitude, point.altitude)
    sum += point.altitude
    if (i > 0) {
      const previous = points[i - 1]
      if (Number.isFinite(previous.altitude)) {
        const deltaAlt = point.altitude - previous.altitude
        const deltaDist = Math.max(0.001, (point.distanceKm - previous.distanceKm) * 1000)
        if (deltaAlt >= 0) gain += deltaAlt
        else loss += -deltaAlt
        const slope = (deltaAlt / deltaDist) * 100
        if (Math.abs(slope) > Math.abs(maxSlope)) {
          maxSlope = slope
          maxSlopeDistanceKm = (point.distanceKm + previous.distanceKm) / 2
        }
      }
    }
  }
  const first = valid[0]
  const last = valid[valid.length - 1]
  const meanSlopePct =
    distanceKm > 0 ? ((last.altitude - first.altitude) / (distanceKm * 1000)) * 100 : 0
  return {
    distanceKm,
    minAltitude,
    maxAltitude,
    meanAltitude: sum / valid.length,
    gainMeters: gain,
    lossMeters: loss,
    meanSlopePct,
    maxSlopePct: maxSlope,
    maxSlopeDistanceKm,
    sampleCount: points.length,
    validCount: valid.length,
    terrainLevel,
    sampleSpacingMeters,
  }
}

/** Deterministic pseudo-random in [0, 1) so cloud puffs stay stable across rebuilds. */
function jitter(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return value - Math.floor(value)
}

/**
 * Camera pitch adapted to altitude: a global view keeps the horizon in frame, while a regional
 * or local view looks nearly straight down so the selected area and its clouds stay in view.
 */
function pitchDegForAltitude(altitude: number): number {
  if (altitude >= 900_000) return -52
  if (altitude >= 420_000) return -68
  return -76
}

/**
 * Procedural cloud sprites drawn once on a canvas: a dense cluster of soft blobs for low/mid layers
 * and a lighter wisp for high clouds. The shapes are texture conventions, not observations.
 */
function createPuffDataUrl(kind: 'dense' | 'wispy'): string {
  const size = 96
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const blobs =
    kind === 'dense'
      ? [
          { x: 0.5, y: 0.55, r: 0.34, a: 0.95 },
          { x: 0.32, y: 0.6, r: 0.25, a: 0.7 },
          { x: 0.68, y: 0.58, r: 0.26, a: 0.7 },
          { x: 0.42, y: 0.4, r: 0.24, a: 0.66 },
          { x: 0.6, y: 0.43, r: 0.22, a: 0.6 },
          { x: 0.5, y: 0.7, r: 0.27, a: 0.55 },
        ]
      : [
          { x: 0.5, y: 0.52, r: 0.27, a: 0.55 },
          { x: 0.3, y: 0.5, r: 0.2, a: 0.38 },
          { x: 0.71, y: 0.54, r: 0.22, a: 0.36 },
          { x: 0.5, y: 0.4, r: 0.18, a: 0.34 },
        ]
  for (const blob of blobs) {
    const cx = blob.x * size
    const cy = blob.y * size
    const radius = blob.r * size
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius)
    gradient.addColorStop(0, `rgba(255,255,255,${blob.a})`)
    gradient.addColorStop(0.55, `rgba(255,255,255,${(blob.a * 0.62).toFixed(3)})`)
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas.toDataURL('image/png')
}

export default function CesiumViewerComponent(props: CesiumViewerProps) {
  const {
    grid,
    timeIndex,
    selectedTime,
    point,
    flyTo,
    layers,
    immersion,
    exaggeration,
    astronomy,
    center,
    timeZone,
    initialView,
    onMapClick,
    onCenterChange,
    onProbe,
    onController,
    onError,
    profileMode,
    onProfileUpdate,
    onProfileHover,
  } = props

  const containerRef = useRef<HTMLDivElement>(null)
  const cesiumRef = useRef<typeof import('cesium') | null>(null)
  const viewerRef = useRef<CesiumViewerInstance | null>(null)
  const terrainRef = useRef<TerrainProvider | null>(null)
  const cloudCollectionRef = useRef<BillboardCollection | null>(null)
  const puffUrlsRef = useRef<{ dense?: string; wispy?: string }>({})
  const cloudDriftRef = useRef<CloudDriftEntry[]>([])
  const driftClockRef = useRef(0)
  const atmosphereBaseRef = useRef<{
    skyLight: number
    globeLight: number
    skyRayleigh: import('cesium').Cartesian3
    skyMie: import('cesium').Cartesian3
    globeRayleigh: import('cesium').Cartesian3
    globeMie: import('cesium').Cartesian3
  } | null>(null)
  const probePointRef = useRef<((target: { lng: number; lat: number } | null) => void) | null>(null)
  const pointerDownRef = useRef(false)
  const profileUpdateRef = useRef(onProfileUpdate)
  const profileHoverRef = useRef(onProfileHover)
  const profileVerticesRef = useRef<{ lng: number; lat: number }[]>([])
  const profileEntitiesRef = useRef<import('cesium').Entity[]>([])
  const profileLineRef = useRef<import('cesium').Entity | null>(null)
  const profileHoverEntityRef = useRef<import('cesium').Entity | null>(null)
  const profileDataRef = useRef<{ points: ProfileSample[]; cartesians: import('cesium').Cartesian3[] } | null>(null)
  const profileRunRef = useRef(0)
  const profileCleanupRef = useRef<(() => void) | null>(null)

  const [viewerReady, setViewerReady] = useState(false)
  const [terrainReady, setTerrainReady] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  // Latest props/callbacks for the Cesium event handlers and render loop (updated after commit).
  const stateRef = useRef({
    point,
    flyTo,
    layers,
    immersion,
    exaggeration,
    astronomy,
    center,
    initialView,
    timeIndex,
    grid,
    profileMode,
  })
  const clickRef = useRef(onMapClick)
  const centerRef = useRef(onCenterChange)
  const probeRef = useRef(onProbe)
  const controllerRef = useRef(onController)
  const errorRef = useRef(onError)

  useEffect(() => {
    stateRef.current = {
      point,
      flyTo,
      layers,
      immersion,
      exaggeration,
      astronomy,
      center,
      initialView,
      timeIndex,
      grid,
      profileMode,
    }
  }, [point, flyTo, layers, immersion, exaggeration, astronomy, center, initialView, timeIndex, grid, profileMode])
  useEffect(() => {
    clickRef.current = onMapClick
  }, [onMapClick])
  useEffect(() => {
    centerRef.current = onCenterChange
  }, [onCenterChange])
  useEffect(() => {
    probeRef.current = onProbe
  }, [onProbe])
  useEffect(() => {
    controllerRef.current = onController
  }, [onController])
  useEffect(() => {
    errorRef.current = onError
  }, [onError])
  useEffect(() => {
    profileUpdateRef.current = onProfileUpdate
  }, [onProfileUpdate])
  useEffect(() => {
    profileHoverRef.current = onProfileHover
  }, [onProfileHover])

  // Single Cesium viewer life cycle: creation, terrain provider, camera controller, cleanup.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false
    let viewer: CesiumViewerInstance | null = null
    let removePreRender: (() => void) | null = null
    let removeMoveEnd: (() => void) | null = null
    let onPointerDown: (() => void) | null = null
    let onPointerUp: (() => void) | null = null

    void (async () => {
      try {
        ;(window as unknown as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = CESIUM_BASE_URL
        const Cesium = await import('cesium')
        if (cancelled) return
        cesiumRef.current = Cesium

        const imagery = new Cesium.ImageryLayer(
          new Cesium.UrlTemplateImageryProvider({
            url: WMTS_PLAN_IGN,
            maximumLevel: 18,
          }),
        )
        viewer = new Cesium.Viewer(container, {
          baseLayer: imagery,
          animation: false,
          timeline: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          baseLayerPicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: false,
          selectionIndicator: false,
          vrButton: false,
          shouldAnimate: false,
          shadows: false,
          terrainShadows: Cesium.ShadowMode.RECEIVE_ONLY,
          requestRenderMode: true,
          maximumRenderTimeChange: Number.POSITIVE_INFINITY,
          msaaSamples: 1,
          contextOptions: {
            webgl: { alpha: false, antialias: true, preserveDrawingBuffer: true },
          },
        })
        viewerRef.current = viewer
        viewer.scene.globe.enableLighting = true
        viewer.scene.globe.depthTestAgainstTerrain = true
        viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0b1620')
        // Lighter terrain refinement for modest GPUs / software WebGL (fewer tiles, same real DEM).
        viewer.scene.globe.maximumScreenSpaceError = 4
        viewer.scene.globe.tileCacheSize = 80
        viewer.scene.fog.enabled = false
        // Cesium fades day/night lighting out below ~10 000 km by default; keep it at every scale
        // so the terminators and night side stay astronomically consistent when zoomed in.
        viewer.scene.globe.lightingFadeOutDistance = 0
        viewer.scene.globe.lightingFadeInDistance = 1
        const skyAtmosphere = viewer.scene.skyAtmosphere
        atmosphereBaseRef.current = {
          skyLight: skyAtmosphere?.atmosphereLightIntensity ?? 10,
          globeLight: viewer.scene.globe.atmosphereLightIntensity ?? 10,
          skyRayleigh: Cesium.Cartesian3.clone(
            skyAtmosphere?.atmosphereRayleighCoefficient ?? new Cesium.Cartesian3(5.5e-6, 13.0e-6, 28.4e-6),
          ),
          skyMie: Cesium.Cartesian3.clone(
            skyAtmosphere?.atmosphereMieCoefficient ?? new Cesium.Cartesian3(3.63e-6, 3.63e-6, 3.3e-6),
          ),
          globeRayleigh: Cesium.Cartesian3.clone(viewer.scene.globe.atmosphereRayleighCoefficient),
          globeMie: Cesium.Cartesian3.clone(viewer.scene.globe.atmosphereMieCoefficient),
        }
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#05090e')
        viewer.clock.shouldAnimate = false
        viewer.scene.light = new Cesium.SunLight()
        const initial = stateRef.current.initialView
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(initial.lng, initial.lat, initial.altitude),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(pitchDegForAltitude(initial.altitude)), roll: 0 },
        })
        // The default credit bar is hidden by CSS; attributions are rendered by ImmersiveView.
        viewer.creditDisplay.container.style.display = 'none'

        const canvas = viewer.scene.canvas
        onPointerDown = () => {
          pointerDownRef.current = true
        }
        onPointerUp = () => {
          pointerDownRef.current = false
        }
        canvas.addEventListener('pointerdown', onPointerDown)
        window.addEventListener('pointerup', onPointerUp)

        // Auto-rotation around the Earth's polar axis; pauses while the pointer is down.
        let lastFrame = performance.now()
        let lastDrift = 0
        removePreRender = viewer.scene.preRender.addEventListener(() => {
          if (!viewer) return
          const now = performance.now()
          const dt = Math.min(0.1, (now - lastFrame) / 1000)
          lastFrame = now
          const state = stateRef.current
          let needsRender = false

          // Auto rotation around the Earth's polar axis; paused while the pointer is down.
          if (state.immersion.autoRotate && !pointerDownRef.current) {
            const height = viewer.camera.positionCartographic.height
            const altitudeFactor = Math.max(0.05, Math.min(1, height / 700_000))
            viewer.camera.rotate(
              Cesium.Cartesian3.UNIT_Z,
              -0.28 * state.immersion.rotationSpeed * altitudeFactor * dt,
            )
            needsRender = true
          }

          // Optional indicative cloud drift along the 10 m wind of the grid (0 = no invented motion).
          const drift = state.immersion.clouds.drift
          const driftEntries = cloudDriftRef.current
          if (driftEntries.length > 0 && drift > 0) {
            driftClockRef.current += dt
            const t = driftClockRef.current
            const K = 0.00035
            for (const entry of driftEntries) {
              const cosLat = Math.max(0.2, Math.cos((entry.baseLat * Math.PI) / 180))
              const rawLon = (entry.u * drift * K * t) / cosLat + entry.phase * entry.spanLon
              const rawLat = entry.v * drift * K * t + entry.phase * entry.spanLat
              const offLon =
                ((((rawLon + entry.spanLon / 2) % entry.spanLon) + entry.spanLon) % entry.spanLon) - entry.spanLon / 2
              const offLat =
                ((((rawLat + entry.spanLat / 2) % entry.spanLat) + entry.spanLat) % entry.spanLat) - entry.spanLat / 2
              entry.billboard.position = Cesium.Cartesian3.fromDegrees(
                entry.baseLon + offLon,
                entry.baseLat + offLat,
                entry.altitude,
              )
            }
            needsRender = true
          } else if (lastDrift > 0 && driftEntries.length > 0) {
            // Drift switched off: put every volume back on its grid cell.
            for (const entry of driftEntries) {
              entry.billboard.position = Cesium.Cartesian3.fromDegrees(
                entry.baseLon,
                entry.baseLat,
                entry.altitude,
              )
            }
            needsRender = true
          }
          lastDrift = drift

          if (needsRender) viewer.scene.requestRender()
        })

        // Report the geographic centre of the view so astronomy and the timeline stay in sync.
        const emitCenter = () => {
          if (!viewer) return
          const scene = viewer.scene
          const px = new Cesium.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)
          let carto: import('cesium').Cartographic | undefined
          const ray = viewer.camera.getPickRay(px)
          if (ray) {
            const hit = scene.globe.pick(ray, scene)
            if (hit) carto = Cesium.Cartographic.fromCartesian(hit)
          }
          if (!carto) {
            const hit = viewer.camera.pickEllipsoid(px, scene.globe.ellipsoid)
            if (hit) carto = Cesium.Cartographic.fromCartesian(hit)
          }
          if (carto) {
            centerRef.current({
              lng: Cesium.Math.toDegrees(carto.longitude),
              lat: Cesium.Math.toDegrees(carto.latitude),
            })
          }
        }
        removeMoveEnd = viewer.camera.moveEnd.addEventListener(emitCenter)
        emitCenter()

        // Click on the globe: pick the terrain surface and report coordinates to the app.
        viewer.screenSpaceEventHandler.setInputAction(
          (movement: { position: import('cesium').Cartesian2 }) => {
            if (!viewer) return
            const scene = viewer.scene
            let carto: import('cesium').Cartographic | undefined
            const ray = viewer.camera.getPickRay(movement.position)
            if (ray) {
              const hit = scene.globe.pick(ray, scene)
              if (hit) carto = Cesium.Cartographic.fromCartesian(hit)
            }
            if (!carto) {
              const hit = viewer.camera.pickEllipsoid(movement.position, scene.globe.ellipsoid)
              if (hit) carto = Cesium.Cartographic.fromCartesian(hit)
            }
            if (!carto) return
            const coords = {
              lng: Cesium.Math.toDegrees(carto.longitude),
              lat: Cesium.Math.toDegrees(carto.latitude),
            }
            if (stateRef.current.profileMode) {
              addProfileVertex(coords.lng, coords.lat)
              return
            }
            clickRef.current(coords)
          },
          Cesium.ScreenSpaceEventType.LEFT_CLICK,
        )
        viewer.screenSpaceEventHandler.setInputAction(
          () => {
            if (stateRef.current.profileMode) void finishProfile()
          },
          Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
        )

        const probePoint = (target: { lng: number; lat: number } | null) => {
          if (!viewer) return
          const provider = terrainRef.current
          if (!target || !provider) {
            probeRef.current(null)
            return
          }
          const carto = Cesium.Cartographic.fromDegrees(target.lng, target.lat)
          Cesium.sampleTerrain(provider, 12, [carto])
            .then(([sampled]) => {
              if (!cancelled) {
                probeRef.current(sampled && Number.isFinite(sampled.height) ? sampled.height : null)
              }
            })
            .catch(() => {
              if (!cancelled) probeRef.current(null)
            })
        }
        probePointRef.current = probePoint

        // ---- Topographic profile tool: vertices on the globe, real DEM sampled with ArcGIS terrain ----
        let lastProfileHover = -1
        let removeProfileHoverListeners: (() => void) | null = null
        const publishProfile = (status: TopoProfileState['status'], extra: Partial<TopoProfileState> = {}) => {
          profileUpdateRef.current({
            status,
            vertices: [...profileVerticesRef.current],
            draftLengthKm: polylineLengthKm(profileVerticesRef.current),
            ...extra,
          })
        }
        const removeProfileEntities = () => {
          if (!viewer) return
          for (const entity of profileEntitiesRef.current) viewer.entities.remove(entity)
          profileEntitiesRef.current = []
          if (profileLineRef.current) {
            viewer.entities.remove(profileLineRef.current)
            profileLineRef.current = null
          }
          if (profileHoverEntityRef.current) {
            viewer.entities.remove(profileHoverEntityRef.current)
            profileHoverEntityRef.current = null
          }
        }
        const refreshProfileLine = () => {
          if (!viewer) return
          const positions = profileVerticesRef.current.map((vertex) =>
            Cesium.Cartesian3.fromDegrees(vertex.lng, vertex.lat),
          )
          if (!profileLineRef.current) {
            profileLineRef.current = viewer.entities.add({
              polyline: {
                positions,
                width: 3,
                material: Cesium.Color.fromCssColorString('#f2a93b'),
                clampToGround: true,
              },
            })
          } else if (profileLineRef.current.polyline) {
            profileLineRef.current.polyline.positions = new Cesium.ConstantProperty(positions)
          }
        }
        const addProfileVertex = (lng: number, lat: number) => {
          if (!viewer) return
          if (profileVerticesRef.current.length >= 40) return
          profileVerticesRef.current.push({ lng, lat })
          profileEntitiesRef.current.push(
            viewer.entities.add({
              position: Cesium.Cartesian3.fromDegrees(lng, lat),
              point: {
                pixelSize: 7,
                color: Cesium.Color.fromCssColorString('#f2a93b'),
                outlineColor: Cesium.Color.fromCssColorString('#0a1116'),
                outlineWidth: 2,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
            }),
          )
          refreshProfileLine()
          profileRunRef.current++
          profileDataRef.current = null
          if (profileHoverEntityRef.current) profileHoverEntityRef.current.show = false
          publishProfile('drawing')
          viewer.scene.requestRender()
        }
        const setProfileHover = (index: number | null) => {
          if (!viewer) return
          const data = profileDataRef.current
          const entity = profileHoverEntityRef.current
          if (!data || !entity || index == null || index < 0 || index >= data.points.length) {
            if (entity) entity.show = false
            viewer.scene.requestRender()
            return
          }
          const point = data.points[index]
          entity.position = new Cesium.ConstantPositionProperty(
            Cesium.Cartesian3.fromDegrees(
              point.lon,
              point.lat,
              Number.isFinite(point.altitude) ? point.altitude : 0,
            ),
          )
          entity.show = true
          viewer.scene.requestRender()
        }
        const clearProfile = () => {
          profileRunRef.current++
          profileVerticesRef.current = []
          profileDataRef.current = null
          lastProfileHover = -1
          removeProfileEntities()
          publishProfile('drawing')
          viewer?.scene.requestRender()
        }
        const finishProfile = async () => {
          if (!viewer) return
          const vertices = [...profileVerticesRef.current]
          if (vertices.length < 2) return
          const provider = terrainRef.current
          if (!provider) {
            publishProfile('error', { error: 'MNT ArcGIS World Elevation 3D indisponible : profil impossible.' })
            return
          }
          const runId = ++profileRunRef.current
          publishProfile('sampling')
          try {
            const totalKm = polylineLengthKm(vertices)
            // Coarser DEM level on long lines keeps sampling responsive; ~100 m spacing floor on short ones.
            const terrainLevel = totalKm > 80 ? 10 : totalKm > 15 ? 11 : 12
            const samples = samplePolyline(vertices, totalKm, 360, 100)
            const cartographics = samples.map((sample) => Cesium.Cartographic.fromDegrees(sample.lon, sample.lat))
            const sampled = await Cesium.sampleTerrain(provider, terrainLevel, cartographics)
            if (cancelled || runId !== profileRunRef.current || !viewer) return
            const points: ProfileSample[] = samples.map((sample, index) => ({
              ...sample,
              altitude: sampled[index]?.height ?? Number.NaN,
            }))
            const stats = buildProfileStats(points, terrainLevel)
            const cartesians = points.map((point) =>
              Cesium.Cartesian3.fromDegrees(
                point.lon,
                point.lat,
                Number.isFinite(point.altitude) ? point.altitude : 0,
              ),
            )
            profileDataRef.current = { points, cartesians }
            if (!profileHoverEntityRef.current) {
              profileHoverEntityRef.current = viewer.entities.add({
                show: false,
                point: {
                  pixelSize: 10,
                  color: Cesium.Color.fromCssColorString('#ffffff'),
                  outlineColor: Cesium.Color.fromCssColorString('#f2a93b'),
                  outlineWidth: 2,
                  disableDepthTestDistance: Number.POSITIVE_INFINITY,
                  heightReference: Cesium.HeightReference.NONE,
                },
              })
            }
            publishProfile('ready', { profile: { points, stats, terrainLevel } })
            viewer.scene.requestRender()
          } catch (error) {
            if (cancelled || runId !== profileRunRef.current) return
            console.warn('[v0] profile-error', error)
            publishProfile('error', { error: 'Échantillonnage du MNT impossible pour ce tracé.' })
          }
        }
        // Map → chart hover sync: nearest profile sample under the pointer (14 px tolerance).
        const onCanvasHover = (event: MouseEvent) => {
          if (!viewer) return
          const data = profileDataRef.current
          if (!data) return
          const rect = viewer.scene.canvas.getBoundingClientRect()
          const x = event.clientX - rect.left
          const y = event.clientY - rect.top
          let best = -1
          let bestDistance = 14
          for (let i = 0; i < data.cartesians.length; i++) {
            const windowPoint = Cesium.SceneTransforms.worldToWindowCoordinates(viewer.scene, data.cartesians[i])
            if (!windowPoint) continue
            const d = Math.hypot(windowPoint.x - x, windowPoint.y - y)
            if (d < bestDistance) {
              bestDistance = d
              best = i
            }
          }
          if (best !== lastProfileHover) {
            lastProfileHover = best
            profileHoverRef.current(best >= 0 ? best : null)
          }
        }
        const onCanvasLeave = () => {
          if (lastProfileHover !== -1) {
            lastProfileHover = -1
            profileHoverRef.current(null)
          }
        }
        viewer.scene.canvas.addEventListener('mousemove', onCanvasHover)
        viewer.scene.canvas.addEventListener('mouseleave', onCanvasLeave)
        removeProfileHoverListeners = () => {
          const canvasEl = viewer?.scene.canvas
          if (!canvasEl) return
          canvasEl.removeEventListener('mousemove', onCanvasHover)
          canvasEl.removeEventListener('mouseleave', onCanvasLeave)
        }
        profileCleanupRef.current = removeProfileHoverListeners

        const controller: CesiumController = {
          resetCamera: () => {
            if (!viewer) return
            const view = stateRef.current.initialView
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.fromDegrees(view.lng, view.lat, view.altitude),
              orientation: {
                heading: 0,
                pitch: Cesium.Math.toRadians(pitchDegForAltitude(view.altitude)),
                roll: 0,
              },
              duration: 1.4,
            })
          },
          viewGlobal: () => {
            if (!viewer) return
            const target = stateRef.current.center
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.fromDegrees(target.lng, 22, 19_000_000),
              orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
              duration: 1.6,
            })
          },
          viewRegional: () => {
            if (!viewer) return
            const target = stateRef.current.point ?? stateRef.current.center
            const altitude = altitudeForZoom(6.5)
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.fromDegrees(target.lng, target.lat, altitude),
              orientation: {
                heading: 0,
                pitch: Cesium.Math.toRadians(pitchDegForAltitude(altitude)),
                roll: 0,
              },
              duration: 1.5,
            })
          },
          viewOblique: () => {
            if (!viewer) return
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.clone(viewer.camera.positionWC),
              orientation: { heading: viewer.camera.heading, pitch: Cesium.Math.toRadians(-40), roll: 0 },
              duration: 1.0,
            })
          },
          viewTopDown: () => {
            if (!viewer) return
            viewer.camera.flyTo({
              destination: Cesium.Cartesian3.clone(viewer.camera.positionWC),
              orientation: { heading: viewer.camera.heading, pitch: Cesium.Math.toRadians(-88), roll: 0 },
              duration: 1.0,
            })
          },
          profile: {
            finish: () => void finishProfile(),
            clear: clearProfile,
            hover: setProfileHover,
          },
        }
        controllerRef.current(controller)
        viewer.scene.requestRender()
        setViewerReady(true)

        // Real elevation data: ArcGIS World Elevation 3D (no token required).
        Cesium.ArcGISTiledElevationTerrainProvider.fromUrl(ARCGIS_TERRAIN_URL)
          .then((provider) => {
            if (cancelled || !viewer) return
            terrainRef.current = provider
            setTerrainReady(true)
            probePoint(stateRef.current.point)
          })
          .catch((error) => {
            console.warn('[v0] terrain-provider-error', error)
            errorRef.current('Relief ArcGIS World Elevation indisponible : affichage sur ellipsoïde.')
          })
      } catch (error) {
        console.warn('[v0] cesium-init-error', error)
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Initialisation de Cesium impossible'
          setFailure(message)
          errorRef.current(message)
        }
      }
    })()

    return () => {
      cancelled = true
      controllerRef.current(null)
      probePointRef.current = null
      if (removePreRender) removePreRender()
      if (removeMoveEnd) removeMoveEnd()
      profileCleanupRef.current?.()
      profileVerticesRef.current = []
      profileDataRef.current = null
      profileEntitiesRef.current = []
      profileLineRef.current = null
      profileHoverEntityRef.current = null
      const canvas = viewer?.scene.canvas
      if (canvas && onPointerDown) canvas.removeEventListener('pointerdown', onPointerDown)
      if (onPointerUp) window.removeEventListener('pointerup', onPointerUp)
      cloudCollectionRef.current = null
      cloudDriftRef.current = []
      terrainRef.current = null
      viewerRef.current = null
      if (viewer) {
        try {
          viewer.destroy()
        } catch (error) {
          console.warn('[v0] cesium-destroy-error', error)
        }
      }
      viewer = null
    }
  }, [])

  // Terrain provider, vertical exaggeration, detail quality and cloud-free shadow setup.
  useEffect(() => {
    if (!viewerReady) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return
    const provider = terrainRef.current
    viewer.terrainProvider =
      immersion.terrainEnabled && provider ? provider : new Cesium.EllipsoidTerrainProvider()
    viewer.scene.verticalExaggeration = Math.max(0.1, exaggeration)
    viewer.scene.verticalExaggerationRelativeHeight = 0
    // Quality mode really changes terrain refinement (screen-space error target).
    viewer.scene.globe.maximumScreenSpaceError =
      immersion.quality === 'scientific' ? 2 : immersion.quality === 'performance' ? 6 : 4
    viewer.scene.requestRender()
    if (terrainRef.current) probePointRef.current?.(stateRef.current.point)
  }, [viewerReady, terrainReady, exaggeration, immersion.terrainEnabled, immersion.quality])

  // Time and lighting: clock follows the selected hour (IANA time zone aware), SunLight gives the
  // astronomical day/night terminator, controls scale sun/moon/ambient/contrast, optional lunar simulation.
  useEffect(() => {
    if (!viewerReady || !selectedTime) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return
    viewer.clock.currentTime = Cesium.JulianDate.fromDate(localIsoToDate(selectedTime, timeZone))
    viewer.clock.shouldAnimate = false
    if (viewer.scene.sun) viewer.scene.sun.show = immersion.sunEnabled
    if (viewer.scene.moon) viewer.scene.moon.show = immersion.moonEnabled

    const light = immersion.lighting
    const contrast = Math.max(0.2, light.contrast)
    // Ambient / diffuse multiplier of the terrain shading (real Cesium globe property).
    viewer.scene.globe.lambertDiffuseMultiplier = Math.max(0.05, light.ambient)

    const moonlight = estimateMoonlight(astronomy, center.lat, center.lng)
    const sunAbove = astronomy.sun.position.altitudeDeg > -0.5
    const moonActive = immersion.moonLightEnabled && moonlight.active && light.moonIntensity > 0

    if (!sunAbove && moonActive) {
      const [x, y, z] = moonlight.toMoon
      viewer.scene.light = new Cesium.DirectionalLight({
        direction: new Cesium.Cartesian3(-x, -y, -z),
        color: Cesium.Color.fromCssColorString('#c7d8ff'),
        intensity:
          (0.35 + 1.6 * moonlight.intensity) * light.moonIntensity * (0.6 + 0.4 * contrast) +
          0.18 * light.ambient,
      })
    } else if (!sunAbove) {
      // No direct sunlight and no lunar lighting: a faint sky-glow keeps the ambient control meaningful.
      viewer.scene.light = new Cesium.DirectionalLight({
        direction: new Cesium.Cartesian3(0, 0, -1),
        color: Cesium.Color.fromCssColorString('#6d86b8'),
        intensity: 0.04 + 0.2 * light.ambient * (1.15 - 0.35 * Math.min(contrast, 2)),
      })
    } else {
      viewer.scene.light = new Cesium.SunLight({
        intensity: 2 * light.sunIntensity * contrast + 0.2 * light.ambient,
      })
    }
    viewer.scene.requestRender()
  }, [
    viewerReady,
    selectedTime,
    timeZone,
    astronomy,
    center.lat,
    center.lng,
    immersion.sunEnabled,
    immersion.moonEnabled,
    immersion.moonLightEnabled,
    immersion.lighting,
  ])

  // Atmosphere controls: real Cesium SkyAtmosphere / Globe atmosphere properties.
  useEffect(() => {
    if (!viewerReady) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return
    const base = atmosphereBaseRef.current
    const a = immersion.atmosphere
    const sky = viewer.scene.skyAtmosphere
    const globe = viewer.scene.globe
    if (sky) {
      sky.show = a.enabled
      if (base) {
        sky.atmosphereLightIntensity = base.skyLight * a.intensity
        sky.hueShift = a.hue
        sky.atmosphereRayleighCoefficient = Cesium.Cartesian3.multiplyByScalar(
          base.skyRayleigh,
          a.haze,
          new Cesium.Cartesian3(),
        )
        sky.atmosphereMieCoefficient = Cesium.Cartesian3.multiplyByScalar(
          base.skyMie,
          a.haze,
          new Cesium.Cartesian3(),
        )
      }
    }
    globe.showGroundAtmosphere = a.enabled
    if (base) {
      globe.atmosphereLightIntensity = base.globeLight * a.horizon * a.intensity
      globe.atmosphereRayleighCoefficient = Cesium.Cartesian3.multiplyByScalar(
        base.globeRayleigh,
        a.haze,
        new Cesium.Cartesian3(),
      )
      globe.atmosphereMieCoefficient = Cesium.Cartesian3.multiplyByScalar(
        base.globeMie,
        a.haze,
        new Cesium.Cartesian3(),
      )
    }
    viewer.scene.requestRender()
  }, [viewerReady, immersion.atmosphere])

  // Native Cesium terrain shadow maps: relief casts shadows away from the sun (length varies with sun elevation).
  useEffect(() => {
    if (!viewerReady) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return
    const enabled = immersion.lighting.shadows
    viewer.shadows = enabled
    viewer.terrainShadows = enabled ? Cesium.ShadowMode.ENABLED : Cesium.ShadowMode.RECEIVE_ONLY
    viewer.scene.requestRender()
  }, [viewerReady, immersion.lighting.shadows])

  // Night-time dimming: imagery layers and billboards are not lit by Cesium's SunLight, so the
  // weather overlays are shaded with the same solar/moon geometry (clearly a display convention).
  const dayFactor = Math.max(0, Math.min(1, (astronomy.sun.position.altitudeDeg + 6) / 12))
  const moonEstimate = estimateMoonlight(astronomy, center.lat, center.lng)
  const moonGlow = immersion.moonLightEnabled && moonEstimate.active ? moonEstimate.intensity : 0
  const cloudBrightness = Math.max(0.2, Math.min(1, 0.24 + 0.76 * dayFactor + 0.42 * moonGlow))
  const cloudVisibility = Math.max(0.32, Math.min(1, 0.4 + 0.6 * dayFactor + 0.36 * moonGlow))

  // 3D cloud layers: data-driven volumes at schematic altitudes, one billboard set per band.
  useEffect(() => {
    if (!viewerReady) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return

    cloudDriftRef.current = []
    driftClockRef.current = 0
    if (cloudCollectionRef.current) {
      viewer.scene.primitives.remove(cloudCollectionRef.current)
      cloudCollectionRef.current = null
      viewer.scene.requestRender()
    }
    if (!grid) return

    const urls = puffUrlsRef.current
    if (!urls.dense) urls.dense = createPuffDataUrl('dense')
    if (!urls.wispy) urls.wispy = createPuffDataUrl('wispy')

    const qualityFactor = immersion.quality === 'performance' ? 0.7 : immersion.quality === 'scientific' ? 1.1 : 1
    const diameterScale = immersion.clouds.scale * (immersion.quality === 'performance' ? 0.85 : 1)
    const densityScale = immersion.clouds.density * qualityFactor

    const stateById = new Map(layers.map((layer) => [layer.id, layer]))
    const times = grid.times.length
    const safeTime = Math.max(0, Math.min(times - 1, timeIndex))
    const base = safeTime * grid.cells
    const stepLon = (grid.east - grid.west) / Math.max(1, grid.cols - 1)
    const stepLat = (grid.north - grid.south) / Math.max(1, grid.rows - 1)

    const collection = new Cesium.BillboardCollection({ scene: viewer.scene })
    const driftEntries: CloudDriftEntry[] = []

    for (const config of CLOUD_LAYERS) {
      const layerState = stateById.get(config.id)
      if (!layerState?.visible || layerState.opacity <= 0.02) continue
      const data = grid.values[config.variable]
      const speeds = grid.values.wind_speed_10m
      const directions = grid.values.wind_direction_10m
      const image = config.texture === 'dense' ? urls.dense : urls.wispy
      for (let row = 0; row < grid.rows; row++) {
        const lat = grid.north - row * stepLat
        const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180))
        for (let col = 0; col < grid.cols; col++) {
          const cell = row * grid.cols + col
          const cover = data[base + cell]
          // Density control also gates the faintest cells (visual density, not a data change).
          if (!Number.isFinite(cover) || cover < 8) continue
          if (cover < 8 + 10 * Math.max(0, 1 - densityScale) && densityScale < 1) continue
          const lon = grid.west + col * stepLon
          const seed = cell + config.altitude
          const diameterKm =
            Math.max(stepLon * 111.32 * cosLat, stepLat * 110.57) *
            config.sizeScale *
            (0.85 + 0.35 * (cover / 100)) *
            diameterScale
          const alpha = Math.max(
            0,
            Math.min(1, (cover / 100) * layerState.opacity * config.alphaScale * cloudVisibility * densityScale),
          )
          const baseTint = Cesium.Color.fromCssColorString(config.tint)
          const tint = new Cesium.Color(
            baseTint.red * cloudBrightness,
            baseTint.green * cloudBrightness,
            baseTint.blue * cloudBrightness,
            1,
          )
          const altitude = config.altitude + (jitter(seed) - 0.5) * 140
          const billboard = collection.add({
            image,
            position: Cesium.Cartesian3.fromDegrees(lon, lat, altitude),
            width: diameterKm * 1000,
            height: diameterKm * 1000,
            sizeInMeters: true,
            color: tint.withAlpha(alpha),
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: Cesium.VerticalOrigin.CENTER,
          })

          const speed = speeds[base + cell]
          const direction = directions[base + cell]
          if (Number.isFinite(speed) && Number.isFinite(direction)) {
            const dirRad = (direction * Math.PI) / 180
            driftEntries.push({
              billboard,
              baseLon: lon,
              baseLat: lat,
              altitude,
              // Meteorological direction is where the wind comes from: flow moves towards dir + 180°.
              u: -speed * Math.sin(dirRad),
              v: -speed * Math.cos(dirRad),
              spanLon: stepLon * 0.5,
              spanLat: stepLat * 0.5,
              phase: jitter(seed + 7),
            })
          }
        }
      }
    }

    if (collection.length === 0) {
      viewer.scene.primitives.remove(collection)
      return
    }
    viewer.scene.primitives.add(collection)
    cloudCollectionRef.current = collection
    cloudDriftRef.current = driftEntries
    driftClockRef.current = 0
    viewer.scene.requestRender()
  }, [
    viewerReady,
    grid,
    timeIndex,
    layers,
    cloudBrightness,
    cloudVisibility,
    immersion.clouds.scale,
    immersion.clouds.density,
    immersion.quality,
  ])

  // Fly to a searched place while the globe is active.
  useEffect(() => {
    if (!viewerReady || !flyTo) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (!Cesium || !viewer) return
    const altitude = altitudeForZoom(Math.min(flyTo.zoom, 7.5))
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(flyTo.lng, flyTo.lat, altitude),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(pitchDegForAltitude(altitude)), roll: 0 },
      duration: 2.0,
    })
  }, [viewerReady, flyTo])

  // Terrain altitude probe for the selected point (real DEM value from ArcGIS World Elevation).
  useEffect(() => {
    if (!viewerReady) return
    probePointRef.current?.(point)
  }, [viewerReady, terrainReady, point])

  return (
    <div className="absolute inset-0 bg-[#05090e]">
      <div ref={containerRef} className="h-full w-full" aria-label="Globe terrestre 3D interactif" />

      {!viewerReady && !failure && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#05090e]">
          <div className="flex items-center gap-2 rounded-full border border-hairline bg-panel/95 px-3.5 py-1.5 text-xs text-foreground shadow-xl">
            <Loader2 className="size-3.5 animate-spin text-signal" aria-hidden />
            Chargement du globe 3D (CesiumJS)…
          </div>
        </div>
      )}

      {failure && (
        <div
          role="alert"
          className={cn(
            'absolute left-1/2 top-1/2 z-20 w-[330px] -translate-x-1/2 -translate-y-1/2 rounded-lg',
            'border border-hairline bg-panel/95 p-4 text-center shadow-2xl backdrop-blur-md',
          )}
        >
          <p className="text-sm font-medium text-foreground">La vue immersive ne peut pas s’afficher</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{failure}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            WebGL2 est requis pour CesiumJS. Les vues 2D et relief 3D restent disponibles.
          </p>
        </div>
      )}
    </div>
  )
}
