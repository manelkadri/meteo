'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  Compass,
  Crosshair,
  Fullscreen,
  Globe2,
  Minimize2,
  Mountain,
  RotateCcw,
  RotateCw,
  Route,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { AstronomyPanel } from './astronomy-panel'
import { ImmersiveControls } from './immersive-controls'
import { TopographicProfilePanel } from './topographic-profile'
import type { CesiumController, TopoProfileState } from './cesium-viewer'
import { computeAstronomy } from '@/lib/weather/astronomy'
import { ARCGIS_TERRAIN_CREDIT, type ImmersionSettings } from '@/lib/weather/immersion'
import type { WeatherGrid } from '@/lib/weather/grid'
import type { LayerState } from '@/lib/weather/catalog'
import type { ViewMode } from '@/lib/weather/basemaps'
import { fmt, nowInTimeZone } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

const CesiumViewer = dynamic(() => import('./cesium-viewer'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#05090e]">
      <div className="animate-pulse rounded-full border border-hairline bg-panel/95 px-3.5 py-1.5 font-mono text-[10.5px] text-muted-foreground">
        Chargement de la vue immersive…
      </div>
    </div>
  ),
})

export interface ImmersivePoint {
  lng: number
  lat: number
  label?: string
}

interface ImmersiveViewProps {
  grid: WeatherGrid | null
  timeIndex: number
  selectedTime: string | null
  point: ImmersivePoint | null
  flyTo: { lng: number; lat: number; zoom: number; key: number } | null
  layers: LayerState[]
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  immersion: ImmersionSettings
  onImmersionChange: (patch: Partial<ImmersionSettings>) => void
  exaggeration: number
  /** Geographic centre of the MapLibre/immersive view, used for astronomy when no point is selected. */
  center: { lng: number; lat: number }
  onExaggerationChange: (value: number) => void
  timeZone: string
  initialView: { lng: number; lat: number; altitude: number }
  onMapClick: (coords: { lng: number; lat: number }) => void
  onCenterChange: (center: { lng: number; lat: number }) => void
  onTerrainProbe: (probe: { lng: number; lat: number; altitude: number | null }) => void
}

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: '2d', label: '2D' },
  { id: '3d', label: 'Relief 3D' },
  { id: 'immersive', label: 'Immersif' },
]

export function ImmersiveView({
  grid,
  timeIndex,
  selectedTime,
  point,
  flyTo,
  layers,
  viewMode,
  onViewModeChange,
  immersion,
  onImmersionChange,
  exaggeration,
  center,
  onExaggerationChange,
  timeZone,
  initialView,
  onMapClick,
  onCenterChange,
  onTerrainProbe,
}: ImmersiveViewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [controller, setController] = useState<CesiumController | null>(null)
  const [viewerNotice, setViewerNotice] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileMode, setProfileMode] = useState(false)
  const [profileState, setProfileState] = useState<TopoProfileState | null>(null)
  const [mapHoverIndex, setMapHoverIndex] = useState<number | null>(null)
  const pointRef = useRef(point)
  useEffect(() => {
    pointRef.current = point
  }, [point])
  const handleProbe = useCallback(
    (altitude: number | null) => {
      const target = pointRef.current
      if (target) onTerrainProbe({ lng: target.lng, lat: target.lat, altitude })
    },
    [onTerrainProbe],
  )

  const handleProfileUpdate = useCallback((state: TopoProfileState) => {
    setProfileState(state)
  }, [])

  function closeProfileTool() {
    setProfileMode(false)
    setProfileState(null)
    setMapHoverIndex(null)
  }

  function toggleProfileTool() {
    if (profileMode) {
      controller?.profile.clear()
      closeProfileTool()
      return
    }
    setProfileMode(true)
    setProfileState(null)
    setMapHoverIndex(null)
  }

  const astronomyTime = selectedTime ?? nowInTimeZone(timeZone).isoHour
  const astronomyCenter = point ? { lng: point.lng, lat: point.lat } : center
  const astronomy = useMemo(
    () => computeAstronomy(astronomyTime, astronomyCenter.lat, astronomyCenter.lng, timeZone),
    [astronomyTime, astronomyCenter.lat, astronomyCenter.lng, timeZone],
  )

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!settingsOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [settingsOpen])

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch (error) {
      console.warn('[v0] fullscreen-error', error)
    }
  }

  const cameraButtons: {
    label: string
    icon: React.ReactNode
    onClick: () => void
    pressed?: boolean
  }[] = [
    { label: 'Réinitialiser la caméra', icon: <RotateCcw className="size-3.5" aria-hidden />, onClick: () => controller?.resetCamera() },
    { label: 'Vue globale (globe)', icon: <Globe2 className="size-3.5" aria-hidden />, onClick: () => controller?.viewGlobal() },
    { label: 'Vue régionale', icon: <Compass className="size-3.5" aria-hidden />, onClick: () => controller?.viewRegional() },
    { label: 'Vue oblique', icon: <Mountain className="size-3.5" aria-hidden />, onClick: () => controller?.viewOblique() },
    { label: 'Vue verticale', icon: <Crosshair className="size-3.5" aria-hidden />, onClick: () => controller?.viewTopDown() },
    {
      label: 'Rotation automatique',
      icon: <RotateCw className="size-3.5" aria-hidden />,
      onClick: () => onImmersionChange({ autoRotate: !immersion.autoRotate }),
      pressed: immersion.autoRotate,
    },
    {
      label: 'Profil topographique',
      icon: <Route className="size-3.5" aria-hidden />,
      onClick: () => toggleProfileTool(),
      pressed: profileMode,
    },
    {
      label: isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran',
      icon: isFullscreen ? <Minimize2 className="size-3.5" aria-hidden /> : <Fullscreen className="size-3.5" aria-hidden />,
      onClick: () => void toggleFullscreen(),
      pressed: isFullscreen,
    },
  ]

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden bg-[#05090e]">
      <CesiumViewer
        grid={grid}
        timeIndex={timeIndex}
        selectedTime={selectedTime}
        point={point ? { lng: point.lng, lat: point.lat } : null}
        flyTo={flyTo}
        layers={layers}
        immersion={immersion}
        exaggeration={exaggeration}
        astronomy={astronomy}
        center={center}
        timeZone={timeZone}
        initialView={initialView}
        onMapClick={onMapClick}
        onCenterChange={onCenterChange}
        onProbe={handleProbe}
        onController={setController}
        onError={(message) => setViewerNotice(message)}
        profileMode={profileMode}
        onProfileUpdate={handleProfileUpdate}
        onProfileHover={setMapHoverIndex}
      />

      {/* 2D / Relief 3D / Immersif switch */}
      <div className="absolute left-3 top-3 z-20 flex items-center gap-0.5 rounded-md border border-hairline bg-panel/95 p-0.5 shadow-lg backdrop-blur-md">
        {VIEW_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onViewModeChange(mode.id)}
            aria-pressed={viewMode === mode.id}
            className={cn(
              'flex h-7 items-center rounded-[4px] px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
              viewMode === mode.id
                ? 'bg-signal text-signal-ink'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {mode.label}
          </button>
        ))}
      </div>

      {/* Immersive settings: on narrow viewports the left panel is hidden, so the same controls live in a drawer. */}
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Ouvrir les réglages de la vue immersive"
        aria-expanded={settingsOpen}
        aria-controls="immersive-settings-drawer"
        title="Réglages de la vue immersive"
        className="absolute right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-md border border-hairline bg-panel/95 text-muted-foreground shadow-lg backdrop-blur-md transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal md:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
      </button>

      {settingsOpen && (
        <>
          <button
            type="button"
            aria-label="Fermer les réglages"
            tabIndex={-1}
            onClick={() => setSettingsOpen(false)}
            className="absolute inset-0 z-30 cursor-default bg-chassis/60 md:hidden"
          />
          <aside
            id="immersive-settings-drawer"
            aria-label="Réglages de la vue immersive"
            className="mc-enter mc-scroll absolute inset-y-0 right-0 z-40 w-[292px] max-w-[86%] overflow-y-auto border-l border-hairline bg-panel/95 shadow-2xl backdrop-blur-md md:hidden"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-panel/95 px-3 py-2 backdrop-blur-md">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Réglages immersifs</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Fermer les réglages de la vue immersive"
                className="grid size-7 place-items-center rounded-[5px] border border-hairline text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
            <ImmersiveControls
              immersion={immersion}
              onImmersionChange={onImmersionChange}
              exaggeration={exaggeration}
              onExaggeration={onExaggerationChange}
            />
            <p className="px-3 py-2 font-mono text-[8.5px] leading-snug text-muted-foreground/75">
              Mêmes réglages que le panneau « Vue immersive » du panneau gauche (visible à partir de 768 px). Les
              couches météo et la barre du temps restent accessibles depuis les menus et le bas de l’écran.
            </p>
          </aside>
        </>
      )}

      {/* Camera controls */}
      <div
        role="group"
        aria-label="Contrôles de la caméra 3D"
        className="absolute left-3 top-[52px] z-20 flex max-w-[228px] flex-wrap gap-1"
      >
        {cameraButtons.map((button) => (
          <button
            key={button.label}
            type="button"
            onClick={button.onClick}
            aria-label={button.label}
            aria-pressed={button.pressed}
            title={button.label}
            className={cn(
              'grid size-8 place-items-center rounded-md border shadow-lg backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
              button.pressed
                ? 'border-signal/70 bg-signal/15 text-signal'
                : 'border-hairline bg-panel/90 text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {button.icon}
          </button>
        ))}
      </div>

      {viewerNotice && (
        <p
          role="status"
          className="mc-enter absolute left-1/2 top-3 z-20 max-w-[420px] -translate-x-1/2 rounded-full border border-signal/40 bg-chassis/95 px-3.5 py-1.5 font-mono text-[10px] text-foreground shadow-xl"
        >
          {viewerNotice}
        </p>
      )}

      {profileMode ? (
        <TopographicProfilePanel
          state={profileState}
          mapHoverIndex={mapHoverIndex}
          onValidate={() => controller?.profile.finish()}
          onClear={() => {
            controller?.profile.clear()
            setMapHoverIndex(null)
          }}
          onHover={(index) => controller?.profile.hover(index)}
          onClose={() => {
            controller?.profile.clear()
            closeProfileTool()
          }}
        />
      ) : (
        <AstronomyPanel
          selectedTime={astronomyTime}
          astronomy={astronomy}
          center={astronomyCenter}
          timeZone={timeZone}
        />
      )}

      {/* Attribution strip (providers credit is shown here; Cesium's default credit bar is hidden) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-7 items-center justify-between gap-3 border-t border-hairline/70 bg-chassis/85 px-3 font-mono text-[10px] text-muted-foreground backdrop-blur-sm">
        <span className="shrink-0 tabular-nums text-foreground/80">
          Globe 3D · {fmt(Math.abs(center.lat), 2)}° {center.lat >= 0 ? 'N' : 'S'} · {fmt(Math.abs(center.lng), 2)}°{' '}
          {center.lng >= 0 ? 'E' : 'O'}
        </span>
        <p
          className="truncate"
          title={`Imagerie Plan IGN : © IGN – Géoplateforme (Licence Ouverte) · Relief : ${ARCGIS_TERRAIN_CREDIT} (ArcGIS World Elevation 3D) · Globe : © CesiumJS (Apache 2.0) · Données météo : Open-Meteo, Météo-France (CC BY 4.0)`}
        >
          Imagerie © IGN – Géoplateforme · Relief © Esri ({ARCGIS_TERRAIN_CREDIT}) · Globe © CesiumJS · Données
          Open-Meteo, Météo-France (CC BY 4.0)
        </p>
      </div>
    </div>
  )
}
