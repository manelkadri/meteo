'use client'

import { niceScale } from '@/frontend/domain/chart'
import { CHART_COLORS } from '@/frontend/domain/chart-colors'
import { seaLevel } from '@/frontend/domain/environment'
import { useLanguage } from '@/frontend/language/language-context'
import { TimeChart } from '@/frontend/ui/time-chart'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import type { SeaForecast, SeaVariable } from '@/shared/forecast'
import { Figure, Section } from './section'

/** The sea at the selected hour, and its waves over the week. */
export function SeaTab({ forecast }: { forecast: SeaForecast }) {
  const { times, hourly, timeZone } = forecast
  const { text, cardinal, formatQuantity } = useLanguage()
  const words = text.sea
  const hours = usePlaceHours(times, timeZone)
  const seriesOf = (variable: SeaVariable) => hourly[variable] ?? times.map(() => null)
  const at = (variable: SeaVariable, hour = hours.index) => hourly[variable]?.[hour]

  const waves = (kind: 'wave' | 'swell_wave') => (
    <dl className="grid grid-cols-3 gap-3">
      <Figure label={words.height} value={formatQuantity(at(`${kind}_height`), 'm', 1)} />
      <Figure label={words.period} value={formatQuantity(at(`${kind}_period`), 's')} />
      <Figure label={words.from} value={cardinal(at(`${kind}_direction`))} />
    </dl>
  )

  const level = at('sea_level_height_msl')
  const next = at('sea_level_height_msl', hours.index + 1)
  const heights = [...seriesOf('wave_height'), ...seriesOf('swell_wave_height')]

  return (
    <div className="space-y-5">
      <Section
        title={words.waves}
        info={words.wavesInfo}
        scale={{ level: seaLevel(at('wave_height')), labels: words.states }}
      >
        {waves('wave')}
      </Section>

      <TimeChart
        title={words.chart}
        unit="m"
        digits={1}
        times={times}
        selectedIndex={hours.index}
        onSelect={hours.select}
        height={150}
        scale={niceScale(heights, { min: 0, minMax: 1, count: 4 })}
        series={[
          { label: words.waves, color: CHART_COLORS.blue, values: seriesOf('wave_height'), kind: 'area' },
          { label: words.swell, color: CHART_COLORS.aqua, values: seriesOf('swell_wave_height') },
        ]}
      />

      <Section title={words.swell} info={words.swellInfo}>
        {waves('swell_wave')}
      </Section>

      <Section title={words.water} info={words.levelInfo}>
        <dl className="grid grid-cols-3 gap-3">
          <Figure label={words.temperature} value={formatQuantity(at('sea_surface_temperature'), '°C', 1)} />
          <Figure
            label={words.current(cardinal(at('ocean_current_direction')))}
            value={formatQuantity(at('ocean_current_velocity'), 'km/h', 1)}
          />
          <Figure label={words.level} value={formatQuantity(level, 'm', 1)} />
        </dl>
        {level != null && next != null && level !== next && (
          <p className="mt-1.5 text-xs text-ink-2">{words.tide[next > level ? 'up' : 'down']}</p>
        )}
      </Section>

      <p className="text-2xs text-ink-3">{words.note}</p>
    </div>
  )
}
