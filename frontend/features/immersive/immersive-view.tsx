'use client'

import { useEffect, useRef } from 'react'
import type { TerrainProvider } from 'cesium'
import { Compass, Crosshair, Earth, Expand, Maximize, Minus, Mountain, Plus, Rotate3d, Route, Shrink } from 'lucide-react'
import { FRANCE_CENTER, FRANCE_ZOOM } from '@/frontend/domain/grid'
import { TERRAIN_CREDIT } from '@/frontend/domain/immersion'
import { ControlGroup, MapCredits, MapNotice } from '@/frontend/features/map/overlays'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { toggleFullscreen, useFullscreen } from '@/frontend/ui/use-fullscreen'
import { DATA_CREDITS, useWorkspace } from '@/frontend/workspace/workspace-context'
import { AstronomyPanel } from './astronomy-panel'
import { OBLIQUE_PITCH, REGIONAL_ZOOM, VERTICAL_PITCH } from './globe/camera'
import { addPin, sampleAltitudes, setBasemap, setReliefDetail, setTerrain } from './globe/ground'
import { applyLight, cloudShade, setClock } from './globe/light'
import { ProfilePanel } from './profile-panel'
import { useGlobe, type LoadedGlobe } from './use-globe'
import { useProfile } from './use-profile'

const CREDITS = `${DATA_CREDITS}, © IGN, © OpenStreetMap, relief © Esri`
/** Tile level used to read the altitude of one point: about 30 m. */
const POINT_LEVEL = 12

/** Globe drawn by Cesium: relief, clouds in volume, sun and moon at the selected hour. */
export function ImmersiveView() {
  const { view, reportView, selectPoint, forecast, registerCapture, notify } = useWorkspace()
  const container = useRef<HTMLDivElement>(null)
  const { loaded, terrain, failed } = useGlobe({
    container,
    start: view ? { place: view.center, zoom: view.zoom } : { place: FRANCE_CENTER, zoom: FRANCE_ZOOM },
    onClick: (place) => (profile.active ? profile.addVertex(place) : selectPoint(place)),
    onDoubleClick: () => {
      if (profile.active) void profile.compute()
    },
    onHover: (pixel) => profile.hoverPixel(pixel),
    onView: reportView,
    onTerrainError: () => notify('Relief indisponible : le globe reste lisse.'),
  })
  const profile = useProfile(loaded, terrain)

  useEffect(() => {
    if (!loaded) return
    return registerCapture(() => {
      const { scene, canvas } = loaded.globe.widget
      scene.render()
      return { canvases: [canvas], credits: CREDITS }
    })
  }, [loaded, registerCapture])

  useBasemap(loaded)
  useRelief(loaded, terrain)
  useSky(loaded)
  useClouds(loaded)
  useFlight(loaded)
  usePoint(loaded, terrain)

  return (
    <div className="absolute inset-0 bg-[#05090e]">
      <div ref={container} role="region" aria-label="Globe météo" className="size-full" />
      <Controls loaded={loaded} profileActive={profile.active} onToggleProfile={profile.toggle} />
      {profile.active ? <ProfilePanel tool={profile} /> : <AstronomyPanel />}
      <MapCredits title={`Relief ArcGIS World Elevation 3D : ${TERRAIN_CREDIT}. Globe CesiumJS (Apache 2.0).`}>
        {CREDITS}
      </MapCredits>

      <MapNotice>
        {failed ? (
          <Failure
            title="Le globe ne peut pas s’afficher"
            message="L’affichage demande WebGL 2. La carte 2D et le relief restent disponibles."
          />
        ) : forecast.error ? (
          <Failure
            title="Prévisions indisponibles pour cette zone"
            message={forecast.error.message}
            onRetry={forecast.retry}
          />
        ) : (
          !loaded && (
            <div className="rounded-lg bg-surface/95 px-3 shadow-float [&_p]:py-2">
              <Loading>Chargement du globe</Loading>
            </div>
          )
        )}
      </MapNotice>
    </div>
  )
}

interface ControlsProps {
  loaded: LoadedGlobe | null
  profileActive: boolean
  onToggleProfile: () => void
}

function Controls({ loaded, profileActive, onToggleProfile }: ControlsProps) {
  const { scene, setScene, goHome, astronomyPlace } = useWorkspace()
  const fullscreen = useFullscreen()
  const camera = loaded?.camera
  return (
    <div className="absolute right-3 top-3 space-y-2">
      <ControlGroup
        controls={[
          { label: 'Zoomer', icon: <Plus />, onClick: () => camera?.zoomBy(2) },
          { label: 'Dézoomer', icon: <Minus />, onClick: () => camera?.zoomBy(0.5) },
          { label: 'Recentrer sur la France', icon: <Maximize />, onClick: goHome },
        ]}
      />
      <ControlGroup
        controls={[
          { label: 'Voir la Terre entière', icon: <Earth />, onClick: () => camera?.showWholeEarth() },
          {
            label: 'Vue régionale',
            icon: <Compass />,
            onClick: () => camera?.show(astronomyPlace, { zoom: REGIONAL_ZOOM }),
          },
          { label: 'Vue oblique', icon: <Mountain />, onClick: () => camera?.tilt(OBLIQUE_PITCH) },
          { label: 'Vue verticale', icon: <Crosshair />, onClick: () => camera?.tilt(VERTICAL_PITCH) },
          {
            label: 'Rotation automatique',
            icon: <Rotate3d />,
            pressed: scene.autoRotate,
            onClick: () => setScene({ autoRotate: !scene.autoRotate }),
          },
        ]}
      />
      <ControlGroup
        controls={[
          { label: 'Profil topographique', icon: <Route />, pressed: profileActive, onClick: onToggleProfile },
          {
            label: fullscreen ? 'Quitter le plein écran' : 'Plein écran',
            icon: fullscreen ? <Shrink /> : <Expand />,
            onClick: () => void toggleFullscreen(),
          },
        ]}
      />
    </div>
  )
}

function useBasemap(loaded: LoadedGlobe | null) {
  const { basemap } = useWorkspace()
  useEffect(() => {
    if (loaded) setBasemap(loaded.globe, basemap)
  }, [loaded, basemap])
}

function useRelief(loaded: LoadedGlobe | null, terrain: TerrainProvider | null) {
  const { scene, exaggeration } = useWorkspace()
  const { terrainEnabled, quality } = scene
  useEffect(() => {
    if (loaded) setTerrain(loaded.globe, terrainEnabled ? terrain : null)
  }, [loaded, terrain, terrainEnabled])
  useEffect(() => {
    if (loaded) setReliefDetail(loaded.globe, exaggeration, quality)
  }, [loaded, exaggeration, quality])
}

/** Sun, moon, atmosphere and automatic rotation. */
function useSky(loaded: LoadedGlobe | null) {
  const { scene, timeline, astronomy, astronomyPlace } = useWorkspace()
  const { lng, lat } = astronomyPlace
  useEffect(() => {
    if (loaded) setClock(loaded.globe, timeline.instant)
  }, [loaded, timeline.instant])
  useEffect(() => {
    if (loaded && astronomy) applyLight(loaded.globe, astronomy, { lng, lat }, scene)
  }, [loaded, astronomy, lng, lat, scene])
  useEffect(() => loaded?.applyAtmosphere(scene.atmosphere), [loaded, scene.atmosphere])
  useEffect(
    () => loaded?.rotation.setSpeed(scene.autoRotate ? scene.rotationSpeed : 0),
    [loaded, scene.autoRotate, scene.rotationSpeed],
  )
}

function useClouds(loaded: LoadedGlobe | null) {
  const { forecast, timeline, layers, scene, exaggeration, astronomy, astronomyPlace } = useWorkspace()
  const { grid } = forecast
  const { items } = layers
  const { index } = timeline
  const { clouds: settings, quality, moonLightEnabled } = scene
  const { brightness, visibility } = astronomy
    ? cloudShade(astronomy, astronomyPlace, moonLightEnabled)
    : { brightness: 1, visibility: 1 }
  const clouds = loaded?.clouds

  useEffect(() => {
    const shade = { brightness, visibility }
    clouds?.update({ grid, timeIndex: index, layers: items, shade, settings, quality, exaggeration })
  }, [clouds, grid, index, items, brightness, visibility, settings, quality, exaggeration])
  useEffect(() => clouds?.setDrift(settings.drift), [clouds, settings.drift])
}

function useFlight(loaded: LoadedGlobe | null) {
  const { flight } = useWorkspace()
  useEffect(() => {
    if (!loaded || !flight) return
    if (flight.to === 'france') loaded.camera.show(FRANCE_CENTER, { zoom: FRANCE_ZOOM })
    else loaded.camera.show(flight, { zoom: flight.zoom, seconds: 2 })
  }, [loaded, flight])
}

/** Pin of the selected point, and its altitude read in the elevation model. */
function usePoint(loaded: LoadedGlobe | null, terrain: TerrainProvider | null) {
  const { point, setTerrainAltitude } = useWorkspace()
  useEffect(() => {
    if (loaded && point) return addPin(loaded.globe, point)
  }, [loaded, point])

  useEffect(() => {
    if (!loaded || !terrain || !point) return
    let cancelled = false
    sampleAltitudes(loaded.globe, terrain, POINT_LEVEL, [point]).then(
      ([altitude]) => {
        if (!cancelled) setTerrainAltitude(altitude)
      },
      (error) => console.warn('Altitude du point', error),
    )
    return () => {
      cancelled = true
    }
  }, [loaded, terrain, point, setTerrainAltitude])
}
