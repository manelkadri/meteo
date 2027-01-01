'use client'

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import clsx from 'clsx'
import { useLocality, useRetryFailed } from '@/frontend/api/hooks'
import { computeAstronomy } from '@/frontend/domain/astronomy'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import { fallingAt, skyState } from '@/frontend/domain/sky'
import { clockLabel, hourOf } from '@/frontend/domain/time'
import { isAlert } from '@/frontend/domain/vigilance'
import { useLanguage } from '@/frontend/language/language-context'
import { VigilanceLines } from '@/frontend/features/alerts/vigilance-lines'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { SkyIcon } from '@/frontend/ui/sky-icon'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import type { PointForecast } from '@/shared/forecast'

const NEXT_HOURS = 5
/** Pixels between the centre of the pin and the card: half of the pin, then the tail. */
const GAP = 18
/** Pixels kept between the card and the edges of the map. */
const MARGIN = 8

/** Degrees felt from which it is no longer cold, then from which it is hot. */
const MILD = 10
const HOT = 25

function feltColor(felt: number | null | undefined): string {
  if (felt == null) return 'bg-sunken'
  if (felt < MILD) return 'bg-accent text-white'
  return felt < HOT ? 'bg-[#1f7a35] text-white' : 'bg-[#ffcc33] text-[#1d1d1f]'
}

export interface Pixel {
  x: number
  y: number
}

/** Reports where the point is on screen each time the map is drawn, null when it is out of sight. Returns how to stop. */
export type Follow = (report: (pixel: Pixel | null) => void) => () => void

interface PointCardProps {
  ref: RefObject<HTMLDivElement | null>
  /** Given by the map engine. Null as long as there is nothing to follow. */
  follow: Follow | null
}

/** Weather of the selected point, on the map itself, for as long as the analysis is folded. */
export function PointCard({ ref, follow }: PointCardProps) {
  const { point, analysisOpen } = useWorkspace()
  if (!point || analysisOpen || !follow) return null
  return (
    <Bubble ref={ref} follow={follow}>
      <Summary point={point} />
    </Bubble>
  )
}

/** True when a click is on the card: it lets the gestures through, so that the map still moves under the fingers. */
export function isOnCard(card: HTMLElement | null, { x, y }: Pixel): boolean {
  const map = card?.parentElement
  if (!map || card.style.visibility === 'hidden') return false
  const { left, top } = map.getBoundingClientRect()
  const box = card.getBoundingClientRect()
  return x + left >= box.left && x + left <= box.right && y + top >= box.top && y + top <= box.bottom
}

/** Stays above the point, or under it when there is no room. Moved without React: the map is drawn at every frame. */
function Bubble({ ref, follow, children }: { ref: PointCardProps['ref']; follow: Follow; children: ReactNode }) {
  const tail = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const card = ref.current
    const map = card?.parentElement
    if (!card || !map || !tail.current) return
    const { style: tailStyle } = tail.current
    let pixel: Pixel | null = null

    function place() {
      if (!card || !map) return
      const { offsetWidth: width, offsetHeight: height } = card
      const { clientWidth, clientHeight } = map
      const seen = pixel !== null && pixel.x >= 0 && pixel.y >= 0 && pixel.x <= clientWidth && pixel.y <= clientHeight
      card.style.visibility = seen ? 'visible' : 'hidden'
      if (!pixel || !seen) return
      const left = Math.max(MARGIN, Math.min(clientWidth - width - MARGIN, pixel.x - width / 2))
      const above = pixel.y - GAP - height >= MARGIN || pixel.y > clientHeight / 2
      const top = above ? pixel.y - GAP - height : pixel.y + GAP
      card.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
      tailStyle.left = `${Math.max(14, Math.min(width - 14, pixel.x - left))}px`
      tailStyle.top = above ? '100%' : '0'
    }

    const stop = follow((next) => {
      pixel = next
      place()
    })
    const resizes = new ResizeObserver(place)
    resizes.observe(card)
    resizes.observe(map)
    return () => {
      stop()
      resizes.disconnect()
    }
  }, [ref, follow])

  return (
    <div ref={ref} className="pointer-events-none invisible absolute left-0 top-0 w-64">
      <div className="relative animate-appear rounded-xl bg-surface px-3 py-2.5 shadow-menu">
        <span ref={tail} className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-surface" />
        <div className="relative">{children}</div>
      </div>
    </div>
  )
}

function Summary({ point }: { point: SelectedPoint }) {
  const { pointForecast } = useWorkspace()
  const { text, describeError } = useLanguage()
  const retry = useRetryFailed()
  const { data: forecast, error } = pointForecast
  if (forecast) return <Weather point={point} forecast={forecast} />
  if (!error) return <Loading>{text.loading.place}</Loading>
  return (
    <div className="pointer-events-auto">
      <Failure title={text.failures.place} message={describeError(error)} onRetry={retry} />
    </div>
  )
}

function Weather({ point, forecast }: { point: SelectedPoint; forecast: PointForecast }) {
  const { times, hourly, timeZone } = forecast
  const { text, cardinal, dayTinyLabel, formatQuantity } = useLanguage()
  const { warnings } = useWorkspace()
  const locality = useLocality(point)
  const { index } = usePlaceHours(times, timeZone)
  const time = times[index]
  const name =
    point.name ??
    locality.data?.name ??
    (locality.isLoading ? text.analysis.searchingPlace : text.analysis.unnamed)
  const state = skyState(hourly, index)
  const { rain, snow } = fallingAt(hourly, index)
  const felt = hourly.apparent_temperature?.[index]
  const alerts = warnings.place?.current.filter(isAlert) ?? []
  const next = times.slice(index + 1, index + 1 + NEXT_HOURS)

  const isNight = (hour: string) => !computeAstronomy(hour, point.lat, point.lng, timeZone).sun.position.isAboveHorizon

  return (
    <section aria-label={text.card.label(name)} className="tabular-nums">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="truncate font-semibold">{name}</h2>
        <p className="shrink-0 text-xs text-ink-2">
          {dayTinyLabel(time)}, {clockLabel(time)}
        </p>
      </div>

      <VigilanceLines warnings={alerts} className="mt-1" />

      <div className="mt-1.5 flex items-center gap-2">
        {state && <SkyIcon state={state} night={isNight(time)} className="size-9 shrink-0" />}
        <div className="min-w-0">
          <p className="text-xl font-semibold tracking-tight">{formatQuantity(hourly.temperature_2m?.[index], '°C', 1)}</p>
          {state && <p className="truncate text-xs text-ink-2">{text.sky[state]}</p>}
        </div>
        <p className={clsx('ml-auto shrink-0 rounded-lg px-2.5 py-1 text-center text-2xs', feltColor(felt))}>
          {text.conditions.felt}
          <span className="block text-lg font-semibold">{formatQuantity(felt, '°C')}</span>
        </p>
      </div>

      <dl className="mt-2 flex justify-between gap-2 text-xs">
        <Detail label={text.conditions.wind}>
          {formatQuantity(hourly.wind_speed_10m?.[index], 'km/h')} {cardinal(hourly.wind_direction_10m?.[index])}
        </Detail>
        {/* What falls, or else the chance that something does. */}
        {snow ? (
          <Detail label={text.conditions.snow}>{formatQuantity(snow, 'cm', 1)}</Detail>
        ) : (
          <Detail label={text.conditions.rain}>
            {rain ? formatQuantity(rain, 'mm', 1) : formatQuantity(hourly.precipitation_probability?.[index], '%')}
          </Detail>
        )}
        <Detail label={text.conditions.humidity}>{formatQuantity(hourly.relative_humidity_2m?.[index], '%')}</Detail>
      </dl>

      {next.length > 0 && (
        <ol aria-label={text.card.next} className="mt-2 flex justify-between border-t border-line-soft pt-1.5 text-xs">
          {next.map((hour, offset) => {
            const later = index + 1 + offset
            const sky = skyState(hourly, later)
            return (
              <li key={hour} className="flex flex-col items-center gap-0.5">
                <span className="text-ink-2">{text.values.hour(hourOf(hour))}</span>
                {sky && <SkyIcon state={sky} night={isNight(hour)} className="size-[18px]" />}
                <span className="font-medium">{formatQuantity(hourly.temperature_2m?.[later], '°')}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-ink-2">{label}</dt>
      <dd className="whitespace-nowrap font-medium">{children}</dd>
    </div>
  )
}
