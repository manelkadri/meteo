'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNamedPoint, usePointForecast } from '@/frontend/api/hooks'
import { computeAstronomy } from '@/frontend/domain/astronomy'
import { basemapFor, isBeyondIgn, type BasemapChoice, type BasemapId } from '@/frontend/domain/basemaps'
import { downloadMapImage } from '@/frontend/domain/export-image'
import { FRANCE_CENTER, fieldAt, groupOf, hasValues, windAt, type MapView } from '@/frontend/domain/grid'
import { LAYERS, variableOf, type LayerId } from '@/frontend/domain/layers'
import { DEFAULT_IMMERSION, EXAGGERATION_DEFAULT, type ImmersionSettings } from '@/frontend/domain/immersion'
import { MODEL_SOURCES } from '@/frontend/domain/models'
import type { SelectedPoint, ViewMode, ViewSettings } from '@/frontend/domain/saved-view'
import { clockLabel } from '@/frontend/domain/time'
import { FRANCE, viewOf, type Country } from '@/frontend/domain/countries'
import { zonesWithin } from '@/frontend/domain/vigilance'
import { useLanguage } from '@/frontend/language/language-context'
import { APP_NAME } from '@/shared/app'
import { AUTO_MODEL, type ModelChoice } from '@/shared/forecast'
import { DEFAULT_TIME_ZONE, type BBox } from '@/shared/grid'
import { useForecastGrid } from './use-forecast-grid'
import { useLand } from './use-land'
import { useLayers } from './use-layers'
import { useObservedFlashes, useObservedSky } from './use-observed'
import { useTimeline } from './use-timeline'
import { useWarnings } from './use-warnings'

export type AnalysisTab = 'hourly' | 'night' | 'vertical' | 'models' | 'sea' | 'environment'

/** Camera movement asked by the interface. A new object triggers a new movement. */
export type Flight =
  | { to: 'france' }
  | { to: 'place'; lng: number; lat: number; zoom: number }
  | { to: 'view'; camera: MapView }

/** Image drawn by the active map engine: its canvases, bottom first. */
export type MapCapture = () => HTMLCanvasElement[]

const NOTICE_MS = 3200
/** A long notice stays long enough to be read. */
const NOTICE_MS_PER_LETTER = 70

function useWorkspaceState() {
  const { id: language, text, dayLongLabel, timeZonePlace } = useLanguage()
  const [mode, setMode] = useState<ViewMode>('2d')
  const [basemapChoice, setBasemapChoice] = useState<BasemapChoice | null>(null)
  const [model, setModel] = useState<ModelChoice>(AUTO_MODEL)
  const [exaggeration, setExaggeration] = useState(EXAGGERATION_DEFAULT)
  const [hillshade, setHillshade] = useState(true)
  const [scene, setSceneState] = useState(DEFAULT_IMMERSION)
  const [view, setView] = useState<MapView | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)

  const [chosenPoint, setPoint] = useState<SelectedPoint | null>(null)
  const point = useNamedPoint(chosenPoint)
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('hourly')
  const [terrainAltitude, setTerrainAltitude] = useState<number | null>(null)

  const [sidebar, setSidebar] = useState<boolean | null>(null)
  const [analysisOpen, setAnalysisOpen] = useState(true)
  const [noticeId, setNotice] = useState<keyof typeof text.notices | null>(null)
  /** Written at the last moment: it follows the language. */
  const notice = noticeId && text.notices[noticeId]
  const gesturesTold = useRef(false)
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
  const groupFor = (id: LayerId) => {
    const variable = variableOf(id, windHeight)
    return variable && groupOf(variable)
  }
  const groups = shown.map(({ id }) => groupFor(id)).filter((group) => group !== null)

  const forecast = useForecastGrid({ timeZone, model, groups: new Set(groups) })
  const { grids, grid, cover, pending } = forecast
  const timeline = useTimeline(grid?.times, grid?.timeZone)
  const temperature = fieldAt(grids, 'temperature_2m', timeline.time)
  const wind = useMemo(() => windAt(grids, windHeight), [grids, windHeight])

  const land = useLand(grids.sea)
  const warnings = useWarnings(timeline, view?.center ?? FRANCE_CENTER, point)
  // The globe is seen from too far for the details of the IGN map to matter.
  const beyondIgn =
    mode !== 'immersive' &&
    view !== null &&
    warnings.countries.length > 0 &&
    isBeyondIgn(warnings.country?.code ?? null, view.zoom)
  const basemap = basemapFor(language, basemapChoice, beyondIgn)
  const observed = useObservedSky(grid, timeline, cloudsShown)
  const flashes = useObservedFlashes(grid, timeline, flashesShown)
  const { setBusy } = timeline
  const loadingImages = observed.state === 'loading' || flashes.state === 'loading'
  useEffect(() => setBusy(loadingImages), [setBusy, loadingImages])

  /** What the map is waiting for, in words. */
  function describeLoading(): string | null {
    if (pending.base) return text.loading.forecast
    const late = shown.filter(({ id }) => {
      const group = groupFor(id)
      return group && pending[group]
    })
    if (late.length > 0) return text.loading.layers(late.map(({ id }) => text.layers[id].name).join(', '))
    if (observed.state === 'loading') return text.loading.clouds
    if (flashes.state === 'loading') return text.loading.lightning
    return null
  }
  const alertsShown = shown.some(({ id }) => id === 'vigilance')
  const zonesOnScreen = view && alertsShown ? zonesWithin(warnings.zones, view.bounds).map(({ properties }) => properties) : []
  const alertLevels = [...new Set(zonesOnScreen.map(({ level }) => level))].toSorted()
  /** Attribution required by the licences of the data and of the maps, on screen and in exported images. */
  const seenAt = observed.data?.instant ?? flashes.data?.instant
  const credits = text.map.credits({
    source: MODEL_SOURCES[model],
    basemap: mode === 'immersive' ? null : basemap,
    satelliteYear: seenAt ? new Date(seenAt).getUTCFullYear() : null,
    air: groups.includes('environment'),
    sea: groups.includes('sea'),
    warnings: {
      france: zonesOnScreen.some(({ country }) => country === FRANCE),
      world: zonesOnScreen.some(({ country }) => country !== FRANCE),
    },
  })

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
    const id = window.setTimeout(() => setNotice(null), Math.max(NOTICE_MS, notice.length * NOTICE_MS_PER_LETTER))
    return () => window.clearTimeout(id)
  }, [notice])

  /** The analysis stays folded if it was: the card on the map gives the weather of the new place. */
  function selectPoint(next: SelectedPoint | null) {
    setPoint(next)
    setTerrainAltitude(null)
  }

  function changeMode(next: ViewMode) {
    // A flight belongs to the engine that performed it: the next one starts from the current view.
    setFlight(null)
    setMode(next)
    if (next === '3d' && !gesturesTold.current) {
      gesturesTold.current = true
      setNotice('reliefGestures')
    }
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
      setNotice('mapNotReady')
      return
    }
    const { time } = timeline
    const caption = time
      ? `${dayLongLabel(time)}, ${clockLabel(time)} (${text.timeOf(timeZonePlace(timeline.timeZone))})`
      : APP_NAME
    try {
      const name = `${APP_NAME.toLowerCase()}-${time?.replace(/[:T]/g, '-') ?? 'carte'}.png`
      await downloadMapImage(canvases, caption, credits, name)
      setNotice('exported')
    } catch (error) {
      console.warn('Export de la carte', error)
      setNotice('exportRefused')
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
    // As if it had been chosen in French: a view does not bring French names into another language either.
    setBasemapChoice({ id: saved.basemap, language: 'fr', beyondIgn: false })
    layers.restore(saved.layers, saved.windAnimation, saved.windHeight)
    setModel(saved.model)
    selectPoint(saved.point)
    setExaggeration(saved.exaggeration)
    setHillshade(saved.hillshade)
    setSceneState(saved.scene)
    const first = timeline.instants[0] ?? Date.now()
    if (saved.instant !== null && saved.instant >= first) timeline.selectInstant(saved.instant)
    else {
      timeline.followNow()
      if (saved.instant !== null) setNotice('viewExpired')
    }
  }

  function reset() {
    changeMode('2d')
    setFlight({ to: 'france' })
    setBasemapChoice(null)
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
    setBasemap: (id: BasemapId) => setBasemapChoice({ id, language, beyondIgn }),
    /** True when another map takes the place of the IGN one, which has no detail here. */
    basemapReplaced: basemap !== basemapFor(language, basemapChoice, false),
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
    /** Shows a country, or its `part` when it is too large to be seen whole. */
    showCountry: (country: Country, part: BBox | undefined) =>
      setFlight(country.code === FRANCE ? { to: 'france' } : { to: 'place', ...viewOf(country, part) }),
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
    land,
    /** Official warnings of the world, for the bell, the map and the analysis of a place. */
    warnings,
    /** Colours of the zones on screen. */
    alertLevels,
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
    clearPoint: () => {
      timeline.endPeek()
      setPoint(null)
    },
    terrainAltitude,
    setTerrainAltitude,
    analysisTab,
    setAnalysisTab: (next: AnalysisTab) => {
      // The hour of a night is only of use beside the list of the nights.
      if (next !== 'night') timeline.endPeek()
      setAnalysisTab(next)
    },

    sidebar,
    setSidebar,
    analysisOpen,
    setAnalysisOpen,
    loading: describeLoading(),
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
