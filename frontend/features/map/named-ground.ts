import type { ExpressionSpecification, FilterSpecification, LayerSpecification, SourceSpecification } from 'maplibre-gl'
import type { LanguageId } from '@/shared/language'
import type { Theme } from '@/shared/theme'

/**
 * OpenStreetMap, drawn here from its shapes. The names come apart from the drawing, in many languages: they can follow
 * the one of the interface, which an image of a map never does.
 */
export const NAMED_GROUND = 'named-ground'
export const NAMED_GROUND_SOURCE: SourceSpecification = { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }
export const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'

const COLORS = {
  light: {
    land: '#f4f1ea',
    wood: '#dde7d0',
    ice: '#ffffff',
    water: '#b3d2e6',
    building: '#e2dcd1',
    minor: '#dad3c6',
    road: '#dfc98f',
    motorway: '#e5a463',
    rail: '#b9b6b0',
    region: '#a9a2b5',
    border: '#7d7391',
    sea: '#3f6f90',
    name: '#26262b',
    country: '#4b4260',
    edge: '#ffffff',
  },
  dark: {
    land: '#34373c',
    wood: '#39413a',
    ice: '#565c65',
    water: '#242a32',
    building: '#42464d',
    minor: '#464a50',
    road: '#5f594a',
    motorway: '#7d6547',
    rail: '#55585e',
    region: '#6a6676',
    border: '#9a92ab',
    sea: '#8fb2cb',
    name: '#e3e4e8',
    country: '#c9c1dc',
    edge: '#26282c',
  },
} satisfies Record<Theme, Record<string, string>>

/** A name that is missing in a language is written in Latin letters if it can be, or else as it is there. */
const nameIn = (language: LanguageId): ExpressionSpecification => [
  'coalesce',
  ['get', `name:${language}`],
  ['get', 'name:latin'],
  ['get', 'name'],
]

const growing = (...stops: (number | ExpressionSpecification)[]) => ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification
const classIn = (...names: string[]): ExpressionSpecification => ['in', ['get', 'class'], ['literal', names]]
const onLand: ExpressionSpecification = ['!=', ['get', 'maritime'], 1]
const settled: ExpressionSpecification = ['!=', ['get', 'disputed'], 1]

/** Monaco must not be written as large as France. */
const bySize = (large: number, small: number): ExpressionSpecification => [
  'case',
  ['>=', ['get', 'rank'], 3],
  small,
  large,
]

/** Every layer of this ground, the lowest first. */
export function namedGroundLayers(theme: Theme, language: LanguageId): LayerSpecification[] {
  const colors = COLORS[theme]

  const fill = (id: string, source: string, color: string, filter: FilterSpecification | null, minzoom = 0) =>
    ({
      id: `${NAMED_GROUND}-${id}`,
      type: 'fill',
      source: NAMED_GROUND,
      'source-layer': source,
      minzoom,
      ...(filter && { filter }),
      paint: { 'fill-color': color },
    }) satisfies LayerSpecification

  const line = (
    id: string,
    source: string,
    color: string,
    width: ExpressionSpecification,
    filter: FilterSpecification,
    minzoom = 0,
    dashes?: number[],
  ) =>
    ({
      id: `${NAMED_GROUND}-${id}`,
      type: 'line',
      source: NAMED_GROUND,
      'source-layer': source,
      minzoom,
      filter,
      layout: { 'line-join': 'round' },
      paint: { 'line-color': color, 'line-width': width, ...(dashes && { 'line-dasharray': dashes }) },
    }) satisfies LayerSpecification

  const names = (
    id: string,
    source: string,
    color: string,
    size: ExpressionSpecification,
    { filter, font = 'Regular', along = false, ...zooms }: {
      filter?: FilterSpecification
      font?: 'Regular' | 'Bold' | 'Italic'
      along?: boolean
      minzoom?: number
      maxzoom?: number
    },
  ) =>
    ({
      id: `${NAMED_GROUND}-${id}`,
      type: 'symbol',
      source: NAMED_GROUND,
      'source-layer': source,
      ...zooms,
      ...(filter && { filter }),
      layout: {
        'text-field': nameIn(language),
        'text-font': [`Noto Sans ${font}`],
        'text-size': size,
        'text-max-width': 8,
        // The most important ones are placed first, and keep their room.
        ...(source === 'place' && { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] as ExpressionSpecification }),
        ...(along && { 'symbol-placement': 'line' as const }),
      },
      paint: { 'text-color': color, 'text-halo-color': colors.edge, 'text-halo-width': 1.4 },
    }) satisfies LayerSpecification

  return [
    { id: `${NAMED_GROUND}-land`, type: 'background', paint: { 'background-color': colors.land } },
    fill('wood', 'landcover', colors.wood, classIn('wood')),
    fill('ice', 'landcover', colors.ice, classIn('ice')),
    fill('water', 'water', colors.water, ['!=', ['get', 'brunnel'], 'tunnel']),
    line('river', 'waterway', colors.water, growing(6, 0.6, 10, 1.4, 14, 4), classIn('river', 'canal'), 6),
    fill('building', 'building', colors.building, null, 13),
    line('rail', 'transportation', colors.rail, growing(9, 0.5, 14, 1.4), classIn('rail'), 9),
    line('minor', 'transportation', colors.minor, growing(11, 0.5, 14, 2.6), classIn('minor', 'service'), 11),
    line('middle', 'transportation', colors.road, growing(8, 0.5, 14, 3.4), classIn('secondary', 'tertiary'), 8),
    line('main', 'transportation', colors.road, growing(5, 0.5, 9, 1.6, 14, 4.5), classIn('primary', 'trunk'), 5),
    line('motorway', 'transportation', colors.motorway, growing(4, 0.5, 9, 2, 14, 5.5), classIn('motorway'), 4),
    line('region', 'boundary', colors.region, growing(4, 0.5, 10, 1.2), ['all', ['==', ['get', 'admin_level'], 4], onLand], 4, [3, 2]),
    line('disputed', 'boundary', colors.border, growing(2, 0.7, 10, 2), ['all', onLand, ['!', settled]], 0, [2, 2]),
    line('border', 'boundary', colors.border, growing(2, 0.7, 10, 2), ['all', ['==', ['get', 'admin_level'], 2], onLand, settled]),
    names('street', 'transportation_name', colors.name, growing(13, 10, 14, 12), { along: true, minzoom: 13 }),
    names('river-name', 'waterway', colors.sea, growing(10, 10, 14, 12), { font: 'Italic', along: true, minzoom: 10 }),
    names('lake', 'water_name', colors.sea, growing(6, 10, 12, 13), {
      filter: ['==', ['geometry-type'], 'LineString'],
      font: 'Italic',
      along: true,
    }),
    names('sea', 'water_name', colors.sea, growing(1, 10, 6, 15), { filter: ['==', ['geometry-type'], 'Point'], font: 'Italic' }),
    names('village', 'place', colors.name, growing(9, 10, 14, 14), { filter: classIn('village'), minzoom: 9 }),
    names('town', 'place', colors.name, growing(7, 10, 14, 17), { filter: classIn('town'), minzoom: 7 }),
    names('region-name', 'place', colors.country, growing(5, 10, 8, 13), {
      filter: classIn('state'),
      font: 'Italic',
      minzoom: 5,
      maxzoom: 8,
    }),
    names('city', 'place', colors.name, growing(4, 10.5, 8, 15, 14, 20), { filter: classIn('city'), minzoom: 3 }),
    names('country', 'place', colors.country, growing(1, bySize(10, 8), 6, bySize(16, 12)), { filter: classIn('country'), font: 'Bold', maxzoom: 8 }),
  ]
}
