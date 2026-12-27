export interface LngLat {
  lng: number
  lat: number
}

export interface LinePoint extends LngLat {
  /** Distance from the start of the line. */
  distanceKm: number
}

export interface ProfilePoint extends LinePoint {
  /** Metres, or null where the elevation model has no value. */
  altitude: number | null
}

/** Altitudes along a line, with the figures derived from them. Slopes are in percent. */
export interface TopographicProfile {
  points: ProfilePoint[]
  distanceKm: number
  spacingMeters: number
  lowest: { index: number; altitude: number }
  highest: { index: number; altitude: number }
  meanAltitude: number
  ascent: number
  descent: number
  /** Between the two ends. */
  meanSlope: number
  /** Between two neighbouring points, signed. */
  steepest: { slope: number; distanceKm: number }
}

export const MAX_VERTICES = 40
const MAX_SAMPLES = 360
/** The elevation model is not finer than this over most of France. */
const MIN_SPACING_METERS = 100
const EARTH_RADIUS_KM = 6371.0088

export function distanceKm(a: LngLat, b: LngLat): number {
  const radians = Math.PI / 180
  const dLat = (b.lat - a.lat) * radians
  const dLng = (b.lng - a.lng) * radians
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function lineLengthKm(vertices: LngLat[]): number {
  return vertices.slice(1).reduce((total, vertex, index) => total + distanceKm(vertices[index], vertex), 0)
}

/** Evenly spaced points along the line, both ends included. */
export function sampleLine(vertices: LngLat[]): LinePoint[] {
  const total = lineLengthKm(vertices)
  if (total === 0) return []
  const count = Math.max(2, Math.min(MAX_SAMPLES, Math.ceil((total * 1000) / MIN_SPACING_METERS) + 1))

  const points: LinePoint[] = []
  let segment = 0
  let segmentStart = 0
  let segmentLength = distanceKm(vertices[0], vertices[1])
  for (let i = 0; i < count; i++) {
    const target = (total * i) / (count - 1)
    while (segment < vertices.length - 2 && target > segmentStart + segmentLength) {
      segmentStart += segmentLength
      segment++
      segmentLength = distanceKm(vertices[segment], vertices[segment + 1])
    }
    const share = segmentLength > 0 ? Math.min(1, (target - segmentStart) / segmentLength) : 0
    const from = vertices[segment]
    const to = vertices[segment + 1]
    points.push({
      lng: from.lng + (to.lng - from.lng) * share,
      lat: from.lat + (to.lat - from.lat) * share,
      distanceKm: target,
    })
  }
  return points
}

/** Null when the elevation model covers less than two points of the line. */
export function buildProfile(line: LinePoint[], altitudes: (number | null)[]): TopographicProfile | null {
  const points = line.map((point, index) => ({ ...point, altitude: altitudes[index] ?? null }))
  const known = points.flatMap(({ altitude }, index) => (altitude === null ? [] : { index, altitude }))
  if (known.length < 2) return null

  let ascent = 0
  let descent = 0
  let steepest = { slope: 0, distanceKm: 0 }
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    if (from.altitude === null || to.altitude === null) continue
    const climb = to.altitude - from.altitude
    if (climb > 0) ascent += climb
    else descent -= climb
    const slope = climb / ((to.distanceKm - from.distanceKm) * 10)
    if (Math.abs(slope) > Math.abs(steepest.slope)) {
      steepest = { slope, distanceKm: (from.distanceKm + to.distanceKm) / 2 }
    }
  }

  const total = points[points.length - 1].distanceKm
  return {
    points,
    distanceKm: total,
    spacingMeters: (total * 1000) / (points.length - 1),
    lowest: known.reduce((best, item) => (item.altitude < best.altitude ? item : best)),
    highest: known.reduce((best, item) => (item.altitude > best.altitude ? item : best)),
    meanAltitude: known.reduce((sum, item) => sum + item.altitude, 0) / known.length,
    ascent,
    descent,
    meanSlope: (known[known.length - 1].altitude - known[0].altitude) / (total * 10),
    steepest,
  }
}
