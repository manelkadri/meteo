import type { BBox } from '@/shared/grid'
import { FRANCE, type Country } from './countries'
import { isInBox } from './geometry'
import { FRANCE_BOUNDS } from './grid'
import type { Department } from './vigilance'

export type IsLand = (lng: number, lat: number) => boolean

/** Pixels on each side. */
const SIZE = 768
/**
 * Width of the line around each outline, in degrees. It closes the gaps between two outlines that do not come from
 * the same source, and keeps the symbols off the beach.
 */
const COAST = 0.04

const [[WEST, SOUTH], [EAST, NORTH]] = FRANCE_BOUNDS
const isMainland = ([[[lng, lat]]]: GeoJSON.Position[][]) =>
  isInBox({ west: WEST, south: SOUTH, east: EAST, north: NORTH }, lng, lat, 1)

/**
 * Land within an area, painted once: looking up a pixel is much faster than following the coasts for each symbol.
 * The departments are finer than the outline of France.
 */
export function landWithin({ west, east, south, north }: BBox, countries: Country[], departments: Department[]): IsLand {
  const canvas = new OffscreenCanvas(SIZE, SIZE)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const [perLng, perLat] = [SIZE / (east - west), SIZE / (north - south)]
  const outlines = [
    ...countries.flatMap(({ code, polygons }) =>
      code === FRANCE && departments.length > 0 ? polygons.filter((polygon) => !isMainland(polygon)) : polygons,
    ),
    ...departments.flatMap(({ zone }) => zone.polygons),
  ]
  context.lineWidth = Math.max(1, COAST * perLng)
  for (const rings of outlines) {
    const path = new Path2D()
    for (const ring of rings) {
      ring.forEach(([lng, lat], index) => {
        const [x, y] = [(lng - west) * perLng, (north - lat) * perLat]
        if (index === 0) path.moveTo(x, y)
        else path.lineTo(x, y)
      })
      path.closePath()
    }
    context.fill(path, 'evenodd')
    context.stroke(path)
  }
  const { data } = context.getImageData(0, 0, SIZE, SIZE)
  return (lng, lat) => {
    const x = Math.floor((lng - west) * perLng)
    const y = Math.floor((north - lat) * perLat)
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE && data[(y * SIZE + x) * 4 + 3] > 127
  }
}
