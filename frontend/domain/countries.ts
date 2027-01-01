import type { BBox } from '@/shared/grid'
import { boxOf, contains, isInBox } from './geometry'
import { MIN_ZOOM } from './grid'

/** A country that is centred on the map, or that can be. */
export interface Country {
  /** ISO code, such as "ES". */
  code: string
  /** A point well inside the country: the centre of its outline can be in another one. */
  label: [number, number]
  polygons: GeoJSON.Position[][][]
  box: BBox
}

type CountryFeature = GeoJSON.Feature<GeoJSON.MultiPolygon, { code: string; label: [number, number] }>

export const FRANCE = 'FR'

/** Degrees. Further from any coast, the map shows the high sea. */
const NEAR_COAST = 3

export function toCountries({ features }: { features: CountryFeature[] }): Country[] {
  return features.map(({ properties, geometry }) => ({
    ...properties,
    polygons: geometry.coordinates,
    box: boxOf(geometry.coordinates),
  }))
}

/** Country under a point, or the nearest one: most views of an island are centred on the sea. */
export function countryNear(countries: Country[], lng: number, lat: number): Country | null {
  const under = countries.find(({ box, polygons }) => isInBox(box, lng, lat) && contains(polygons, lng, lat))
  if (under) return under
  const shrink = Math.cos((lat * Math.PI) / 180)
  let nearest: Country | null = null
  let distance = NEAR_COAST
  for (const country of countries) {
    if (!isInBox(country.box, lng, lat, distance / shrink)) continue
    for (const [outline] of country.polygons) {
      for (const [x, y] of outline) {
        const own = Math.hypot((x - lng) * shrink, y - lat)
        if (own >= distance) continue
        distance = own
        nearest = country
      }
    }
  }
  return nearest
}

/** Zoom that shows a country whole. Its islands far away are left out: its first polygon is the largest. */
function zoomOn({ polygons }: Country): number {
  const { west, south, east, north } = boxOf(polygons.slice(0, 1))
  return Math.min(Math.log2(430 / (east - west)), Math.log2(260 / (north - south)), 8)
}

/** Zoom on a part of a country that is too large for the map. */
const REGION_ZOOM = 5

/** Where to look at a country: the whole of it, or `part` when it is too large to be seen at once. */
export function viewOf(country: Country, part: BBox | undefined): { lng: number; lat: number; zoom: number } {
  const zoom = zoomOn(country)
  const [lng, lat] = country.label
  if (zoom >= MIN_ZOOM || !part) return { lng, lat, zoom: Math.max(MIN_ZOOM, zoom) }
  return { lng: (part.west + part.east) / 2, lat: (part.south + part.north) / 2, zoom: REGION_ZOOM }
}
