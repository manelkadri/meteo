'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { FRANCE_BOUNDS } from '@/frontend/domain/grid'
import type { LayerId } from '@/frontend/domain/layers'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { usePrefersReducedMotion } from '@/frontend/ui/use-media-query'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { EngineFailure, ForecastStatus, MapControls, MapCredits, MapLoading, MapNotice, Origins } from './overlays'
import { CursorReading } from './cursor-reading'
import { Legend } from './legend'
import { HILLSHADE_LAYER, TERRAIN_SOURCE, applyLanguage, applyTheme, showBasemap } from './map-style'
import { PointCard, isOnCard, type Follow } from './point-card'
import { tiltWithTouchpad } from './touchpad'
import { FIT_FRANCE, useMap, type LoadedMap } from './use-map'

const RELIEF_PITCH = 52
/** Degrees per click on the buttons. */
const PITCH_STEP = 10

/** Flat map and 3D relief, both drawn by MapLibre. */
export function MapView() {
  const [generation, setGeneration] = useState(0)
  return <MapEngine key={generation} onReset={() => setGeneration((current) => current + 1)} />
}

function MapEngine({ onReset }: { onReset: () => void }) {
  const workspace = useWorkspace()
  const { mode, basemap, view, selectPoint, reportView, forecast, loading, registerCapture } = workspace
  const { id: language, text } = useLanguage()
  const { theme } = useTheme()
  const container = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const { loaded, failure } = useMap({
    container,
    basemap,
    theme,
    language,
    initialView: view,
    onClick: (place, pixel) => {
      if (!isOnCard(card.current, pixel)) selectPoint(place)
    },
    onView: reportView,
    onReset,
  })

  useEffect(() => {
    if (!loaded) return
    return registerCapture(() => {
      loaded.map.redraw()
      return [loaded.map.getCanvas()]
    })
  }, [loaded, registerCapture])

  useEffect(() => {
    if (!loaded) return
    applyLanguage(loaded.map, language)
    // The library calls it "Map", whatever the language.
    loaded.map.getCanvas().setAttribute('aria-label', text.map.main)
  }, [loaded, language, text])

  useEffect(() => {
    if (loaded) showBasemap(loaded.map, basemap)
  }, [loaded, basemap])
  useEffect(() => {
    if (loaded) applyTheme(loaded.map, theme)
  }, [loaded, theme])
  useRelief(loaded)
  useFlight(loaded)
  usePin(loaded)
  useWeather(loaded)
  useWind(loaded)
  const follow = useFollow(loaded)

  function tilt(degrees: number) {
    if (loaded) loaded.map.easeTo({ pitch: loaded.map.getPitch() + degrees, duration: 300 })
  }

  return (
    <div className="absolute inset-0">
      <div ref={container} role="region" aria-label={text.map.region} className="size-full bg-ground" />
      <CursorReading />
      <PointCard ref={card} follow={follow} />

      <MapControls
        onZoomIn={() => loaded?.map.zoomIn()}
        onZoomOut={() => loaded?.map.zoomOut()}
        extra={
          mode === '3d'
            ? [
                { label: text.map.tiltUp, icon: <ChevronUp />, onClick: () => tilt(PITCH_STEP) },
                { label: text.map.tiltDown, icon: <ChevronDown />, onClick: () => tilt(-PITCH_STEP) },
              ]
            : undefined
        }
      />
      <Origins />
      <Legend />
      <MapCredits />

      <MapNotice>
        {failure ? (
          <EngineFailure
            title={text.failures.map}
            message={text.failures.mapMessage}
            error={failure}
          />
        ) : (
          <ForecastStatus />
        )}
      </MapNotice>
      {!failure && (
        <MapLoading message={loaded ? loading : text.loading.map} delayed={loaded !== null && forecast.grid !== null} />
      )}
    </div>
  )
}

/** Terrain mesh, tilt of the camera. The relief and the clouds are lit by the sun of the selected hour. */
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

  useEffect(() => {
    if (loaded && relief) return tiltWithTouchpad(loaded.map)
  }, [loaded, relief])

  const sun = astronomy?.sun.position
  const azimuth = sun ? Math.round(sun.azimuthDeg) % 360 : 315
  const altitude = sun ? Math.round(sun.altitudeDeg) : 45
  const strength = Math.max(0, Math.min(1, Math.sin((altitude * Math.PI) / 180) * 2.2))
  useEffect(() => {
    if (!loaded) return
    loaded.weather.setSun(azimuth, altitude)
    loaded.map.setPaintProperty(HILLSHADE_LAYER, 'hillshade-illumination-direction', azimuth)
    loaded.map.setPaintProperty(HILLSHADE_LAYER, 'hillshade-exaggeration', 0.12 + 0.5 * strength)
  }, [loaded, azimuth, altitude, strength])
}

function useFlight(loaded: LoadedMap | null) {
  const { flight, mode } = useWorkspace()
  const pitch = useEffectEvent(() => (mode === '3d' ? RELIEF_PITCH : 0))
  useEffect(() => {
    if (!loaded || !flight) return
    if (flight.to === 'france') {
      loaded.map.fitBounds(FRANCE_BOUNDS, { ...FIT_FRANCE, bearing: 0, pitch: pitch(), duration: 800 })
    } else if (flight.to === 'place') {
      loaded.map.flyTo({ center: [flight.lng, flight.lat], zoom: flight.zoom, duration: 1300 })
    } else {
      const { center, zoom, pitch: tilt, bearing } = flight.camera
      loaded.map.flyTo({ center, zoom, pitch: tilt, bearing, duration: 1300 })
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

/** Where the selected point is on screen, for its card. */
function useFollow(loaded: LoadedMap | null): Follow | null {
  const { point } = useWorkspace()
  return useMemo(() => {
    if (!loaded || !point) return null
    const { map } = loaded
    return (report) => {
      const locate = () => report(map.project(point))
      locate()
      map.on('render', locate)
      return () => {
        map.off('render', locate)
      }
    }
  }, [loaded, point])
}

function useWeather(loaded: LoadedMap | null) {
  const { forecast, timeline, layers, wind, observed, flashes, land, warnings } = useWorkspace()
  const { grids } = forecast
  const { zones } = warnings
  const { time } = timeline
  const { items } = layers
  const { theme } = useTheme()
  const weather = loaded?.weather

  // Opacity and order change often and cost nothing: only the set of visible layers redraws the data.
  const visibleKey = items.flatMap((layer) => (layer.visible ? layer.id : [])).join()
  const visible = useMemo(() => new Set(visibleKey.split(',')) as Set<LayerId>, [visibleKey])
  useEffect(() => {
    if (grids.base) weather?.drawData({ grids, time, wind, flashes: flashes.data, land, theme }, visible)
  }, [weather, grids, time, wind, flashes.data, land, theme, visible])
  useEffect(() => weather?.setZones(zones), [weather, zones])
  useEffect(() => weather?.applyStack(items), [weather, items])
  useEffect(() => weather?.setObservedSky(observed.data), [weather, observed.data])
}

function useWind(loaded: LoadedMap | null) {
  const { wind, timeline, layers } = useWorkspace()
  const { theme } = useTheme()
  const reducedMotion = usePrefersReducedMotion()
  const { speed, density } = layers.wind
  const timeIndex = timeline.time === null ? -1 : (wind?.grid.times.indexOf(timeline.time) ?? -1)
  useEffect(() => {
    loaded?.weather.setWind({ wind, timeIndex, running: !reducedMotion, speed, density, theme })
  }, [loaded, wind, timeIndex, reducedMotion, speed, density, theme])
}
