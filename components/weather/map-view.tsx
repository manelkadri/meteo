'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { Globe2, Loader2, Maximize2, Minus, Mountain, Plus } from 'lucide-react'
import type { GeoJSONSource, ImageSource, Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl'
import {
  LAYERS,
  RASTER_LAYER_IDS,
  type LayerId,
  type LayerState,
  type WindAnimationState,
} from '@/lib/weather/catalog'
import { FRANCE_BOUNDS, type ViewportInfo, type WeatherGrid } from '@/lib/weather/grid'
import { renderRasterLayer } from '@/lib/weather/palette'
import { formatCoords, fmt } from '@/lib/weather/time'
import type { BasemapId, ViewMode } from '@/lib/weather/basemaps'
import { WindParticles } from './wind-particles'
import { cn } from '@/lib/utils'

export type MapInstance = MlMap
type MaplibreModule = typeof import('maplibre-gl')

export interface FlyTarget {
  lng: number
  lat: number
  zoom: number
  key: number
}

interface MapViewProps {
  grid: WeatherGrid | null
  gridLoading: boolean
  gridError: string | null
  layers: LayerState[]
  timeIndex: number
  basemap: BasemapId
  viewMode: ViewMode
  exaggeration: number
  hillshade: boolean
  sunDirection: number
  sunStrength: number
  outline: GeoJSON.FeatureCollection | null
  point: { lng: number; lat: number } | null
  flyTo: FlyTarget | null
  windAnim: WindAnimationState
  onMapClick: (coords: { lng: number; lat: number }) => void
  onViewModeChange: (mode: ViewMode) => void
  onMapReady: (map: MapInstance | null) => void
  onRetry: () => void
  onViewChange: (view: ViewportInfo) => void
}

const WMTS_TEMPLATE = (layer: string, format: string) =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`

const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

const ARROW_COLORS = ['#3e7c96', '#2a99b2', '#e0a233', '#dc6836', '#ab2d44', '#7c1f3e']

const BASE_LAYER_IDS: Record<BasemapId, string> = {
  osm: 'base-osm',
  'plan-ign': 'base-ign',
  ortho: 'base-ortho',
}

type ImageCoordinates = [[number, number], [number, number], [number, number], [number, number]]

function createWindArrow(color: string): ImageData {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return new ImageData(size, size)
  ctx.translate(size / 2, size / 2)
  ctx.beginPath()
  ctx.moveTo(0, -23)
  ctx.lineTo(13, -4)
  ctx.lineTo(5, -4)
  ctx.lineTo(5, 21)
  ctx.lineTo(-5, 21)
  ctx.lineTo(-5, -4)
  ctx.lineTo(-13, -4)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 5
  ctx.strokeStyle = 'rgba(252, 253, 254, 0.92)'
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fill()
  return ctx.getImageData(0, 0, size, size)
}

function buildWindGeoJSON(grid: WeatherGrid, timeIndex: number): GeoJSON.FeatureCollection {
  const { cells } = grid
  const base = timeIndex * cells
  const features: GeoJSON.Feature[] = []
  for (let i = 0; i < cells; i++) {
    const speed = grid.values.wind_speed_10m[base + i]
    const direction = grid.values.wind_direction_10m[base + i]
    if (!Number.isFinite(speed) || !Number.isFinite(direction)) continue
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [grid.lons[i], grid.lats[i]] },
      properties: { speed: Math.round(speed), rot: direction + 180 },
    })
  }
  return { type: 'FeatureCollection', features }
}

export function MapView({
  grid,
  gridLoading,
  gridError,
  layers,
  timeIndex,
  basemap,
  viewMode,
  exaggeration,
  hillshade,
  sunDirection,
  sunStrength,
  outline,
  point,
  flyTo,
  windAnim,
  onMapClick,
  onViewModeChange,
  onMapReady,
  onRetry,
  onViewChange,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const maplibreRef = useRef<MaplibreModule | null>(null)
  const markerRef = useRef<MlMarker | null>(null)
  const canvasesRef = useRef<Partial<Record<LayerId, HTMLCanvasElement>>>({})
  const prevModeRef = useRef<ViewMode | null>(null)
  const zoomBefore3dRef = useRef<number | null>(null)
  const coordsRef = useRef<HTMLSpanElement>(null)
  const zoomRef = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)
  const [mapFailure, setMapFailure] = useState<string | null>(null)

  const [mapInstance, setMapInstance] = useState<MlMap | null>(null)
  const clickRef = useRef(onMapClick)
  const readyCallbackRef = useRef(onMapReady)
  const viewChangeRef = useRef(onViewChange)
  const basemapRef = useRef(basemap)

  useEffect(() => {
    clickRef.current = onMapClick
  }, [onMapClick])
  useEffect(() => {
    readyCallbackRef.current = onMapReady
  }, [onMapReady])
  useEffect(() => {
    viewChangeRef.current = onViewChange
  }, [onViewChange])
  useEffect(() => {
    basemapRef.current = basemap
  }, [basemap])

  useEffect(() => {
    let cancelled = false
    let map: MlMap | null = null
    const container = containerRef.current
    if (!container) return

    void (async () => {
      const maplibregl = await import('maplibre-gl')
      if (cancelled) return
      maplibreRef.current = maplibregl
      // The worker ships as a static asset so Turbopack does not have to resolve it.
      maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')

      const style: StyleSpecification = {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© OpenStreetMap contributors',
          },
          ign: {
            type: 'raster',
            tiles: [WMTS_TEMPLATE('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png')],
            tileSize: 256,
            maxzoom: 18,
            attribution: '© IGN – Géoplateforme',
          },
          ortho: {
            type: 'raster',
            tiles: [WMTS_TEMPLATE('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg')],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© IGN – Géoplateforme',
          },
          terrain: {
            type: 'raster-dem',
            url: 'https://tiles.mapterhorn.com/tilejson.json',
            tileSize: 512,
          },
          'terrain-hillshade': {
            type: 'raster-dem',
            url: 'https://tiles.mapterhorn.com/tilejson.json',
            tileSize: 512,
          },
          outline: { type: 'geojson', data: EMPTY_FC },
          'wind-source': { type: 'geojson', data: EMPTY_FC },
        },
        layers: [
          {
            id: 'base-osm',
            type: 'raster',
            source: 'osm',
            layout: { visibility: basemapRef.current === 'osm' ? 'visible' : 'none' },
            paint: { 'raster-saturation': -0.16, 'raster-contrast': 0.04 },
          },
          {
            id: 'base-ign',
            type: 'raster',
            source: 'ign',
            layout: { visibility: basemapRef.current === 'plan-ign' ? 'visible' : 'none' },
            paint: { 'raster-saturation': -0.1 },
          },
          {
            id: 'base-ortho',
            type: 'raster',
            source: 'ortho',
            layout: { visibility: basemapRef.current === 'ortho' ? 'visible' : 'none' },
            paint: { 'raster-saturation': -0.08 },
          },
          {
            id: 'relief-hillshade',
            type: 'hillshade',
            source: 'terrain-hillshade',
            layout: { visibility: 'none' },
            paint: {
              'hillshade-exaggeration': 0.5,
              'hillshade-shadow-color': '#16242c',
              'hillshade-highlight-color': '#fffaf0',
              'hillshade-accent-color': '#0b1116',
            },
          },
          {
            id: 'country-outline',
            type: 'line',
            source: 'outline',
            paint: {
              'line-color': '#0b151b',
              'line-width': 1.1,
              'line-dasharray': [3, 2.4],
              'line-opacity': 0.55,
            },
          },
        ],
      }

      try {
        map = new maplibregl.Map({
          container,
          style,
          bounds: FRANCE_BOUNDS,
          fitBoundsOptions: { padding: 18 },
          minZoom: 4.2,
          maxZoom: 14,
          maxPitch: 72,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
        })
      } catch (error) {
        if (!cancelled) {
          console.warn('[v0] map-init-error', error)
          setMapFailure(error instanceof Error ? error.message : 'Initialisation de la carte impossible')
        }
        return
      }
      mapRef.current = map

      const emitViewport = () => {
        if (!map) return
        const bounds = map.getBounds()
        viewChangeRef.current({
          bounds: {
            west: bounds.getWest(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            north: bounds.getNorth(),
          },
          zoom: map.getZoom(),
          center: { lng: map.getCenter().lng, lat: map.getCenter().lat },
        })
      }

      map.on('load', () => {
        if (!map) return
        ARROW_COLORS.forEach((color, index) => {
          map!.addImage(`wind-arrow-${index}`, createWindArrow(color))
        })
        map.addLayer(
          {
            id: 'wind-arrows',
            type: 'symbol',
            source: 'wind-source',
            layout: {
              'icon-image': [
                'step',
                ['get', 'speed'],
                'wind-arrow-0',
                10,
                'wind-arrow-1',
                20,
                'wind-arrow-2',
                35,
                'wind-arrow-3',
                55,
                'wind-arrow-4',
                80,
                'wind-arrow-5',
              ],
              'icon-size': [
                'interpolate',
                ['linear'],
                ['get', 'speed'],
                0,
                0.3,
                20,
                0.38,
                45,
                0.48,
                80,
                0.6,
              ],
              'icon-rotate': ['get', 'rot'],
              'icon-rotation-alignment': 'map',
              'icon-pitch-alignment': 'map',
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
            paint: {
              'icon-opacity': 0.95,
            },
          },
          'country-outline',
        )
        if (zoomRef.current) zoomRef.current.textContent = `z ${fmt(map.getZoom(), 1)}`
        setMapInstance(map)
        setReady(true)
        readyCallbackRef.current?.(map)
        emitViewport()
      })

      map.on('moveend', emitViewport)
      map.on('click', (event) => {
        clickRef.current({ lng: event.lngLat.lng, lat: event.lngLat.lat })
      })
      map.on('mousemove', (event) => {
        if (coordsRef.current) coordsRef.current.textContent = formatCoords(event.lngLat.lng, event.lngLat.lat)
      })
      map.on('mouseout', () => {
        if (coordsRef.current) coordsRef.current.textContent = 'France métropolitaine'
      })
      map.on('zoom', () => {
        if (zoomRef.current && map) zoomRef.current.textContent = `z ${fmt(map.getZoom(), 1)}`
      })
      map.on('error', (event) => {
        console.warn('[v0] map-error', event.error?.message ?? event)
      })
    })()

    return () => {
      cancelled = true
      markerRef.current?.remove()
      markerRef.current = null
      readyCallbackRef.current?.(null)
      mapRef.current = null
      if (map) map.remove()
      map = null
    }
  }, [])

  // Basemap visibility
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    for (const [id, layerId] of Object.entries(BASE_LAYER_IDS)) {
      map.setLayoutProperty(layerId, 'visibility', id === basemap ? 'visible' : 'none')
    }
  }, [basemap, ready])

  // Terrain, hillshade and 2D/3D pitch
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (viewMode === '3d') {
      map.setTerrain({ source: 'terrain', exaggeration })
      map.setLayoutProperty('relief-hillshade', 'visibility', hillshade ? 'visible' : 'none')
    } else {
      map.setTerrain(null)
      map.setLayoutProperty('relief-hillshade', 'visibility', 'none')
    }
    if (prevModeRef.current !== viewMode) {
      if (viewMode === '3d') {
        zoomBefore3dRef.current = map.getZoom()
        map.easeTo({ pitch: 52, zoom: Math.min(map.getZoom() + 0.3, 11), duration: 800 })
      } else {
        map.easeTo({ pitch: 0, zoom: zoomBefore3dRef.current ?? map.getZoom(), duration: 650 })
        zoomBefore3dRef.current = null
      }
      prevModeRef.current = viewMode
    }
  }, [ready, viewMode, exaggeration, hillshade])

  // Sun-driven relief shading: light azimuth and strength follow SunCalc.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setPaintProperty('relief-hillshade', 'hillshade-illumination-direction', sunDirection)
    map.setPaintProperty('relief-hillshade', 'hillshade-exaggeration', 0.12 + 0.5 * sunStrength)
  }, [ready, sunDirection, sunStrength])

  // France outline (cosmetic, no longer a data mask)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !outline) return
    const source = map.getSource('outline') as GeoJSONSource | undefined
    source?.setData(outline)
  }, [outline, ready])

  // Selected point marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (!point) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    if (!markerRef.current) {
      const maplibregl = maplibreRef.current
      if (!maplibregl) return
      const element = document.createElement('div')
      element.className = 'mc-marker'
      markerRef.current = new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([point.lng, point.lat])
        .addTo(map)
    } else {
      markerRef.current.setLngLat([point.lng, point.lat])
    }
  }, [point, ready])

  // Fly to a searched place
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !flyTo) return
    map.flyTo({
      center: [flyTo.lng, flyTo.lat],
      zoom: flyTo.zoom,
      duration: 1300,
      essential: true,
    })
  }, [flyTo, ready])

  // Weather layers: raster images for the displayed zone, stack order, opacity, wind arrows
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const stateById = new Map(layers.map((l) => [l.id, l]))

    if (!grid) {
      // Never keep the previous zone's colours on screen while a new grid is loading.
      for (const id of RASTER_LAYER_IDS) {
        if (map.getLayer(`w-${id}`)) map.setLayoutProperty(`w-${id}`, 'visibility', 'none')
      }
      const windSource = map.getSource('wind-source') as GeoJSONSource | undefined
      windSource?.setData(EMPTY_FC)
      return
    }

    const timeCount = grid.times.length
    const safeTime = Math.max(0, Math.min(timeCount - 1, timeIndex))
    const coords: ImageCoordinates = [
      [grid.west, grid.north],
      [grid.east, grid.north],
      [grid.east, grid.south],
      [grid.west, grid.south],
    ]

    for (const id of RASTER_LAYER_IDS) {
      const def = LAYERS[id]
      const state = stateById.get(id)
      if (!state) continue
      const sourceId = `w-${id}`
      const layerId = `w-${id}`
      let canvas = canvasesRef.current[id]
      if (!canvas) {
        canvas = document.createElement('canvas')
        canvasesRef.current[id] = canvas
      }
      if (!map.getSource(sourceId)) {
        renderRasterLayer(def, grid, safeTime, canvas)
        map.addSource(sourceId, { type: 'image', url: canvas.toDataURL('image/png'), coordinates: coords })
        map.addLayer(
          {
            id: layerId,
            type: 'raster',
            source: sourceId,
            layout: { visibility: state.visible ? 'visible' : 'none' },
            paint: {
              'raster-opacity': state.opacity,
              'raster-fade-duration': 0,
              'raster-resampling': 'linear',
            },
          },
          'wind-arrows',
        )
      } else {
        if (state.visible) {
          renderRasterLayer(def, grid, safeTime, canvas)
          const source = map.getSource(sourceId) as ImageSource
          source.updateImage({ image: canvas, coordinates: coords })
        }
        map.setLayoutProperty(layerId, 'visibility', state.visible ? 'visible' : 'none')
        map.setPaintProperty(layerId, 'raster-opacity', state.opacity)
      }
    }

    // Bottom of the stack first: each layer is inserted just below the wind arrows.
    for (let i = layers.length - 1; i >= 0; i--) {
      const id = layers[i].id
      if (LAYERS[id].kind === 'raster' && map.getLayer(`w-${id}`)) {
        map.moveLayer(`w-${id}`, 'wind-arrows')
      }
    }

    const windState = stateById.get('wind')
    if (windState && map.getLayer('wind-arrows')) {
      map.setLayoutProperty('wind-arrows', 'visibility', windState.visible ? 'visible' : 'none')
      map.setPaintProperty('wind-arrows', 'icon-opacity', windState.opacity)
      const windSource = map.getSource('wind-source') as GeoJSONSource | undefined
      windSource?.setData(windState.visible ? buildWindGeoJSON(grid, safeTime) : EMPTY_FC)
    }
  }, [ready, grid, timeIndex, layers])

  const particlesState = layers.find((layer) => layer.id === 'wind-particles')

  function recenter() {
    const map = mapRef.current
    if (!map) return
    map.fitBounds(FRANCE_BOUNDS, {
      padding: 18,
      duration: 700,
      pitch: viewMode === '3d' ? 52 : 0,
    })
  }

  return (
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        role="region"
        aria-label="Carte météo interactive"
        className="h-full w-full bg-[#dfe6e4]"
      />

      <WindParticles
        map={mapInstance}
        grid={grid}
        timeIndex={timeIndex}
        visible={particlesState?.visible ?? false}
        opacity={particlesState?.opacity ?? 0.9}
        speed={windAnim.speed}
        density={windAnim.density}
        playing={windAnim.playing}
      />

      {/* 2D / Relief 3D / Immersif switch */}
      <div className="absolute left-3 top-3 z-20 flex items-center gap-0.5 rounded-md border border-hairline bg-panel/90 p-0.5 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={() => onViewModeChange('2d')}
          aria-pressed={viewMode === '2d'}
          className={cn(
            'flex h-7 items-center rounded-[4px] px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
            viewMode === '2d'
              ? 'bg-signal text-signal-ink'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          2D
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('3d')}
          aria-pressed={viewMode === '3d'}
          className={cn(
            'flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
            viewMode === '3d'
              ? 'bg-signal text-signal-ink'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <Mountain className="size-3" aria-hidden />
          Relief 3D
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('immersive')}
          aria-label="Vue immersive (globe Cesium)"
          title="Vue immersive (globe Cesium)"
          className="flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Globe2 className="size-3" aria-hidden />
          Immersif
        </button>
      </div>

      {/* Zoom / recenter */}
      <div className="absolute left-3 top-[52px] z-20 flex flex-col divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-panel/90 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoomer"
          className="grid size-8 place-items-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Dézoomer"
          className="grid size-8 place-items-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={recenter}
          aria-label="Recentrer la carte sur la France métropolitaine"
          className="grid size-8 place-items-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Maximize2 className="size-3.5" aria-hidden />
        </button>
      </div>

      {mapFailure && (
        <div
          role="alert"
          className="absolute left-1/2 top-1/2 z-20 w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-hairline bg-panel/95 p-4 text-center shadow-2xl backdrop-blur-md"
        >
          <p className="text-sm font-medium text-foreground">La carte ne peut pas s’afficher ici</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            WebGL2 est nécessaire pour le rendu cartographique. Ouvrez l’application dans Chrome, Firefox ou Edge à
            jour, avec l’accélération graphique activée. Les panneaux et la barre du temps restent consultables.
          </p>
        </div>
      )}

      {gridLoading && (
        <div className="mc-enter absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-hairline bg-panel/95 px-3.5 py-1.5 text-xs text-foreground shadow-xl">
          <Loader2 className="size-3.5 animate-spin text-signal" aria-hidden />
          Chargement des prévisions pour la zone affichée…
        </div>
      )}

      {gridError && !grid && (
        <div
          role="alert"
          className="mc-enter absolute left-1/2 top-1/2 z-20 w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-hairline bg-panel/95 p-4 text-center shadow-2xl backdrop-blur-md"
        >
          <p className="text-sm font-medium text-foreground">Prévisions indisponibles pour cette zone</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{gridError}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            La carte reste utilisable avec ses fonds ; déplacez-la ou réessayez.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex h-8 items-center rounded-md bg-signal px-3 text-xs font-medium text-signal-ink transition-colors hover:bg-signal/85"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Coordinates + attribution strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-7 items-center justify-between gap-3 border-t border-hairline/70 bg-chassis/85 px-3 font-mono text-[10px] text-muted-foreground backdrop-blur-sm">
        <div className="flex shrink-0 items-center gap-3">
          <span ref={coordsRef} className="tabular-nums text-foreground/80">
            France métropolitaine
          </span>
          <span ref={zoomRef} className="hidden tabular-nums sm:inline">
            z 5,6
          </span>
        </div>
        <p className="truncate">
          Données Open-Meteo, Météo-France (CC BY 4.0) · © OpenStreetMap · © IGN · © Mapterhorn
        </p>
      </div>
    </div>
  )
}
