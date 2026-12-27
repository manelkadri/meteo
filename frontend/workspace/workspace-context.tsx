'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePointForecast } from '@/frontend/api/hooks'
import { computeAstronomy } from '@/frontend/domain/astronomy'
import type { BasemapId } from '@/frontend/domain/basemaps'
import { downloadMapImage } from '@/frontend/domain/export-image'
import { FRANCE_CENTER, type MapView } from '@/frontend/domain/grid'
import { DEFAULT_IMMERSION, EXAGGERATION_DEFAULT, type ImmersionSettings } from '@/frontend/domain/immersion'
import { clockLabel, dayLongLabel, timeZoneCity } from '@/frontend/domain/time'
import { DEFAULT_TIME_ZONE } from '@/shared/grid'
import { useForecastGrid } from './use-forecast-grid'
import { useLayers } from './use-layers'
import { useTimeline } from './use-timeline'

export type ViewMode = '2d' | '3d' | 'immersive'
export type AnalysisTab = 'hourly' | 'vertical' | 'models' | 'environment'

export interface SelectedPoint {
  lng: number
  lat: number
  /** Known when the point comes from the search. */
  name?: string
  timeZone?: string
}

/** Camera movement asked by the interface. A new object triggers a new movement. */
export type Flight = { to: 'france' } | { to: 'place'; lng: number; lat: number; zoom: number }

/** Image drawn by the active map engine: its canvases, bottom first, and who to credit. */
export type MapCapture = () => { canvases: HTMLCanvasElement[]; credits: string }

export const DATA_CREDITS = 'Données Open-Meteo, Météo-France (CC BY 4.0)'
const NOTICE_MS = 3200

function useWorkspaceState() {
  const [mode, setMode] = useState<ViewMode>('2d')
  const [basemap, setBasemap] = useState<BasemapId>('plan-ign')
  const [exaggeration, setExaggeration] = useState(EXAGGERATION_DEFAULT)
  const [hillshade, setHillshade] = useState(true)
  const [scene, setSceneState] = useState(DEFAULT_IMMERSION)
  const [view, setView] = useState<MapView | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)

  const [point, setPoint] = useState<SelectedPoint | null>(null)
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('hourly')
  const [terrainAltitude, setTerrainAltitude] = useState<number | null>(null)

  const [sidebar, setSidebar] = useState<boolean | null>(null)
  const [inspector, setInspector] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const captureRef = useRef<MapCapture | null>(null)

  // Hours are always shown in the time zone of the last place analysed.
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE)
  const pointForecast = usePointForecast(point)
  const placeTimeZone = pointForecast.data?.timeZone ?? point?.timeZone
  if (placeTimeZone && placeTimeZone !== timeZone) setTimeZone(placeTimeZone)

  const layers = useLayers()
  const forecast = useForecastGrid(timeZone)
  const timeline = useTimeline(forecast.grid?.times, forecast.grid?.timeZone)

  const { cover } = forecast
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

  function selectPoint(next: SelectedPoint) {
    setPoint(next)
    setTerrainAltitude(null)
    setInspector(true)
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
    const capture = captureRef.current?.()
    if (!capture) {
      setNotice('La carte n’est pas encore chargée.')
      return
    }
    const { time } = timeline
    const caption = time
      ? `${dayLongLabel(time)}, ${clockLabel(time)} (heure de ${timeZoneCity(timeline.timeZone)})`
      : 'MétéoGIS'
    try {
      await downloadMapImage(
        capture.canvases,
        caption,
        capture.credits,
        `meteogis-${time?.replace(/[:T]/g, '-') ?? 'carte'}.png`,
      )
      setNotice('Image enregistrée dans les téléchargements.')
    } catch (error) {
      console.warn('Export de la carte', error)
      setNotice('Export impossible : le navigateur a bloqué la capture de la carte.')
    }
  }

  function reset() {
    changeMode('2d')
    setFlight({ to: 'france' })
    setBasemap('plan-ign')
    setExaggeration(EXAGGERATION_DEFAULT)
    setHillshade(true)
    setSceneState(DEFAULT_IMMERSION)
    setPoint(null)
    setInspector(false)
    setTimeZone(DEFAULT_TIME_ZONE)
    layers.reset()
    timeline.followNow()
  }

  return {
    mode,
    changeMode,
    basemap,
    setBasemap,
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

    layers,
    forecast,
    timeline,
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
    clearPoint: () => {
      setPoint(null)
      setInspector(false)
    },
    terrainAltitude,
    setTerrainAltitude,
    analysisTab,
    openAnalysis: (tab: AnalysisTab) => {
      setAnalysisTab(tab)
      setInspector(true)
    },

    sidebar,
    setSidebar,
    inspector,
    setInspector,
    helpOpen,
    setHelpOpen,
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
