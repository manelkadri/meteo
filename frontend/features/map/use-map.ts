'use client'

import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { BasemapId } from '@/frontend/domain/basemaps'
import { FRANCE_BOUNDS, MIN_ZOOM, type MapView } from '@/frontend/domain/grid'
import { dropCursorPixel, setCursor } from '@/frontend/workspace/cursor-store'
import type { LanguageId } from '@/shared/language'
import type { Theme } from '@/shared/theme'
import { createMapStyle } from './map-style'
import { seenArea } from './seen-area'
import { WeatherLayers } from './weather-layers'

export type MapLibre = typeof import('maplibre-gl')

export interface LoadedMap {
  map: MapLibreMap
  library: MapLibre
  weather: WeatherLayers
}

export const FIT_FRANCE = { padding: 18 }

/** Reason given instead of an error: the interface puts it in words. */
export const CARD_LOST = 'card-lost'

/** After a crash of the graphics card, the browser gives the drawing back within a second or two, or never. */
const RECOVERY_MS = 5000

interface UseMapOptions {
  container: RefObject<HTMLDivElement | null>
  basemap: BasemapId
  theme: Theme
  language: LanguageId
  initialView: MapView | null
  onClick: (position: { lng: number; lat: number }, pixel: { x: number; y: number }) => void
  onView: (view: MapView) => void
  /** The graphics card came back after a reset: what the layers had stored in it is lost. */
  onReset: () => void
}

function readView(map: MapLibreMap): MapView {
  const { lng, lat } = map.getCenter()
  return {
    bounds: seenArea(map),
    zoom: map.getZoom(),
    center: { lng, lat },
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  }
}

/** Life cycle of the MapLibre map. Returns the map once its style is loaded. */
export function useMap({ container, basemap, theme, language, initialView, onClick, onView, onReset }: UseMapOptions) {
  const [loaded, setLoaded] = useState<LoadedMap | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const create = useEffectEvent((library: MapLibre, element: HTMLElement) => {
    // The worker is a static file, so that the bundler does not have to resolve it.
    library.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')
    return new library.Map({
      container: element,
      style: createMapStyle(basemap, theme, language),
      ...(initialView
        ? { center: initialView.center, zoom: initialView.zoom }
        : { bounds: FRANCE_BOUNDS, fitBoundsOptions: FIT_FRANCE }),
      minZoom: MIN_ZOOM,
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
    let recovery: number | undefined
    let cancelled = false

    function fail(error: unknown) {
      console.warn('Carte', error)
      if (!cancelled) setFailure(String(error))
    }

    import('maplibre-gl')
      .then((library) => {
        if (cancelled) return
        const current = create(library, element)
        map = current
        // The forecast of this area can be on its way while the map is being drawn.
        reportView(current)
        // Not "load", which waits for every image of the ground: the weather does not depend on them.
        current.once('style.load', () => setLoaded({ map: current, library, weather: new WeatherLayers(current) }))
        current.on('moveend', () => reportView(current))
        current.on('click', ({ lngLat, point }) => reportClick({ lng: lngLat.lng, lat: lngLat.lat }, point))
        current.on('mousemove', ({ lngLat: { lng, lat }, point: { x, y } }) =>
          setCursor({ lng, lat, pixel: { x, y, right: element.clientWidth - x, bottom: element.clientHeight - y } }),
        )
        current.on('movestart', ({ originalEvent }) => {
          // Without a gesture, the map flies away under the pointer. The wheel zooms around it.
          if (!originalEvent) setCursor(null)
          else if (originalEvent.type !== 'wheel') dropCursorPixel()
        })
        current.on('mouseout', () => setCursor(null))
        current.on('webglcontextlost', () => {
          setLoaded(null)
          recovery = window.setTimeout(() => fail(CARD_LOST), RECOVERY_MS)
        })
        current.on('webglcontextrestored', () => reportReset())
        current.on('error', (event) => console.warn('Carte', event.error?.message ?? event))
      })
      .catch(fail)

    return () => {
      cancelled = true
      window.clearTimeout(recovery)
      map?.remove()
      setLoaded(null)
      setCursor(null)
    }
  }, [container])

  return { loaded, failure }
}
