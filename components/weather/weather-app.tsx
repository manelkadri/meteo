'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { MapView, type FlyTarget, type MapInstance } from './map-view'
import { ImmersiveView } from './immersive-view'
import { TopBar } from './top-bar'
import { LayersPanel } from './layers-panel'
import { Legend } from './legend'
import { TimeBar } from './time-bar'
import { PointPanel } from './point-panel'
import { HelpDialog } from './help-dialog'
import type { PlaceSelection } from './search-box'
import {
  DEFAULT_WIND_ANIMATION,
  LAYERS,
  defaultLayers,
  type LayerId,
  type LayerState,
  type WindAnimationState,
} from '@/lib/weather/catalog'
import {
  DEFAULT_CENTER,
  FRANCE_BOUNDS,
  computeGridRequest,
  fetchGrid,
  gridRequestCoversView,
  gridRequestFromKey,
  type GridRequest,
  type ViewportInfo,
  type WeatherGrid,
} from '@/lib/weather/grid'
import { errorMessage } from '@/lib/weather/http'
import { computeAstronomy } from '@/lib/weather/astronomy'
import {
  DEFAULT_IMMERSION,
  EXAGGERATION_DEFAULT,
  altitudeForZoom,
  type ImmersionSettings,
} from '@/lib/weather/immersion'
import type { BasemapId, ViewMode } from '@/lib/weather/basemaps'
import type { AnalysisTab } from '@/lib/weather/point'
import { formatSunClock, nowInTimeZone } from '@/lib/weather/time'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'

interface SelectedPoint {
  lng: number
  lat: number
  label?: string
}

const VIEW_DEBOUNCE_MS = 550

export function WeatherApp() {
  const [timeZone, setTimeZone] = useState('Europe/Paris')
  const nowHour = useMemo(() => nowInTimeZone(timeZone), [timeZone])
  const [gridRequest, setGridRequest] = useState<GridRequest | null>(null)

  const { data: grid, error: gridError, mutate } = useSWR<WeatherGrid>(
    gridRequest?.key ?? null,
    (key: string) => fetchGrid(gridRequestFromKey(key)),
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      dedupingInterval: 20 * 60_000,
      shouldRetryOnError: false,
    },
  )
  const { data: outline } = useSWR<GeoJSON.FeatureCollection>(
    '/geo/france-metropolitaine.geojson',
    async (url: string) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Contour France indisponible (${response.status})`)
      return (await response.json()) as GeoJSON.FeatureCollection
    },
    { revalidateOnFocus: false, revalidateIfStale: false },
  )

  const [viewport, setViewport] = useState<ViewportInfo | null>(null)
  const viewportRef = useRef<ViewportInfo | null>(null)
  const viewTimerRef = useRef<number | null>(null)
  const hasRequestedRef = useRef(false)
  const prefersReducedMotion = usePrefersReducedMotion()

  // `null` means "follow the current hour"; the first user interaction pins an index.
  const [timeIndex, setTimeIndex] = useState<number | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [basemap, setBasemap] = useState<BasemapId>('plan-ign')
  const [viewMode, setViewMode] = useState<ViewMode>('2d')
  const [exaggeration, setExaggeration] = useState(EXAGGERATION_DEFAULT)
  const [hillshade, setHillshade] = useState(true)
  const [layers, setLayers] = useState<LayerState[]>(defaultLayers)
  const [windAnim, setWindAnim] = useState<WindAnimationState>(DEFAULT_WIND_ANIMATION)
  const [immersion, setImmersion] = useState<ImmersionSettings>(DEFAULT_IMMERSION)
  const [immersionCenter, setImmersionCenter] = useState<{ lng: number; lat: number } | null>(null)
  const [immersionEntryView, setImmersionEntryView] = useState<{
    lng: number
    lat: number
    altitude: number
  } | null>(null)
  const [terrainProbe, setTerrainProbe] = useState<{ lng: number; lat: number; altitude: number | null } | null>(null)
  const [point, setPoint] = useState<SelectedPoint | null>(null)
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('hourly')
  const [flyTo, setFlyTo] = useState<FlyTarget | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const mapApiRef = useRef<MapInstance | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800)
  }, [])

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current)
    },
    [],
  )

  const handleViewChange = useCallback((view: ViewportInfo) => {
    viewportRef.current = view
    setViewport(view)
    if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current)

    const applyView = () => {
      const latest = viewportRef.current
      if (!latest) return
      setGridRequest((previous) =>
        gridRequestCoversView(previous, latest, timeZone) ? previous : computeGridRequest(latest, timeZone),
      )
    }

    // First view is requested immediately; later pans and zooms are debounced to protect the API quota.
    if (!hasRequestedRef.current) {
      hasRequestedRef.current = true
      applyView()
      return
    }
    viewTimerRef.current = window.setTimeout(applyView, VIEW_DEBOUNCE_MS)
  }, [timeZone])

  /**
   * Adopt the IANA time zone of the active location. The grid is re-requested in that zone so
   * hourly labels, the timeline and the astronomical calculations stay consistent (DST included).
   */
  const changeTimeZone = useCallback(
    (next: string, recomputeGrid = true) => {
      if (!next || next === timeZone) return
      setTimeZone(next)
      setTimeIndex(null)
      if (recomputeGrid) {
        const view = viewportRef.current
        if (view) setGridRequest(computeGridRequest(view, next))
      }
    },
    [timeZone],
  )

  const times = grid?.times ?? null
  const gridMeta = grid?.meta ?? null

  const nowIndex = useMemo(() => {
    if (!grid) return null
    const exact = grid.times.indexOf(nowHour.isoHour)
    if (exact >= 0) return exact
    const future = grid.times.findIndex((time) => time >= nowHour.isoHour)
    return future >= 0 ? future : grid.times.length - 1
  }, [grid, nowHour.isoHour])

  useEffect(() => {
    if (!isPlaying || !grid) return
    const id = window.setInterval(() => {
      setTimeIndex((index) => ((index ?? nowIndex ?? 0) + 1) % grid.times.length)
    }, 850)
    return () => window.clearInterval(id)
  }, [isPlaying, grid, nowIndex])

  const safeIndex = times ? Math.max(0, Math.min(times.length - 1, timeIndex ?? nowIndex ?? 0)) : 0
  const selectedTime = times ? times[safeIndex] : null

  const effectiveWindAnim = useMemo<WindAnimationState>(
    () => ({ ...windAnim, playing: windAnim.playing && !prefersReducedMotion }),
    [windAnim, prefersReducedMotion],
  )

  const stats = useMemo<Partial<Record<LayerId, string>>>(() => {
    if (!grid || !times) return {}
    const result: Partial<Record<LayerId, string>> = {}
    const base = safeIndex * grid.cells
    for (const layer of layers) {
      const def = LAYERS[layer.id]
      const values = grid.values[def.variable]
      let sum = 0
      let count = 0
      for (let cell = 0; cell < grid.cells; cell++) {
        const value = values[base + cell]
        if (Number.isFinite(value)) {
          sum += value
          count++
        }
      }
      if (count > 0) result[layer.id] = def.stat(sum / count)
    }
    return result
  }, [grid, layers, safeIndex, times])

  const mapCenter = viewport?.center ?? DEFAULT_CENTER
  const activeCenter = viewMode === 'immersive' ? (immersionCenter ?? mapCenter) : mapCenter

  const sunInfo = useMemo(() => {
    if (!selectedTime) return null
    const astronomy = computeAstronomy(selectedTime, activeCenter.lat, activeCenter.lng, timeZone)
    const altitudeRad = (astronomy.sun.position.altitudeDeg * Math.PI) / 180
    return {
      // SunCalc v2: azimuth in degrees clockwise from north, altitude in degrees.
      direction: Math.round(astronomy.sun.position.azimuthDeg) % 360,
      strength: Math.max(0, Math.min(1, Math.sin(altitudeRad) * 2.2)),
      isNight: astronomy.sun.position.altitudeDeg < -1.5,
      sunrise: formatSunClock(astronomy.sun.sunrise, timeZone),
      sunset: formatSunClock(astronomy.sun.sunset, timeZone),
    }
  }, [selectedTime, activeCenter, timeZone])

  const handleSelectTime = useCallback((index: number) => {
    setIsPlaying(false)
    setTimeIndex(index)
  }, [])

  const handleSelectTimeString = useCallback(
    (time: string) => {
      if (!times) return
      const index = times.indexOf(time)
      if (index >= 0) {
        setIsPlaying(false)
        setTimeIndex(index)
      }
    },
    [times],
  )

  function handleStep(direction: -1 | 1) {
    if (!times) return
    setIsPlaying(false)
    setTimeIndex((index) => ((index ?? safeIndex) + direction + times.length) % times.length)
  }

  function handleNow() {
    if (nowIndex == null) return
    setIsPlaying(false)
    setTimeIndex(nowIndex)
  }

  function handlePlayToggle() {
    if (!grid) return
    setIsPlaying((playing) => !playing)
  }

  function handleToggleLayer(id: LayerId) {
    setLayers((current) => current.map((layer) => (layer.id === id ? { ...layer, visible: !layer.visible } : layer)))
  }

  function handleOpacity(id: LayerId, opacity: number) {
    setLayers((current) => current.map((layer) => (layer.id === id ? { ...layer, opacity } : layer)))
  }

  function handleMoveLayer(id: LayerId, direction: -1 | 1) {
    setLayers((current) => {
      const index = current.findIndex((layer) => layer.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.length) return current
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const handleImmersionChange = useCallback((patch: Partial<ImmersionSettings>) => {
    setImmersion((previous) => ({ ...previous, ...patch }))
  }, [])

  const handleImmersionCenter = useCallback((center: { lng: number; lat: number }) => {
    setImmersionCenter(center)
  }, [])

  const handleTerrainProbe = useCallback((probe: { lng: number; lat: number; altitude: number | null }) => {
    setTerrainProbe(probe)
  }, [])

  function handleViewModeChange(mode: ViewMode) {
    if (mode === 'immersive' && viewMode !== 'immersive') {
      const target = point
        ? { lng: point.lng, lat: point.lat, altitude: altitudeForZoom(7.5) }
        : {
            lng: activeCenter.lng,
            lat: activeCenter.lat,
            altitude: altitudeForZoom(Math.max(4.6, Math.min(11, viewport?.zoom ?? 5.6))),
          }
      setImmersionEntryView(target)
      setImmersionCenter(point ? { lng: point.lng, lat: point.lat } : activeCenter)
    }
    setViewMode(mode)
  }

  const handleWindAnimChange = useCallback(
    (patch: Partial<WindAnimationState>) => {
      if (patch.playing === true && prefersReducedMotion) {
        showToast('Animation désactivée par la préférence système « réduire les animations ».')
        return
      }
      setWindAnim((previous) => ({ ...previous, ...patch }))
    },
    [prefersReducedMotion, showToast],
  )

  const handleMapClick = useCallback((coords: { lng: number; lat: number }) => {
    setPoint({ lng: coords.lng, lat: coords.lat })
  }, [])

  const handleMapReady = useCallback((map: MapInstance | null) => {
    mapApiRef.current = map
  }, [])

  function handleSelectPlace(place: PlaceSelection) {
    if (place.timezone) changeTimeZone(place.timezone, false)
    setPoint({ lng: place.lng, lat: place.lat, label: place.name })
    setAnalysisTab('hourly')
    setFlyTo({ lng: place.lng, lat: place.lat, zoom: place.zoom ?? 8.5, key: Date.now() })
  }

  function handleSelectAnalysis(tab: AnalysisTab) {
    setAnalysisTab(tab)
    if (!point) showToast('Cliquez un point sur la carte pour ouvrir l’analyse.')
  }

  function handleExportImage() {
    const map = mapApiRef.current
    if (!map) {
      showToast('La carte n’est pas encore prête.')
      return
    }
    try {
      map.triggerRepaint()
      const link = document.createElement('a')
      link.href = map.getCanvas().toDataURL('image/png')
      link.download = `meteogis-${selectedTime ? selectedTime.replace(/[:T]/g, '-') : 'france'}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
      showToast('Image de la carte exportée en PNG.')
    } catch (error) {
      console.warn('[v0] export-error', error)
      showToast('Export impossible : le navigateur a bloqué la capture de la carte.')
    }
  }

  function handleResetView() {
    setIsPlaying(false)
    if (timeZone !== 'Europe/Paris') changeTimeZone('Europe/Paris', false)
    setTimeIndex(null)
    setViewMode('2d')
    setBasemap('plan-ign')
    setLayers(defaultLayers())
    setWindAnim(DEFAULT_WIND_ANIMATION)
    setImmersion(DEFAULT_IMMERSION)
    const map = mapApiRef.current
    if (map) map.fitBounds(FRANCE_BOUNDS, { padding: 18, duration: 800, pitch: 0 })
    showToast('Vue réinitialisée : France métropolitaine, couches et heure de départ.')
  }

  const gridErrorMessage = gridError ? errorMessage(gridError) : null

  return (
    <div className="flex h-full flex-col overflow-clip bg-background">
      <TopBar
        layers={layers}
        basemap={basemap}
        viewMode={viewMode}
        exaggeration={exaggeration}
        hillshade={hillshade}
        hasPoint={point != null}
        onBasemap={setBasemap}
        onViewMode={handleViewModeChange}
        onExaggeration={setExaggeration}
        onHillshade={setHillshade}
        onToggleLayer={handleToggleLayer}
        onSelectPlace={handleSelectPlace}
        onSelectAnalysis={handleSelectAnalysis}
        onResetView={handleResetView}
        onExportImage={handleExportImage}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <LayersPanel
          layers={layers}
          stats={stats}
          basemap={basemap}
          onBasemap={setBasemap}
          onToggle={handleToggleLayer}
          onOpacity={handleOpacity}
          onMove={handleMoveLayer}
          gridMeta={gridMeta}
          windAnim={effectiveWindAnim}
          onWindAnimChange={handleWindAnimChange}
          viewMode={viewMode}
          immersion={immersion}
          onImmersionChange={handleImmersionChange}
          exaggeration={exaggeration}
          onExaggerationChange={setExaggeration}
        />

        <section aria-label="Carte et analyses météo" className="relative min-w-0 flex-1 overflow-hidden">
          {viewMode === 'immersive' ? (
            <ImmersiveView
              grid={grid ?? null}
              timeIndex={safeIndex}
              selectedTime={selectedTime}
              point={point}
              flyTo={flyTo}
              layers={layers}
              viewMode={viewMode}
              onViewModeChange={handleViewModeChange}
              immersion={immersion}
              onImmersionChange={handleImmersionChange}
              exaggeration={exaggeration}
              onExaggerationChange={setExaggeration}
              center={activeCenter}
              initialView={
                immersionEntryView ?? {
                  lng: mapCenter.lng,
                  lat: mapCenter.lat,
                  altitude: altitudeForZoom(5.6),
                }
              }
              timeZone={timeZone}
              onMapClick={handleMapClick}
              onCenterChange={handleImmersionCenter}
              onTerrainProbe={handleTerrainProbe}
            />
          ) : (
          <MapView
            grid={grid ?? null}
            gridLoading={Boolean(gridRequest) && !grid && !gridError}
            gridError={gridErrorMessage}
            layers={layers}
            timeIndex={safeIndex}
            basemap={basemap}
            viewMode={viewMode}
            exaggeration={exaggeration}
            hillshade={hillshade}
            sunDirection={sunInfo?.direction ?? 315}
            sunStrength={sunInfo?.strength ?? 0.7}
            outline={outline ?? null}
            point={point ? { lng: point.lng, lat: point.lat } : null}
            flyTo={flyTo}
            windAnim={effectiveWindAnim}
            onMapClick={handleMapClick}
            onViewModeChange={handleViewModeChange}
            onMapReady={handleMapReady}
            onRetry={() => void mutate()}
            onViewChange={handleViewChange}
          />
          )}

          {viewMode !== 'immersive' && <Legend layers={layers} />}

          {point && (
            <PointPanel
              point={point}
              selectedTime={selectedTime}
              tab={analysisTab}
              onTab={setAnalysisTab}
              onClose={() => setPoint(null)}
              onSelectTime={handleSelectTimeString}
              timeZone={timeZone}
              onTimeZoneDetected={(zone) => changeTimeZone(zone)}
              terrainAltitude={
                viewMode === 'immersive' &&
                terrainProbe &&
                terrainProbe.altitude != null &&
                Math.abs(terrainProbe.lat - point.lat) < 1e-4 &&
                Math.abs(terrainProbe.lng - point.lng) < 1e-4
                  ? terrainProbe.altitude
                  : null
              }
            />
          )}

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="mc-enter pointer-events-none absolute bottom-11 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-signal/40 bg-chassis/95 px-3.5 py-1.5 font-mono text-[10.5px] text-foreground shadow-2xl"
            >
              {toast}
            </div>
          )}
        </section>
      </div>

      <TimeBar
        times={times}
        timeIndex={safeIndex}
        nowIndex={nowIndex}
        isPlaying={isPlaying}
        sun={sunInfo ? { sunrise: sunInfo.sunrise, sunset: sunInfo.sunset, isNight: sunInfo.isNight } : null}
        onPlayToggle={handlePlayToggle}
        onStep={handleStep}
        onSelect={handleSelectTime}
        onNow={handleNow}
        timeZone={timeZone}
      />

      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
    </div>
  )
}
