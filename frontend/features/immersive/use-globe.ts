'use client'

import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import type { ScreenSpaceEventHandler, TerrainProvider } from 'cesium'
import type { MapView } from '@/frontend/domain/grid'
import type { LngLat } from '@/frontend/domain/topographic-profile'
import { CARD_LOST } from '@/frontend/features/map/use-map'
import { setCursor } from '@/frontend/workspace/cursor-store'
import { AutoRotation, GlobeCamera } from './globe/camera'
import { CloudField } from './globe/clouds'
import { createGlobe, loadCesium, type Globe } from './globe/create-globe'
import { pickGround } from './globe/ground'
import { createAtmosphere } from './globe/light'
import { ProfileLine } from './globe/profile-line'
import { loadTerrain } from './globe/terrain'

export interface LoadedGlobe {
  globe: Globe
  camera: GlobeCamera
  rotation: AutoRotation
  clouds: CloudField
  profileLine: ProfileLine
  applyAtmosphere: ReturnType<typeof createAtmosphere>
}

interface UseGlobeOptions {
  container: RefObject<HTMLDivElement | null>
  /** Where to look first. */
  start: { place: LngLat; zoom: number }
  onClick: (place: LngLat, pixel: { x: number; y: number }) => void
  onDoubleClick: () => void
  onHover: (pixel: { x: number; y: number }) => void
  onView: (view: MapView) => void
  onTerrainError: () => void
}

/** Two clicks closer than this are one double click. */
const DOUBLE_CLICK_MS = 300

/** Life cycle of the Cesium globe. The relief arrives later: the globe is usable without it. */
export function useGlobe({ container, start, ...events }: UseGlobeOptions) {
  const [loaded, setLoaded] = useState<LoadedGlobe | null>(null)
  const [terrain, setTerrain] = useState<TerrainProvider | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const placeCamera = useEffectEvent((camera: GlobeCamera) => {
    camera.show(start.place, { zoom: start.zoom, seconds: 0 })
  })
  const reportClick = useEffectEvent(events.onClick)
  const reportDoubleClick = useEffectEvent(events.onDoubleClick)
  const reportHover = useEffectEvent(events.onHover)
  const reportView = useEffectEvent((camera: GlobeCamera) => events.onView(camera.view()))
  const reportTerrainError = useEffectEvent(events.onTerrainError)

  useEffect(() => {
    const element = container.current
    if (!element) return
    let current: LoadedGlobe | null = null
    let cancelled = false

    function fail(error: unknown) {
      console.warn('Globe', error)
      if (!cancelled) setFailure(String(error))
    }

    loadCesium()
      .then((library) => {
        if (cancelled) return
        const globe = createGlobe(library, element)
        const { widget } = globe
        const camera = new GlobeCamera(globe)
        current = {
          globe,
          camera,
          rotation: new AutoRotation(globe),
          clouds: new CloudField(globe),
          profileLine: new ProfileLine(globe),
          applyAtmosphere: createAtmosphere(globe),
        }
        placeCamera(camera)
        reportView(camera)
        widget.camera.moveEnd.addEventListener(() => reportView(camera))
        widget.scene.renderError.addEventListener((_scene, error) => fail(error))
        widget.canvas.addEventListener('pointerleave', () => setCursor(null))
        // Cesium cannot start again by itself, and a card that has just crashed is better left alone.
        widget.canvas.addEventListener('webglcontextlost', () => {
          if (cancelled) return
          widget.useDefaultRenderLoop = false
          setLoaded(null)
          setTerrain(null)
          fail(CARD_LOST)
        })

        const { ScreenSpaceEventType } = library
        const input = widget.screenSpaceEventHandler
        let lastClick = 0
        input.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
          const now = performance.now()
          const repeated = now - lastClick < DOUBLE_CLICK_MS
          lastClick = now
          const place = repeated ? null : pickGround(globe, position)
          if (place) reportClick({ lng: place.lng, lat: place.lat }, position)
        }, ScreenSpaceEventType.LEFT_CLICK)
        input.setInputAction(() => reportDoubleClick(), ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
        input.setInputAction(({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => {
          setCursor(pickGround(globe, endPosition))
          reportHover(endPosition)
        }, ScreenSpaceEventType.MOUSE_MOVE)

        setLoaded(current)
        loadTerrain(globe).then(
          (provider) => {
            if (!cancelled) setTerrain(provider)
          },
          (error) => {
            console.warn('Relief du globe', error)
            if (!cancelled) reportTerrainError()
          },
        )
      })
      .catch(fail)

    return () => {
      cancelled = true
      if (current) {
        const { widget } = current.globe
        const input = widget.screenSpaceEventHandler
        current.rotation.destroy()
        widget.destroy()
        // Cesium leaves it running: a late mouse event would look for a scene that is gone.
        if (!input.isDestroyed()) input.destroy()
      }
      setLoaded(null)
      setTerrain(null)
      setCursor(null)
    }
  }, [container])

  return { loaded, terrain, failure }
}
