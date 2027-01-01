import 'server-only'

type Ring = GeoJSON.Position[]

/** Degrees. A small zone keeps its details, a large one is only seen from afar. */
const FINEST = 0.003
const COARSEST = 0.03
/** Share of the size of a zone that cannot be seen once it is drawn. */
const SHARE = 1 / 160
/** Decimals kept: about a hundred metres. */
const PRECISION = 1000

const round = (value: number) => Math.round(value * PRECISION) / PRECISION

function distanceToSegment([x, y]: GeoJSON.Position, [ax, ay]: GeoJSON.Position, [bx, by]: GeoJSON.Position): number {
  const dx = bx - ax
  const dy = by - ay
  const squared = dx * dx + dy * dy
  const along = squared === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / squared))
  return Math.hypot(x - ax - along * dx, y - ay - along * dy)
}

/** Douglas-Peucker: keeps the points that are further than `tolerance` from the line that would replace them. */
function simplifyRing(ring: Ring, tolerance: number): Ring {
  const kept = new Set([0, ring.length - 1])
  const spans: [number, number][] = [[0, ring.length - 1]]
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [first, last] = span
    let furthest = -1
    let distance = tolerance
    for (let i = first + 1; i < last; i++) {
      const own = distanceToSegment(ring[i], ring[first], ring[last])
      if (own > distance) {
        distance = own
        furthest = i
      }
    }
    if (furthest < 0) continue
    kept.add(furthest)
    spans.push([first, furthest], [furthest, last])
  }
  return ring.filter((_, index) => kept.has(index)).map(([lng, lat]) => [round(lng), round(lat)])
}

function sizeOf(polygons: Ring[][]): number {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [outline] of polygons) {
    for (const [lng, lat] of outline) {
      west = Math.min(west, lng)
      east = Math.max(east, lng)
      south = Math.min(south, lat)
      north = Math.max(north, lat)
    }
  }
  return Math.max(east - west, north - south)
}

/**
 * Outlines light enough to be sent for the whole world. What becomes a line or a point is dropped. A higher
 * `coarseness` leaves fewer points.
 */
export function simplifyPolygons(polygons: Ring[][], coarseness: number): Ring[][] {
  const tolerance = Math.min(COARSEST, Math.max(FINEST, sizeOf(polygons) * SHARE)) * coarseness
  return polygons
    .map((rings) => rings.map((ring) => simplifyRing(ring, tolerance)).filter((ring) => ring.length > 3))
    .filter((rings) => rings.length > 0)
}

/** Every polygon of a shape, whatever the way it is written. */
export function polygonsOf(shape: GeoJSON.Geometry | null): Ring[][] {
  if (shape?.type === 'Polygon') return [shape.coordinates]
  if (shape?.type === 'MultiPolygon') return shape.coordinates
  if (shape?.type === 'GeometryCollection') return shape.geometries.flatMap(polygonsOf)
  return []
}
