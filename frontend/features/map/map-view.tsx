'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useEffectEvent, useMemo, useRef, type RefObject } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import { FRANCE_BOUNDS } from '@/frontend/domain/grid'
import type { LayerId } from '@/frontend/domain/layers'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { usePrefersReducedMotion } from '@/frontend/ui/use-media-query'
import { DATA_CREDITS, useWorkspace } from '@/frontend/workspace/workspace-context'
import { ControlGroup, MapCredits, MapNotice } from './overlays'
import { Legend } from './legend'
import { BASEMAP_IDS, HILLSHADE_LAYER, TERRAIN_SOURCE, basemapLayer } from './map-style'
import { FIT_FRANCE, useMap, type LoadedMap } from './use-map'
import { WindEngine } from './wind-engine'

const RELIEF_PITCH = 52
const CREDITS = `${DATA_CREDITS}, © IGN, © OpenStreetMap, © Mapterhorn`

/** Flat map and 3D relief, both drawn by MapLibre. */
export function MapView() {
  const workspace = useWorkspace()
  const { basemap, view, selectPoint, reportView, forecast, registerCapture, goHome } = workspace
  const container = useRef<HTMLDivElement>(null)
  const windCanvas = useRef<HTMLCanvasElement>(null)
  const { loaded, failed } = useMap({
    container,
    basemap,
    initialView: view,
    onClick: selectPoint,
    onView: reportView,
  })

  useEffect(() => {
    if (!loaded) return
    return registerCapture(() => {
      loaded.map.redraw()
      const canvases = [loaded.map.getCanvas()]
      if (windCanvas.current) canvases.push(windCanvas.current)
      return { canvases, credits: CREDITS }
    })
  }, [loaded, registerCapture])

  useBasemap(loaded)
  useRelief(loaded)
  useFlight(loaded)
  usePin(loaded)
  useWeather(loaded)
  useWind(loaded, windCanvas)

  return (
    <div className="absolute inset-0">
      <div ref={container} role="region" aria-label="Carte météo" className="size-full bg-[#dfe8ee]" />
      <canvas ref={windCanvas} className="pointer-events-none absolute inset-0 size-full" aria-hidden />

      <ControlGroup
        className="absolute right-3 top-3"
        controls={[
          { label: 'Zoomer', icon: <Plus />, onClick: () => loaded?.map.zoomIn() },
          { label: 'Dézoomer', icon: <Minus />, onClick: () => loaded?.map.zoomOut() },
          { label: 'Recentrer sur la France', icon: <Maximize />, onClick: goHome },
        ]}
      />
      <Legend />
      <MapCredits>{CREDITS}</MapCredits>

      <MapNotice>
        {failed ? (
          <Failure
            title="La carte ne peut pas s’afficher"
            message="L’affichage demande WebGL 2. Vérifiez que l’accélération graphique du navigateur est activée."
          />
        ) : forecast.error ? (
          <Failure
            title="Prévisions indisponibles pour cette zone"
            message={forecast.error.message}
            onRetry={forecast.retry}
          />
        ) : (
          !forecast.grid && (
            <div className="rounded-lg bg-surface/95 px-3 shadow-float [&_p]:py-2">
              <Loading>Chargement des prévisions</Loading>
            </div>
          )
        )}
      </MapNotice>
    </div>
  )
}

function useBasemap(loaded: LoadedMap | null) {
  const { basemap } = useWorkspace()
  useEffect(() => {
    if (!loaded) return
    for (const id of BASEMAP_IDS) {
      loaded.map.setLayoutProperty(basemapLayer(id), 'visibility', id === basemap ? 'visible' : 'none')
    }
  }, [loaded, basemap])
}

/** Terrain mesh, tilt of the camera, and shading lit by the sun of the selected hour. */
function useRelief(loaded: LoadedMap | null) {
  const { mode, exaggeration, hillshade, astronomy } = useWorkspace()
  const relief = mode === '3d'
  const previous = useRef<{ relief: boolean; zoom: number } | null>(null)

  useEffect(() => {
    if (!loaded) return
    const { map } = loaded
    map.setTerrain(relief ? { source: TERRAIN_SOURCE, exaggeration } : null)
    map.setLayoutProperty(HILLSHADE_LAYER, 'visibility', relief && hillshade ? 'visible' : 'none')
  }, [loaded, relief, exaggeration, hillshade])

  useEffect(() => {
    if (!loaded || (previous.current?.relief ?? false) === relief) return
    const { map } = loaded
    if (relief) {
      previous.current = { relief, zoom: map.getZoom() }
      map.dragRotate.enable()
      map.easeTo({ pitch: RELIEF_PITCH, zoom: Math.min(map.getZoom() + 0.3, 11), duration: 800 })
    } else {
      const zoom = previous.current?.zoom
      previous.current = { relief, zoom: map.getZoom() }
      map.dragRotate.disable()
      map.easeTo({ pitch: 0, bearing: 0, zoom, duration: 650 })
    }
  }, [loaded, relief])

  const sun = astronomy?.sun.position
  const azimuth = sun ? Math.round(sun.azimuthDeg) % 360 : 315
  const strength = sun ? Math.max(0, Math.min(1, Math.sin((sun.altitudeDeg * Math.PI) / 180) * 2.2)) : 0.7
  useEffect(() => {
    if (!loaded) return
    loaded.map.setPaintProperty(HILLSHADE_LAYER, 'hillshade-illumination-direction', azimuth)
    loaded.map.setPaintProperty(HILLSHADE_LAYER, 'hillshade-exaggeration', 0.12 + 0.5 * strength)
  }, [loaded, azimuth, strength])
}

function useFlight(loaded: LoadedMap | null) {
  const { flight, mode } = useWorkspace()
  const pitch = useEffectEvent(() => (mode === '3d' ? RELIEF_PITCH : 0))
  useEffect(() => {
    if (!loaded || !flight) return
    if (flight.to === 'france') {
      loaded.map.fitBounds(FRANCE_BOUNDS, { ...FIT_FRANCE, bearing: 0, pitch: pitch(), duration: 800 })
    } else {
      loaded.map.flyTo({ center: [flight.lng, flight.lat], zoom: flight.zoom, duration: 1300 })
    }
  }, [loaded, flight])
}

function usePin(loaded: LoadedMap | null) {
  const { point } = useWorkspace()
  useEffect(() => {
    if (!loaded || !point) return
    const element = document.createElement('div')
    element.className = 'map-pin'
    const marker = new loaded.library.Marker({ element }).setLngLat(point).addTo(loaded.map)
    return () => {
      marker.remove()
    }
  }, [loaded, point])
}

function useWeather(loaded: LoadedMap | null) {
  const { forecast, timeline, layers } = useWorkspace()
  const { grid } = forecast
  const { items } = layers
  const weather = loaded?.weather

  // Opacity and order change often and cost nothing: only the set of visible layers redraws the data.
  const visibleKey = items.flatMap((layer) => (layer.visible ? layer.id : [])).join()
  const visible = useMemo(() => new Set(visibleKey.split(',')) as Set<LayerId>, [visibleKey])
  useEffect(() => {
    if (grid) weather?.drawData(grid, timeline.index, visible)
  }, [weather, grid, timeline.index, visible])
  useEffect(() => {
    if (grid) weather?.applyStack(items)
  }, [weather, grid, items])
}

function useWind(loaded: LoadedMap | null, canvas: RefObject<HTMLCanvasElement | null>) {
  const { forecast, timeline, layers } = useWorkspace()
  const reducedMotion = usePrefersReducedMotion()
  const engine = useRef<WindEngine | null>(null)
  useEffect(() => {
    if (!loaded || !canvas.current) return
    const created = new WindEngine(loaded.map, canvas.current)
    engine.current = created
    return () => {
      created.destroy()
      engine.current = null
    }
  }, [loaded, canvas])

  const layer = layers.items.find((item) => item.id === 'wind-particles')
  const { playing, speed, density } = layers.wind
  const running = Boolean(layer?.visible) && playing && !reducedMotion
  const opacity = layer?.opacity ?? 1
  useEffect(() => {
    engine.current?.update({ grid: forecast.grid, timeIndex: timeline.index, running, opacity, speed, density })
  }, [loaded, forecast.grid, timeline.index, running, opacity, speed, density])
}
