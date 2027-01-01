'use client'

import { useMemo } from 'react'
import { useCountries, useDepartments } from '@/frontend/api/hooks'
import type { WeatherGrid } from '@/frontend/domain/grid'
import { landWithin } from '@/frontend/domain/land'

/** Where the waves must not be drawn: the values of the coast go a little inland. Null until the outlines are there. */
export function useLand(sea: WeatherGrid | null) {
  const { data: countries } = useCountries()
  const { data: departments } = useDepartments()
  return useMemo(
    () => (sea && countries ? landWithin(sea, countries, departments ?? []) : null),
    [sea, countries, departments],
  )
}
