'use client'

import { useEffect, useRef, useState } from 'react'
import type { TerrainProvider } from 'cesium'
import {
  MAX_VERTICES,
  buildProfile,
  sampleLine,
  type LngLat,
  type TopographicProfile,
} from '@/frontend/domain/topographic-profile'
import { sampleAltitudes } from './globe/ground'
import type { LoadedGlobe } from './use-globe'

type Result =
  | { status: 'drawing' }
  | { status: 'sampling' }
  | { status: 'ready'; profile: TopographicProfile }
  | { status: 'failed'; message: string }

const DRAWING: Result = { status: 'drawing' }

/** Finer tiles on short lines, coarser ones on long lines to keep the answer quick. */
function terrainLevel(distanceKm: number): number {
  if (distanceKm > 80) return 10
  return distanceKm > 15 ? 11 : 12
}

/** Topographic profile: the line drawn on the globe, the altitudes read along it, the point being read. */
export function useProfile(loaded: LoadedGlobe | null, terrain: TerrainProvider | null) {
  const [active, setActive] = useState(false)
  const [vertices, setVertices] = useState<LngLat[]>([])
  const [result, setResult] = useState<Result>(DRAWING)
  const [hovered, setHovered] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const run = useRef(0)
  const focus = hovered ?? pinned
  const line = loaded?.profileLine

  useEffect(() => line?.draw(vertices), [line, vertices])
  useEffect(() => line?.setPoints(result.status === 'ready' ? result.profile.points : []), [line, result])
  useEffect(() => line?.highlight(focus), [line, focus])

  /** A new line makes the previous altitudes, and any answer still on its way, obsolete. */
  function restart(next: LngLat[]) {
    run.current++
    setVertices(next)
    setResult(DRAWING)
    setHovered(null)
    setPinned(null)
  }

  async function compute() {
    if (!loaded || vertices.length < 2) return
    if (!terrain) {
      setResult({ status: 'failed', message: 'Le modèle d’altitude n’est pas disponible.' })
      return
    }
    const current = ++run.current
    setResult({ status: 'sampling' })
    let next: Result
    try {
      const points = sampleLine(vertices)
      const level = terrainLevel(points[points.length - 1].distanceKm)
      const profile = buildProfile(points, await sampleAltitudes(loaded.globe, terrain, level, points))
      next = profile
        ? { status: 'ready', profile }
        : { status: 'failed', message: 'Aucune altitude connue le long de ce tracé.' }
    } catch (error) {
      console.warn('Profil topographique', error)
      next = { status: 'failed', message: 'Les altitudes n’ont pas pu être lues. Vérifiez votre connexion.' }
    }
    if (current === run.current) setResult(next)
  }

  return {
    active,
    vertices,
    result,
    focus,
    toggle: () => {
      restart([])
      setActive(!active)
    },
    clear: () => restart([]),
    addVertex: (vertex: LngLat) => {
      if (vertices.length < MAX_VERTICES) restart([...vertices, vertex])
    },
    compute,
    /** Pointer on the chart, or on the line drawn on the globe. */
    hover: setHovered,
    hoverPixel: (pixel: { x: number; y: number }) => {
      if (result.status === 'ready') setHovered(line?.indexAt(pixel) ?? null)
    },
    pin: setPinned,
  }
}

export type ProfileTool = ReturnType<typeof useProfile>
