'use client'

import { useMemo, type CSSProperties } from 'react'
import clsx from 'clsx'
import { Pause, Play, Sunrise, Sunset } from 'lucide-react'
import { daylightPeriods } from '@/frontend/domain/astronomy'
import { clockLabel, dayOf, hourOf, timeZoneOffsetLabel } from '@/frontend/domain/time'
import { useLanguage } from '@/frontend/language/language-context'
import { Button, IconButton } from '@/frontend/ui/button'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

export function TimeBar() {
  const { timeline, astronomy, forecast } = useWorkspace()
  const { text, formatClock, relativeDayLabel, timeZonePlace } = useLanguage()
  const words = text.timeline
  const { ready, time, timeZone, playing, index, nowIndex, now } = timeline
  const offset = index - nowIndex

  return (
    <section
      aria-label={words.bar}
      className="flex shrink-0 items-center gap-4 border-t border-line bg-window px-3 py-2 max-sm:flex-wrap max-sm:gap-y-2"
    >
      <IconButton
        label={playing ? words.stop : words.play}
        icon={playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        onClick={timeline.togglePlay}
        disabled={!ready}
        className="!size-9 rounded-full !text-ink [&_svg]:!size-5"
      />

      <div className="w-32 shrink-0 max-sm:flex-1">
        <p className="flex items-baseline gap-1.5">
          <span className="text-xl font-semibold tabular-nums">{time ? clockLabel(time) : '--:--'}</span>
          <span className="text-xs tabular-nums text-ink-3">
            {offset !== 0 && `${offset > 0 ? '+' : '−'}${Math.abs(offset)} h`}
          </span>
        </p>
        <p className="truncate text-xs text-ink-2" title={words.timeZone(timeZonePlace(timeZone))}>
          {time ? relativeDayLabel(time, timeZone, new Date(now)) : forecast.error ? words.noForecast : words.loading}
          {time && timeZone !== 'Europe/Paris' && `, ${timeZonePlace(timeZone)}`}
        </p>
      </div>

      <Track />

      <div className="hidden w-[4.5rem] shrink-0 text-xs tabular-nums text-ink-2 lg:block" title={timeZoneOffsetLabel(timeZone, new Date(timeline.instant))}>
        <p className="flex items-center gap-1.5">
          <Sunrise className="size-3.5 text-ink-3" aria-label={words.sunrise} />
          {formatClock(astronomy?.sun.sunrise, timeZone)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5">
          <Sunset className="size-3.5 text-ink-3" aria-label={words.sunset} />
          {formatClock(astronomy?.sun.sunset, timeZone)}
        </p>
      </div>

      <Button onClick={timeline.followNow} disabled={!ready || offset === 0}>
        {words.now}
      </Button>
    </section>
  )
}

/** Forecast period: days, daylight, current hour, and the native slider on top. */
function Track() {
  const { timeline, astronomyPlace } = useWorkspace()
  const { text, dayShortLabel, dayTinyLabel } = useLanguage()
  const { times, instants, timeZone, index, now, time, ready } = timeline
  const { lat, lng } = astronomyPlace
  const daylight = useMemo(() => daylightPeriods(times, lat, lng, timeZone), [times, lat, lng, timeZone])

  const start = instants[0] ?? 0
  const end = instants.at(-1) ?? 1
  const place = (instant: number) => Math.max(0, Math.min(100, ((instant - start) / (end - start)) * 100))
  const days = times.flatMap((iso, i) => (i === 0 || dayOf(iso) !== dayOf(times[i - 1]) ? [{ iso, at: instants[i] }] : []))

  return (
    <div className="@container relative min-w-0 flex-1 max-sm:order-last max-sm:basis-full">
      {/* The knob is 16 px wide: everything else is laid out on the path of its centre. */}
      <div className="absolute inset-x-2 inset-y-0" aria-hidden>
        {days.map(({ iso, at }, i) => (
          <div key={iso} className="absolute inset-y-0" style={{ left: `${place(at)}%` }}>
            {i > 0 && <span className="absolute inset-y-0 border-l border-line" />}
            <span className="absolute left-0 top-0 whitespace-nowrap pl-1.5 text-2xs font-medium text-ink-2">
              <span className="@max-[600px]:hidden">{dayShortLabel(iso)}</span>
              <span className="@min-[600px]:hidden">{dayTinyLabel(iso)}</span>
            </span>
          </div>
        ))}
        <div className="absolute inset-x-0 top-[21px] h-1.5 overflow-hidden rounded-full bg-[#aeb6c8] dark:bg-[#5b6273]">
          {daylight.map(([rise, set]) => (
            <span
              key={rise}
              className="absolute inset-y-0 bg-[#f7d774] dark:bg-[#cba84c]"
              style={{ left: `${place(rise)}%`, width: `${place(set) - place(rise)}%` }}
            />
          ))}
        </div>
        {ready && (
          <span
            className="absolute top-[17px] h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-danger"
            style={{ left: `${place(now)}%` }}
          />
        )}
        {times.map((iso, i) => {
          const hour = hourOf(iso)
          return hour % 6 === 0 && hour !== 0 ? (
            <span
              key={iso}
              className={clsx(
                'absolute top-[31px] -translate-x-1/2 whitespace-nowrap text-2xs tabular-nums text-ink-3',
                hour !== 12 && '@max-[960px]:hidden',
              )}
              style={{ left: `${place(instants[i])}%` }}
            >
              {text.values.hour(hour)}
            </span>
          ) : null
        })}
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(1, times.length - 1)}
        value={index}
        disabled={!ready}
        onChange={(event) => timeline.select(Number(event.target.value))}
        aria-label={text.timeline.hour}
        aria-valuetext={time ? `${dayShortLabel(time)} ${clockLabel(time)}` : undefined}
        className="slider slider-bare relative mb-[14px] mt-[15px] block w-full"
        style={{ '--fill': '0%' } as CSSProperties}
      />
    </div>
  )
}
