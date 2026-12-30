'use client'

import { useMemo, type ReactNode } from 'react'
import clsx from 'clsx'
import { Droplets, MoonStar } from 'lucide-react'
import { comfortOf, dewLikelihood, listNights, type Comfort, type Night } from '@/frontend/domain/night'
import { clockLabel, hourOf } from '@/frontend/domain/time'
import { useLanguage } from '@/frontend/language/language-context'
import { InfoTip } from '@/frontend/ui/info-tip'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import type { PointForecast } from '@/shared/forecast'

const COLORS: Record<Comfort, { text: string; bar: string }> = {
  good: { text: 'text-success', bar: 'bg-success' },
  fair: { text: 'text-ink', bar: 'bg-ink-2' },
  hard: { text: 'text-warning', bar: 'bg-warning' },
  avoid: { text: 'text-danger', bar: 'bg-danger' },
}

const DAY_MS = 86_400_000

/** Day of the evening, even when the forecast only begins after midnight. */
function eveningOf(times: string[], { from, to }: Night): string {
  if (hourOf(times[from]) >= 12) return times[from]
  return new Date(Date.parse(`${times[to].slice(0, 10)}T00:00:00Z`) - DAY_MS).toISOString()
}

/**
 * Nights to come, with a mark for sleeping outside, the dew and the clear sky. The map shows the chosen night until the
 * tab is left: the other tabs then find their hour again.
 */
export function NightTab({ forecast }: { forecast: PointForecast }) {
  const { times, timeZone } = forecast
  const { text, dayInSentence, dayTinyLabel } = useLanguage()
  const hours = usePlaceHours(times, timeZone)
  const all = useMemo(() => listNights(forecast), [forecast])
  const nights = all.filter(({ to }) => to >= hours.nowIndex)
  // The night of the selected hour, or the one that follows it.
  const selected = nights.find(({ to }) => to >= hours.index) ?? nights.at(-1)
  if (!selected) return <p className="text-ink-2">{text.night.none}</p>

  return (
    <div>
      <h3 className="mb-1.5 flex items-center gap-1 font-medium">
        {text.night.title}
        <InfoTip title={text.night.title}>{text.night.info}</InfoTip>
      </h3>
      <ul className="-mx-1.5">
        {nights.map((night) => (
          <li key={night.from}>
            <NightRow
              label={text.night.range(dayTinyLabel(eveningOf(times, night)), dayInSentence(times[night.to]))}
              night={night}
              selected={night === selected}
              onSelect={() => hours.peek(night.coldest)}
            />
          </li>
        ))}
      </ul>
      <NightDetail night={selected} coldestHour={clockLabel(times[selected.coldest])} />
    </div>
  )
}

interface NightRowProps {
  label: string
  night: Night
  selected: boolean
  onSelect: () => void
}

function NightRow({ label, night, selected, onSelect }: NightRowProps) {
  const { text, formatNumber } = useLanguage()
  const comfort = comfortOf(night.score)
  return (
    <button
      type="button"
      aria-pressed={selected}
      title={text.night.show}
      onClick={onSelect}
      className={clsx(
        'flex h-7 w-full items-center gap-2.5 rounded-md px-1.5 text-left',
        selected ? 'bg-black/[0.07]' : 'hover:bg-black/[0.03]',
      )}
    >
      <span className="w-32 whitespace-nowrap">{label}</span>
      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <span className={clsx('block h-full rounded-full', COLORS[comfort].bar)} style={{ width: `${night.score * 10}%` }} />
      </span>
      <span className={clsx('w-24 text-right text-xs', COLORS[comfort].text)}>{text.night.comfort[comfort]}</span>
      <span className="w-7 text-right font-medium tabular-nums">{formatNumber(night.score, 1)}</span>
    </button>
  )
}

function NightDetail({ night, coldestHour }: { night: Night; coldestHour: string }) {
  const { text, formatNumber, formatQuantity } = useLanguage()
  const words = text.night
  const explained = { dewGap: words.dewGapInfo, storms: words.stormsInfo }
  return (
    <>
      <table className="mt-4 w-full text-xs tabular-nums">
        <thead className="text-ink-2">
          <tr className="[&>th]:pb-1 [&>th]:font-medium">
            <th className="text-left">{words.period}</th>
            <th className="text-right">{words.forecast}</th>
            <th className="text-right">{words.points}</th>
          </tr>
        </thead>
        <tbody>
          {night.criteria.map(({ id, value, unit, digits, penalty }) => (
            <tr key={id} className="border-t border-line-soft [&>td]:py-1 [&>td]:text-right">
              <th scope="row" className="text-left font-normal">
                <span className="flex items-center gap-0.5">
                  {words.criteria[id]}
                  {(id === 'dewGap' || id === 'storms') && <InfoTip title={words.criteria[id]}>{explained[id]}</InfoTip>}
                </span>
              </th>
              <td>{formatQuantity(value, unit, digits)}</td>
              <td className="w-16">{penalty ? `−${formatNumber(penalty, 1)}` : formatNumber(penalty)}</td>
            </tr>
          ))}
          <tr className="border-t border-line font-medium [&>td]:py-1 [&>td]:text-right">
            <th scope="row" className="text-left font-medium">
              {words.score}
            </th>
            <td />
            <td>{formatNumber(night.score, 1)} / 10</td>
          </tr>
        </tbody>
      </table>

      <ul className="mt-3 space-y-2 text-xs text-ink-2">
        <Remark icon={<Droplets />}>{words.dew[dewLikelihood(night)](night.lowest <= 0)}</Remark>
        <Remark icon={<MoonStar />}>
          {words.sky(night.clearAndCalm, formatQuantity(night.meanClouds, '%'), formatQuantity(night.meanWind, 'km/h'))}{' '}
          {words.lowest(formatQuantity(night.lowest, '°C', 1), coldestHour)}
        </Remark>
      </ul>
      <p className="mt-3 text-2xs text-ink-3">{words.disclaimer}</p>
    </>
  )
}

function Remark({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-2 [&_svg]:mt-px [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-3">
      {icon}
      <span>{children}</span>
    </li>
  )
}
