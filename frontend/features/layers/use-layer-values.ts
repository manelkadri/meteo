'use client'

import { useAirForecast, useLocality, useSeaForecast } from '@/frontend/api/hooks'
import { fieldAt, meanOverGrid } from '@/frontend/domain/grid'
import { variableOf, type LayerId } from '@/frontend/domain/layers'
import { useLanguage } from '@/frontend/language/language-context'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { pollenLevel } from '@/shared/pollen'

const NO_HOURS: string[] = []

/**
 * Values beside the layers: those of the selected place, the same as in its analysis, or the mean of the zone
 * without a place. `source` says which.
 */
export function useLayerValues() {
  const { point, pointForecast, forecast, timeline, layers, warnings } = useWorkspace()
  const { text, formatLayerValue } = useLanguage()
  const locality = useLocality(point)
  const air = useAirForecast(point).data
  const sea = useSeaForecast(point).data
  const place = point && pointForecast.data
  const { index } = usePlaceHours(place?.times ?? NO_HOURS, place?.timeZone ?? timeline.timeZone)
  const { index: airIndex } = usePlaceHours(air?.times ?? NO_HOURS, air?.timeZone ?? timeline.timeZone)
  const { index: seaIndex } = usePlaceHours(sea?.times ?? NO_HOURS, sea?.timeZone ?? timeline.timeZone)

  function valueOf(id: LayerId): number | null | undefined {
    const variable = variableOf(id, layers.windHeight)
    if (!variable) return null
    if (place) {
      if (variable === 'pollen_level') return air && pollenLevel(air.hourly, airIndex)
      if (variable === 'european_aqi' || variable === 'uv_index') return air?.hourly[variable]?.[airIndex]
      if (variable === 'wave_height' || variable === 'wave_direction') return sea?.hourly[variable]?.[seaIndex]
      return place.hourly[variable]?.[index]
    }
    const field = fieldAt(forecast.grids, variable, timeline.time)
    return field && meanOverGrid(field)
  }

  return {
    source: place ? (point.name ?? locality.data?.name ?? text.panel.chosenPlace) : text.panel.zoneMean,
    writtenOf(id: LayerId): string | null {
      if (id === 'vigilance') {
        if (!place || !warnings.place) return null
        const { current, knowledge } = warnings.place
        if (current.length > 0) return text.alerts.levels[current[0].level]
        return knowledge === 'known' ? text.alerts.noneShort : null
      }
      const value = valueOf(id)
      return value == null ? null : formatLayerValue(id, value)
    },
  }
}
