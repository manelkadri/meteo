'use client'

import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { niceScale, type Scale } from '@/frontend/domain/chart'
import { AGGREGATE_COLOR } from '@/frontend/domain/chart-colors'
import {
  COMPARED_VARIABLES,
  MODEL_COLORS,
  agreementOf,
  rainAgreement,
  statsSeries,
  type ComparedVariable,
} from '@/frontend/domain/models'
import { useLanguage } from '@/frontend/language/language-context'
import { InfoTip } from '@/frontend/ui/info-tip'
import { Segmented } from '@/frontend/ui/segmented'
import { TimeChart } from '@/frontend/ui/time-chart'
import type { ModelForecast, ModelsForecast } from '@/shared/forecast'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'

function scaleFor({ id }: ComparedVariable, values: (number | null)[]): Scale {
  if (id === 'wind_direction_10m') return { min: 0, max: 360, ticks: [0, 90, 180, 270, 360] }
  if (id === 'cloud_cover') return { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }
  if (id === 'precipitation') return niceScale(values, { min: 0, minMax: 2 })
  if (id === 'wind_speed_10m') return niceScale(values, { min: 0 })
  return niceScale(values)
}

export function ModelsChart({ forecast }: { forecast: ModelsForecast }) {
  const { times, timeZone, models } = forecast
  const { text, cardinal, formatNumber, formatQuantity } = useLanguage()
  const words = text.comparison
  const [variableId, setVariableId] = useState(COMPARED_VARIABLES[0].id)
  const variable = COMPARED_VARIABLES.find((item) => item.id === variableId)!
  const hours = usePlaceHours(times, timeZone)
  const stats = useMemo(() => statsSeries(models, variableId, times.length), [models, variableId, times])
  const current = stats[hours.index]

  const compared = models.filter((model) => model.hourly[variableId]?.some((value) => value !== null))
  const series = compared.map((model) => ({
    label: text.models[model.id].name,
    color: MODEL_COLORS[model.id],
    values: model.hourly[variableId]!,
  }))
  const directions = variableId === 'wind_direction_10m'

  function format(value: number | null | undefined): string {
    const quantity = formatQuantity(value, variable.unit, variable.digits)
    return directions && value != null ? `${quantity} ${cardinal(value)}` : quantity
  }

  /** Where the model comes from, or why it says nothing. */
  function noteOf({ id, failure }: ModelForecast): string {
    if (!failure) return text.models[id].origin
    return failure === 'unavailable' ? words.notCovered : text.errors[failure]
  }

  return (
    <div className="space-y-3">
      <Segmented
        label={words.variable}
        segments={COMPARED_VARIABLES.map(({ id }) => ({ id, label: words.variables[id] }))}
        value={variableId}
        onChange={setVariableId}
        stretch
      />

      {series.length > 0 && (
        <TimeChart
          title={words.variables[variableId]}
          unit={variable.unit}
          digits={variable.digits}
          times={times}
          selectedIndex={hours.index}
          onSelect={hours.select}
          legend={false}
          scale={scaleFor(
            variable,
            series.flatMap((item) => item.values),
          )}
          band={directions ? undefined : { upper: stats.map((item) => item.max), lower: stats.map((item) => item.min) }}
          series={[
            ...series,
            { label: words.mean, color: AGGREGATE_COLOR, values: stats.map((item) => item.mean), strong: true },
          ]}
        />
      )}

      <ul>
        {models.map((model) => {
          const value = model.hourly[variableId]?.[hours.index]
          const usable = compared.includes(model)
          return (
            <li key={model.id} className="flex items-center gap-2 border-t border-line-soft py-1.5 first:border-0">
              <span
                aria-hidden
                className="h-0.5 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: usable ? MODEL_COLORS[model.id] : 'var(--color-line)' }}
              />
              <span className="min-w-0 flex-1">
                <span className={clsx('block', !usable && 'text-ink-2')}>{text.models[model.id].name}</span>
                <span className="block text-2xs text-ink-3">{noteOf(model)}</span>
              </span>
              <span className="tabular-nums">
                {usable ? format(value) : model.failure && model.failure !== 'unavailable' ? words.failed : words.absent}
              </span>
            </li>
          )
        })}
        <li className="flex items-center gap-2 border-t border-line py-1.5 font-medium">
          <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full bg-ink" />
          <span className="flex-1">{words.mean}</span>
          <span className="tabular-nums">{format(current?.mean)}</span>
        </li>
      </ul>

      {current && (
        <div className="rounded-lg bg-surface px-3 py-2.5 shadow-control">
          <p className="flex items-center gap-1 font-medium">
            {words.agreement[agreementOf(variable, current)]}
            {!directions && <InfoTip title={words.spreadTitle}>{words.info}</InfoTip>}
          </p>
          {!directions && current.spread !== null && (
            <p className="mt-0.5 text-xs tabular-nums text-ink-2">
              {words.spread(
                current.count,
                formatNumber(current.min, variable.digits),
                format(current.max),
                format(current.spread),
                formatNumber(current.deviation, variable.digits),
              )}
            </p>
          )}
          <RainAgreement models={models} index={hours.index} />
        </div>
      )}
    </div>
  )
}

function RainAgreement({ models, index }: { models: ModelForecast[]; index: number }) {
  const { text, formatQuantity } = useLanguage()
  const words = text.comparison
  const { count, wet, highest } = rainAgreement(models, index)
  let sentence = words.rainUnknown
  if (wet > 0) sentence = words.rain(wet, count, formatQuantity(highest, 'mm/h', 1))
  else if (count > 0) sentence = words.rainNone(count)
  return <p className="mt-1 text-xs text-ink-2">{sentence}</p>
}
