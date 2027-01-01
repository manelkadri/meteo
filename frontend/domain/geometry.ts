import type { BBox } from '@/shared/grid'

type Polygons = GeoJSON.Position[][][]

/** Smallest box around the outlines. */
export function boxOf(polygons: Polygons): BBox {
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity }
  for (const [outline] of polygons) {
    for (const [lng, lat] of outline) {
      box.west = Math.min(box.west, lng)
      box.east = Math.max(box.east, lng)
      box.south = Math.min(box.south, lat)
      box.north = Math.max(box.north, lat)
    }
  }
  return box
}

export const isInBox = ({ west, south, east, north }: BBox, lng: number, lat: number, margin = 0) =>
  lng >= west - margin && lng <= east + margin && lat >= south - margin && lat <= north + margin

/** Counts the sides that a line to the east crosses: an odd number means inside. Holes come out by themselves. */
export function contains(polygons: Polygons, lng: number, lat: number): boolean {
  return polygons.some((rings) => {
    let inside = false
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x, y] = ring[i]
        const [previousX, previousY] = ring[j]
        if (y > lat !== previousY > lat && lng < ((previousX - x) * (lat - y)) / (previousY - y) + x) inside = !inside
      }
    }
    return inside
  })
}
