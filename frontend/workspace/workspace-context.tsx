'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePointForecast } from '@/frontend/api/hooks'
import { computeAstronomy } from '@/frontend/domain/astronomy'
import type { BasemapId } from '@/frontend/domain/basemaps'
import { downloadMapImage } from '@/frontend/domain/export-image'
import { FRANCE_CENTER, fieldAt, groupOf, hasValues, windAt, type MapView } from '@/frontend/domain/grid'
import { LAYERS, variableOf } from '@/frontend/domain/layers'
import { DEFAULT_IMMERSION, EXAGGERATION_DEFAULT, type ImmersionSettings } from '@/frontend/domain/immersion'
import { completeStack, type SelectedPoint, type ViewMode, type ViewSettings } from '@/frontend/domain/saved-view'
import { clockLabel, dayLongLabel, timeZoneCity } from '@/frontend/domain/time'
import { mapCredits } from '@/frontend/domain/tiles'
import { AUTO_MODEL, type ModelChoice } from '@/shared/forecast'
import { DEFAULT_TIME_ZONE } from '@/shared/grid'
import { useForecastGrid } from './use-forecast-grid'
import { useLayers } from './use-layers'
import { useObservedFlashes, useObservedSky } from './use-observed'
import { useTimeline } from './use-timeline'

export type AnalysisTab = 'hourly' | 'night' | 'vertical' | 'models' | 'environment'

/** Camera movement asked by the interface. A new object triggers a new movement. */
export type Flight =
  | { to: 'france' }
  | { to: 'place'; lng: number; lat: number; zoom: number }
  | { to: 'view'; camera: MapView }

/** Image drawn by the active map engine: its canvases, bottom first. */
export type MapCapture = () => HTMLCanvasElement[]

const NOTICE_MS = 3200

function useWorkspaceState() {
  const [mode, setMode] = useState<ViewMode>('2d')
  const [basemap, setBasemap] = useState<BasemapId>('plan-ign')
  const [model, setModel] = useState<ModelChoice>(AUTO_MODEL)
  const [exaggeration, setExaggeration] = useState(EXAGGERATION_DEFAULT)
  const [hillshade, setHillshade] = useState(true)
  const [scene, setSceneState] = useState(DEFAULT_IMMERSION)
  const [view, setView] = useState<MapView | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)

  const [point, setPoint] = useState<SelectedPoint | null>(null)
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('hourly')
  const [terrainAltitude, setTerrainAltitude] = useState<number | null>(null)

  const [sidebar, setSidebar] = useState<boolean | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const captureRef = useRef<MapCapture | null>(null)

  // Hours are always shown in the time zone of the last place analysed.
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE)
  const pointForecast = usePointForecast(point, model)
  const placeTimeZone = pointForecast.data?.timeZone ?? point?.timeZone
  if (placeTimeZone && placeTimeZone !== timeZone) setTimeZone(placeTimeZone)

  const layers = useLayers()
  const { windHeight } = layers
  // The globe only draws clouds.
  const shown = layers.items.filter(({ id, visible }) => visible && (mode !== 'immersive' || LAYERS[id].drawing === 'clouds'))
  const cloudsShown = shown.some(({ id }) => LAYERS[id].drawing === 'clouds')
  const flashesShown = shown.some(({ id }) => id === 'lightning')
  const variables = shown.map(({ id }) => variableOf(id, windHeight)).filter((variable) => variable !== null)

  const forecast = useForecastGrid({ timeZone, model, groups: new Set(variables.map(groupOf)) })
  const { grids, grid, cover } = forecast
  const timeline = useTimeline(grid?.times, grid?.timeZone)
  const temperature = fieldAt(grids, 'temperature_2m', timeline.time)
  const wind = useMemo(() => windAt(grids, windHeight), [grids, windHeight])

  const observed = useObservedSky(grid, timeline, cloudsShown)
  const flashes = useObservedFlashes(grid, timeline, flashesShown)
  const { setBusy } = timeline
  const loadingImages = observed.state === 'loading' || flashes.state === 'loading'
  useEffect(() => setBusy(loadingImages), [setBusy, loadingImages])
  const credits = mapCredits(model, observed.data?.instant ?? flashes.data?.instant)

  const reportView = useCallback(
    (next: MapView) => {
      setView(next)
      cover(next)
    },
    [cover],
  )

  const target = point ?? view?.center ?? FRANCE_CENTER
  const { lat, lng } = target
  const astronomy = useMemo(
    () => (timeline.time ? computeAstronomy(timeline.time, lat, lng, timeline.timeZone) : null),
    [timeline.time, timeline.timeZone, lat, lng],
  )

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(id)
  }, [notice])

  function selectPoint(next: SelectedPoint | null) {
    setPoint(next)
    setTerrainAltitude(null)
  }

  function changeMode(next: ViewMode) {
    // A flight belongs to the engine that performed it: the next one starts from the current view.
    setFlight(null)
    setMode(next)
  }

  /** Called by the active map engine. Returns the function that unregisters it. */
  const registerCapture = useCallback((capture: MapCapture) => {
    captureRef.current = capture
    return () => {
      captureRef.current = null
    }
  }, [])

  async function exportImage() {
    const canvases = captureRef.current?.()
    if (!canvases) {
      setNotice('La carte n’est pas encore chargée.')
      return
    }
    const { time } = timeline
    const caption = time
      ? `${dayLongLabel(time)}, ${clockLabel(time)} (heure de ${timeZoneCity(timeline.timeZone)})`
      : 'MétéoGIS'
    try {
      const name = `meteogis-${time?.replace(/[:T]/g, '-') ?? 'carte'}.png`
      await downloadMapImage(canvases, caption, credits, name)
      setNotice('Image enregistrée dans les téléchargements.')
    } catch (error) {
      console.warn('Export de la carte', error)
      setNotice('Export impossible : le navigateur a bloqué la capture de la carte.')
    }
  }

  /** What is on screen, to be saved. Null while the map is loading. */
  function captureView(): ViewSettings | null {
    return (
      view && {
        mode,
        camera: view,
        basemap,
        layers: layers.items,
        windAnimation: layers.wind,
        windHeight,
        model,
        point,
        exaggeration,
        hillshade,
        scene,
        instant: timeline.followsNow ? null : timeline.instant,
      }
    )
  }

  function openView(saved: ViewSettings) {
    setMode(saved.mode)
    setView(saved.camera)
    setFlight({ to: 'view', camera: saved.camera })
    setBasemap(saved.basemap)
    layers.restore(completeStack(saved.layers), saved.windAnimation, saved.windHeight)
    setModel(saved.model)
    selectPoint(saved.point)
    setExaggeration(saved.exaggeration)
    setHillshade(saved.hillshade)
    setSceneState(saved.scene)
    const first = timeline.instants[0] ?? Date.now()
    if (saved.instant !== null && saved.instant >= first) timeline.selectInstant(saved.instant)
    else {
      timeline.followNow()
      if (saved.instant !== null) setNotice('L’heure de cette vue est passée : voici l’heure actuelle.')
    }
  }

  function reset() {
    changeMode('2d')
    setFlight({ to: 'france' })
    setBasemap('plan-ign')
    setModel(AUTO_MODEL)
    setExaggeration(EXAGGERATION_DEFAULT)
    setHillshade(true)
    setSceneState(DEFAULT_IMMERSION)
    setPoint(null)
    setTimeZone(DEFAULT_TIME_ZONE)
    layers.reset()
    timeline.followNow()
  }

  return {
    mode,
    changeMode,
    basemap,
    setBasemap,
    /** Model of the map and of the analysis of a place. */
    model,
    setModel,
    exaggeration,
    setExaggeration,
    hillshade,
    setHillshade,
    scene,
    setScene: useCallback(
      (patch: Partial<ImmersionSettings>) => setSceneState((current) => ({ ...current, ...patch })),
      [],
    ),
    /** Last displayed area, shared by the 2D map and the globe. */
    view,
    reportView,
    flight,
    goHome: () => setFlight({ to: 'france' }),
    captureView,
    openView,

    layers,
    forecast,
    timeline,
    /** Wind of the chosen height, for the two layers that draw it. */
    wind,
    /** True beyond the last hour of the model. */
    uncovered: temperature !== null && !hasValues(temperature),
    cloudsShown,
    flashesShown,
    /** Clouds and lightning seen by the satellite at the selected hour, when it has already come. */
    observed,
    flashes,
    credits,
    astronomy,
    /** Place used for the sun and the moon: the selected point, or the centre of the view. */
    astronomyPlace: target,

    point,
    pointForecast,
    selectPoint,
    selectPlace: (place: Required<Pick<SelectedPoint, 'lng' | 'lat' | 'name'>> & SelectedPoint) => {
      selectPoint(place)
      setFlight({ to: 'place', lng: place.lng, lat: place.lat, zoom: 8.5 })
    },
    clearPoint: () => setPoint(null),
    terrainAltitude,
    setTerrainAltitude,
    analysisTab,
    setAnalysisTab,

    sidebar,
    setSidebar,
    notice,
    notify: setNotice,

    registerCapture,
    exportImage,
    reset,
  }
}

export type WorkspaceState = ReturnType<typeof useWorkspaceState>

const WorkspaceContext = createContext<WorkspaceState | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  return <WorkspaceContext value={useWorkspaceState()}>{children}</WorkspaceContext>
}

export function useWorkspace(): WorkspaceState {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace doit être appelé dans WorkspaceProvider')
  return value
}
