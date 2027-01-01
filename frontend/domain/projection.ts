import type { BBox } from '@/shared/grid'

const RADIANS = Math.PI / 180

/** Position on the square of the map, from 0 to 1. The map stretches the poles: latitudes are not evenly spaced. */
export const mercatorX = (lng: number) => (lng + 180) / 360
export const mercatorY = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * RADIANS) / 2)) / (2 * Math.PI)

/** Latitude at a height of an image laid over an area, from 0 at the top to 1 at the bottom. */
export function latitudeAt({ north, south }: Pick<BBox, 'north' | 'south'>, position: number): number {
  const top = mercatorY(north)
  const y = top + (mercatorY(south) - top) * position
  return (2 * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - Math.PI / 2) / RADIANS
}

/**
 * Width of the fade on the four edges, as a fraction of the image: it hides the end of the grid.
 * Narrow, because the view may come close to this end before another grid is loaded.
 */
const EDGE_FADE = 0.03

export function fadeAt(position: number): number {
  const t = Math.min(1, Math.min(position, 1 - position) / EDGE_FADE)
  return t * t * (3 - 2 * t)
}
