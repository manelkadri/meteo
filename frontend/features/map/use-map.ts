'use client'

import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { BasemapId } from '@/frontend/domain/basemaps'
import { FRANCE_BOUNDS, type MapView } from '@/frontend/domain/grid'
import { setCursor } from '@/frontend/workspace/cursor-store'
import { createMapStyle } from './map-style'
import { WeatherLayers } from './weather-layers'

export type MapLibre = typeof import('maplibre-gl')

export interface LoadedMap {
  map: MapLibreMap
  library: MapLibre
  weather: WeatherLayers
}

export const FIT_FRANCE = { padding: 18 }

interface UseMapOptions {
  container: RefObject<HTMLDivElement | null>
  basemap: BasemapId
  initialView: MapView | null
  onClick: (position: { lng: number; lat: number }) => void
  onView: (view: MapView) => void
  /** The graphics card came back after a reset: what the layers had stored in it is lost. */
  onReset: () => void
}

function readView(map: MapLibreMap): MapView {
  const bounds = map.getBounds()
  const { lng, lat } = map.getCenter()
  return {
    bounds: { west: bounds.getWest(), south: bounds.getSouth(), east: bounds.getEast(), north: bounds.getNorth() },
    zoom: map.getZoom(),
    center: { lng, lat },
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  }
}

/** Life cycle of the MapLibre map. Returns the map once its style is loaded. */
export function useMap({ container, basemap, initialView, onClick, onView, onReset }: UseMapOptions) {
  const [loaded, setLoaded] = useState<LoadedMap | null>(null)
  const [failed, setFailed] = useState(false)

  const create = useEffectEvent((library: MapLibre, element: HTMLElement) => {
    // The worker is a static file, so that the bundler does not have to resolve it.
    library.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')
    return new library.Map({
      container: element,
      style: createMapStyle(basemap),
      ...(initialView
        ? { center: initialView.center, zoom: initialView.zoom }
        : { bounds: FRANCE_BOUNDS, fitBoundsOptions: FIT_FRANCE }),
      minZoom: 4.2,
      maxZoom: 14,
      maxPitch: 72,
      attributionControl: false,
      // Enabled with the relief: a flat map stays north up.
      dragRotate: false,
      // Needed to export the image.
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
    })
  })
  const reportView = useEffectEvent((map: MapLibreMap) => onView(readView(map)))
  const reportClick = useEffectEvent(onClick)
  const reportReset = useEffectEvent(onReset)

  useEffect(() => {
    const element = container.current
    if (!element) return
    let map: MapLibreMap | null = null
    let cancelled = false

    void import('maplibre-gl').then((library) => {
      if (cancelled) return
      try {
        map = create(library, element)
      } catch (error) {
        console.warn('Création de la carte', error)
        setFailed(true)
        return
      }
      const current = map
      current.on('load', () => {
        setLoaded({ map: current, library, weather: new WeatherLayers(current) })
        reportView(current)
      })
      current.on('moveend', () => reportView(current))
      current.on('click', (event) => reportClick({ lng: event.lngLat.lng, lat: event.lngLat.lat }))
      current.on('mousemove', (event) => setCursor({ lng: event.lngLat.lng, lat: event.lngLat.lat }))
      current.on('mouseout', () => setCursor(null))
      current.on('webglcontextrestored', () => reportReset())
      current.on('error', (event) => console.warn('Carte', event.error?.message ?? event))
    })

    return () => {
      cancelled = true
      map?.remove()
      setLoaded(null)
      setCursor(null)
    }
  }, [container])

  return { loaded, failed }
}
