'use client'

import { useLocality, useSeaForecast } from '@/frontend/api/hooks'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import { useLanguage } from '@/frontend/language/language-context'

/** What to call a selected point. Far from the coast, no service has a name for it. */
export function usePlaceName(point: SelectedPoint): string {
  const { text } = useLanguage()
  const locality = useLocality(point)
  const sea = useSeaForecast(point)
  const words = text.analysis
  const name = point.name ?? locality.data?.name
  if (name) return name
  if (locality.isLoading) return words.searchingPlace
  return sea.data && !locality.error ? words.atSea : words.unnamed
}
