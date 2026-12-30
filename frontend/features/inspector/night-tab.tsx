'use client'

import { useMemo, type ReactNode } from 'react'
import clsx from 'clsx'
import { Droplets, MoonStar } from 'lucide-react'
import { formatNumber, formatQuantity } from '@/frontend/domain/format'
import { COMFORT_NAMES, comfortOf, dewText, listNights, skyText, type Comfort, type Night } from '@/frontend/domain/night'
import { clockLabel, dayTinyLabel, hourOf } from '@/frontend/domain/time'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import type { PointForecast } from '@/shared/forecast'

const COLORS: Record<Comfort, { text: string; bar: string }> = {
  good: { text: 'text-success', bar: 'bg-success' },
  fair: { text: 'text-ink', bar: 'bg-ink-2' },
  hard: { text: 'text-warning', bar: 'bg-warning' },
  avoid: { text: 'text-danger', bar: 'bg-danger' },
}

const DAY_MS = 86_400_000

/** "Sam. 26 au dim. 27": the day of the evening, then the one of the morning. */
function nightLabel(times: string[], { from, to }: Night): string {
  const morning = times[to]
  const evening =
    hourOf(times[from]) >= 12 ? times[from] : new Date(Date.parse(`${morning.slice(0, 10)}T00:00:00Z`) - DAY_MS).toISOString()
  return `${dayTinyLabel(evening)} au ${dayTinyLabel(morning).toLowerCase()}`
}

/**
 * Nights to come, with a mark for sleeping outside, the dew and the clear sky. The map shows the chosen night until the
 * tab is left: the other tabs then find their hour again.
 */
export function NightTab({ forecast }: { forecast: PointForecast }) {
  const { times, timeZone } = forecast
  const hours = usePlaceHours(times, timeZone)
  const all = useMemo(() => listNights(forecast), [forecast])
  const nights = all.filter(({ to }) => to >= hours.nowIndex)
  // The night of the selected hour, or the one that follows it.
  const selected = nights.find(({ to }) => to >= hours.index) ?? nights.at(-1)
  if (!selected) return <p className="text-ink-2">La prévision de ce modèle ne couvre aucune nuit entière.</p>

  return (
    <div>
      <h3 className="mb-1.5 font-medium">Nuits à la belle étoile</h3>
      <ul className="-mx-1.5">
        {nights.map((night) => (
          <li key={night.from}>
            <NightRow
              label={nightLabel(times, night)}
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
  const comfort = comfortOf(night.score)
  return (
    <button
      type="button"
      aria-pressed={selected}
      title="Voir l’heure la plus froide de cette nuit"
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
      <span className={clsx('w-24 text-right text-xs', COLORS[comfort].text)}>{COMFORT_NAMES[comfort]}</span>
      <span className="w-7 text-right font-medium tabular-nums">{formatNumber(night.score, 1)}</span>
    </button>
  )
}

function NightDetail({ night, coldestHour }: { night: Night; coldestHour: string }) {
  return (
    <>
      <table className="mt-4 w-full text-xs tabular-nums">
        <thead className="text-ink-2">
          <tr className="[&>th]:pb-1 [&>th]:font-medium">
            <th className="text-left">De 20 h à 8 h</th>
            <th className="text-right">Prévu</th>
            <th className="text-right">Points</th>
          </tr>
        </thead>
        <tbody>
          {night.criteria.map(({ label, value, penalty }) => (
            <tr key={label} className="border-t border-line-soft [&>td]:py-1 [&>td]:text-right">
              <th scope="row" className="text-left font-normal">
                {label}
              </th>
              <td>{value}</td>
              <td className="w-16">{penalty ? `−${formatNumber(penalty, 1)}` : formatNumber(penalty)}</td>
            </tr>
          ))}
          <tr className="border-t border-line font-medium [&>td]:py-1 [&>td]:text-right">
            <th scope="row" className="text-left font-medium">
              Note de bivouac
            </th>
            <td />
            <td>{formatNumber(night.score, 1)} / 10</td>
          </tr>
        </tbody>
      </table>

      <ul className="mt-3 space-y-2 text-xs text-ink-2">
        <Remark icon={<Droplets />}>{dewText(night)}</Remark>
        <Remark icon={<MoonStar />}>
          {skyText(night)} Minimum {formatQuantity(night.lowest, '°C', 1)} vers {coldestHour}.
        </Remark>
      </ul>
      <p className="mt-3 text-2xs text-ink-3">
        Note indicative : 10 points, moins ceux que retirent la pluie, le vent, le froid, la rosée et l’orage. Elle ne connaît
        ni le terrain, ni votre matériel, ni les alertes officielles. Consultez la vigilance de Météo-France avant de partir.
      </p>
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
