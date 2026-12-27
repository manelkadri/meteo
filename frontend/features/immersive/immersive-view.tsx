'use client'

import { useEffect, useRef } from 'react'
import type { TerrainProvider } from 'cesium'
import { Axis3d, Earth, Route } from 'lucide-react'
import { FRANCE_CENTER, FRANCE_ZOOM } from '@/frontend/domain/grid'
import {
  EngineFailure,
  ForecastStatus,
  MapControls,
  MapCredits,
  MapNotice,
  Origins,
} from '@/frontend/features/map/overlays'
import { Loading } from '@/frontend/ui/feedback'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { AstronomyPanel } from './astronomy-panel'
import { addPin, sampleAltitudes, setBasemap, setReliefDetail, setTerrain } from './globe/ground'
import { applyLight, cloudShade, setClock } from './globe/light'
import { ProfilePanel } from './profile-panel'
import { useGlobe, type LoadedGlobe } from './use-globe'
import { useProfile } from './use-profile'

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
      return [canvas]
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
      <MapControls
        onZoomIn={() => loaded?.camera.zoomBy(2)}
        onZoomOut={() => loaded?.camera.zoomBy(0.5)}
        extra={[
          { label: 'Voir la Terre entière', icon: <Earth />, onClick: () => loaded?.camera.showWholeEarth() },
          { label: 'Incliner ou redresser la vue', icon: <Axis3d />, onClick: () => loaded?.camera.toggleTilt() },
          { label: 'Profil topographique', icon: <Route />, pressed: profile.active, onClick: profile.toggle },
        ]}
      />
      <Origins />
      {profile.active ? <ProfilePanel tool={profile} /> : <AstronomyPanel />}
      <MapCredits />

      <MapNotice>
        {failed ? (
          <EngineFailure
            title="Le globe ne peut pas s’afficher"
            message="Une erreur est survenue. La carte 2D et le relief restent disponibles."
          />
        ) : loaded || forecast.error ? (
          <ForecastStatus />
        ) : (
          <div className="rounded-lg bg-surface/95 px-3 shadow-float [&_p]:py-2">
            <Loading>Chargement du globe</Loading>
          </div>
        )}
      </MapNotice>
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
  const { forecast, observed, timeline, layers, scene, exaggeration, astronomy, astronomyPlace } = useWorkspace()
  const { grid } = forecast
  const { data: sky } = observed
  const { items } = layers
  const { index } = timeline
  const { clouds: settings, quality, lighting } = scene
  const { brightness, visibility } = astronomy
    ? cloudShade(astronomy, astronomyPlace, lighting.moonIntensity > 0)
    : { brightness: 1, visibility: 1 }
  const clouds = loaded?.clouds

  useEffect(() => {
    const shade = { brightness, visibility }
    clouds?.update({ grid, observed: sky, timeIndex: index, layers: items, shade, settings, quality, exaggeration })
  }, [clouds, grid, sky, index, items, brightness, visibility, settings, quality, exaggeration])
  // Only the forecast can drift: the clouds of the satellite are where they were seen.
  const drift = sky ? 0 : settings.drift
  useEffect(() => clouds?.setDrift(drift), [clouds, drift])
}

function useFlight(loaded: LoadedGlobe | null) {
  const { flight } = useWorkspace()
  useEffect(() => {
    if (!loaded || !flight) return
    if (flight.to === 'france') loaded.camera.show(FRANCE_CENTER, { zoom: FRANCE_ZOOM })
    else if (flight.to === 'place') loaded.camera.show(flight, { zoom: flight.zoom, seconds: 2 })
    else {
      const { center, height, range, pitch, bearing } = flight.camera
      loaded.camera.show({ ...center, height }, { range, pitch, heading: bearing })
    }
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
