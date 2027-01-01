'use client'

import { useMemo } from 'react'
import { useCountries, useDepartments, useLocality, useVigilance, useWorldWarnings } from '@/frontend/api/hooks'
import { FRANCE, countryNear, type Country } from '@/frontend/domain/countries'
import { contains, isInBox } from '@/frontend/domain/geometry'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import {
  alertZones,
  concernedBy,
  departmentAt,
  frenchWarnings,
  mapWarnings,
  warningsAhead,
  warningsAt,
  worldWarnings,
  worstOfEach,
  type Department,
} from '@/frontend/domain/vigilance'

const NO_DEPARTMENTS: Department[] = []
const NO_COUNTRIES: Country[] = []

/**
 * What is known of the warnings of a country. "unshared": its service does not take part in the worldwide exchange.
 * "overseas": the French bulletin is for the mainland. Only "known" allows to say that there is no warning.
 */
export type Knowledge = 'known' | 'loading' | 'failed' | 'unshared' | 'overseas' | 'sea'

interface Moment {
  instant: number
  now: number
  timeZone: string
}

/** Official warnings of the whole world: Météo-France for mainland France, the other weather services elsewhere. */
export function useWarnings({ instant, now, timeZone }: Moment, center: { lng: number; lat: number }, point: SelectedPoint | null) {
  const vigilance = useVigilance()
  const outlines = useDepartments()
  const world = useWorldWarnings('alerts')
  // The yellow ones are not drawn: they only serve the analysis of a place.
  const yellow = useWorldWarnings(point ? 'yellow' : null)
  const countries = useCountries().data ?? NO_COUNTRIES
  const locality = useLocality(point)
  const departments = outlines.data ?? NO_DEPARTMENTS

  const french = useMemo(
    () => (vigilance.data && departments.length > 0 ? frenchWarnings(vigilance.data, departments) : null),
    [vigilance.data, departments],
  )
  const abroad = useMemo(() => (world.data ? worldWarnings(world.data) : null), [world.data])
  const abroadYellow = useMemo(() => (yellow.data ? worldWarnings(yellow.data) : null), [yellow.data])
  const all = useMemo(
    () => [...(french ?? []), ...(abroad ?? []), ...(abroadYellow ?? [])],
    [french, abroad, abroadYellow],
  )
  const map = useMemo(() => mapWarnings(all), [all])
  const concerns = useMemo(() => concernedBy(instant, timeZone), [instant, timeZone])

  /** `everyLevel` when the yellow ones matter too. */
  function knowledgeOf(country: string, everyLevel: boolean): Knowledge {
    if (country === FRANCE) {
      if (french) return 'known'
      return vigilance.error || outlines.error ? 'failed' : 'loading'
    }
    if (!world.data) return world.error ? 'failed' : 'loading'
    if (!world.data.services[country]) return 'unshared'
    if (!everyLevel || yellow.data) return 'known'
    return yellow.error ? 'failed' : 'loading'
  }

  function readPlace({ lng, lat }: SelectedPoint) {
    const department = departmentAt(departments, lng, lat)
    // The name of a place comes with its country. Where nothing has a name, the outlines are enough.
    const named = department ? FRANCE : locality.data?.country
    const country =
      named ??
      countries.find(({ box, polygons }) => isInBox(box, lng, lat) && contains(polygons, lng, lat))?.code ??
      null
    const found = warningsAt(map, lng, lat)
    let knowledge: Knowledge
    if (country === null) knowledge = locality.isLoading || countries.length === 0 ? 'loading' : 'sea'
    else if (country === FRANCE && french && !department) knowledge = 'overseas'
    else knowledge = knowledgeOf(country, true)
    return {
      country,
      department: department?.name ?? null,
      knowledge,
      /** For the selected hour, one for each hazard, the worst first. */
      current: worstOfEach(found.filter(concerns)),
      /** Everything that is not over. */
      ahead: warningsAhead(found, now),
      /** Some alerts of the country have no outline: they could be for this place. */
      vague: all.some((warning) => warning.country === country && warning.zones.length === 0 && warning.to > now),
    }
  }

  const country = useMemo(() => countryNear(countries, center.lng, center.lat), [countries, center.lng, center.lat])

  return {
    /** Bulletin of Météo-France: its summary, its time and its period. */
    vigilance: vigilance.data ?? null,
    services: world.data?.services ?? {},
    /** When the server read the warnings of the other countries. */
    readAt: world.data?.readAt ?? null,
    all,
    countries,
    /** Country on the map: the one of the bell. */
    country,
    knowledge: country ? knowledgeOf(country.code, false) : countries.length > 0 ? ('sea' as const) : ('loading' as const),
    place: point && readPlace(point),
    /** Warnings of any place for the selected hour. */
    warningsAt: (lng: number, lat: number) => worstOfEach(warningsAt(map, lng, lat).filter(concerns)),
    /** Zones in orange and in red for the selected hour. */
    zones: useMemo(() => alertZones(map, concerns), [map, concerns]),
  }
}

export type Warnings = ReturnType<typeof useWarnings>
