'use client'

import { useMemo, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Clock, Moon, Pause, Play, Sun, Sunrise, Sunset } from 'lucide-react'
import { clockLabel, dayShortLabel, parseLocalIso, relativeDayLabel, timeZoneOffsetLabel } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

interface TimeBarProps {
  times: string[] | null
  timeIndex: number
  nowIndex: number | null
  isPlaying: boolean
  timeZone: string
  sun: { sunrise: string; sunset: string; isNight: boolean } | null
  onPlayToggle: () => void
  onStep: (direction: -1 | 1) => void
  onSelect: (index: number) => void
  onNow: () => void
}

interface Tick {
  index: number
  label: string
  kind: 'day' | 'hour'
}

export function TimeBar({
  times,
  timeIndex,
  nowIndex,
  isPlaying,
  timeZone,
  sun,
  onPlayToggle,
  onStep,
  onSelect,
  onNow,
}: TimeBarProps) {
  const count = times?.length ?? 0
  const selected = times ? times[Math.max(0, Math.min(count - 1, timeIndex))] : null

  const ticks = useMemo<Tick[]>(() => {
    if (!times) return []
    const list: Tick[] = []
    times.forEach((iso, index) => {
      const { hour } = parseLocalIso(iso)
      if (index === 0 || hour === 0) {
        list.push({ index, label: dayShortLabel(iso), kind: 'day' })
      } else if (hour === 12) {
        list.push({ index, label: '12 h', kind: 'hour' })
      }
    })
    return list
  }, [times])

  const progress = count > 1 ? (timeIndex / (count - 1)) * 100 : 0
  const offset = nowIndex == null ? null : timeIndex - nowIndex
  const offsetLabel =
    offset == null ? null : offset === 0 ? 'maintenant' : offset > 0 ? `+${offset} h` : `−${Math.abs(offset)} h`
  const sliderStyle = { '--fill': `${progress}%` } as CSSProperties

  return (
    <section
      aria-label="Barre du temps"
      className="relative z-30 border-t border-hairline bg-chassis"
    >
      <div className="flex items-center gap-4 px-4 py-3">
        {/* Transport */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStep(-1)}
            disabled={!times}
            aria-label="Heure précédente"
            className="grid size-8 place-items-center rounded-md border border-hairline bg-panel text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onPlayToggle}
            disabled={!times}
            aria-label={isPlaying ? 'Mettre en pause la lecture' : 'Lire l’animation heure par heure'}
            className="grid size-10 place-items-center rounded-full bg-signal text-signal-ink shadow-[0_0_0_1px_rgba(242,169,59,0.35),0_6px_18px_-6px_rgba(242,169,59,0.6)] transition-transform hover:scale-[1.04] active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
          >
            {isPlaying ? (
              <Pause className="size-4" fill="currentColor" aria-hidden />
            ) : (
              <Play className="ml-0.5 size-4" fill="currentColor" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            disabled={!times}
            aria-label="Heure suivante"
            className="grid size-8 place-items-center rounded-md border border-hairline bg-panel text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        {/* Selected hour */}
        <div className="min-w-[176px] shrink-0">
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {selected ? `${relativeDayLabel(selected, timeZone)} · ${dayShortLabel(selected)}` : 'Chargement…'}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-[26px] font-medium leading-none tabular-nums text-foreground">
              {selected ? clockLabel(selected) : '--:--'}
            </span>
            <span className="text-[11px] text-muted-foreground" title={`Fuseau horaire : ${timeZone}`}>
              heure locale · {timeZoneOffsetLabel(timeZone)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            {isPlaying && (
              <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-signal">
                <span className="size-1.5 animate-pulse rounded-full bg-signal" aria-hidden />
                Lecture
              </span>
            )}
            {offsetLabel && (
              <span
                className={cn(
                  'font-mono text-[10px]',
                  offset === 0 ? 'text-signal' : 'text-muted-foreground',
                )}
              >
                {offsetLabel}
              </span>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={Math.max(0, count - 1)}
            step={1}
            value={timeIndex}
            disabled={!times}
            onChange={(event) => onSelect(Number(event.target.value))}
            aria-label="Heure de la prévision"
            aria-valuetext={selected ? `${relativeDayLabel(selected, timeZone)} ${clockLabel(selected)}` : undefined}
            className="mc-range mc-range--time block w-full"
            style={sliderStyle}
          />
          <div className="relative mt-0.5 h-4" aria-hidden>
            {ticks.map((tick) => {
              const left = count > 1 ? (tick.index / (count - 1)) * 100 : 0
              const translate = tick.index === 0 ? '0%' : tick.index >= count - 1 ? '-100%' : '-50%'
              return (
                <span
                  key={`${tick.kind}-${tick.index}`}
                  className={cn(
                    'absolute top-0 whitespace-nowrap font-mono',
                    tick.kind === 'day'
                      ? 'text-[9.5px] font-medium uppercase tracking-[0.12em] text-foreground/70'
                      : 'text-[9px] tabular-nums text-muted-foreground/75',
                  )}
                  style={{ left: `${left}%`, transform: `translateX(${translate})` }}
                >
                  {tick.label}
                </span>
              )
            })}
          </div>
        </div>

        {/* Sun & day/night + "now" */}
        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          {sun && (
            <div className="flex flex-col gap-0.5 border-l border-hairline pl-3 font-mono text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Sunrise className="size-3 text-signal/80" aria-hidden />
                Lever {sun.sunrise}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sunset className="size-3 text-signal/80" aria-hidden />
                Coucher {sun.sunset}
              </span>
            </div>
          )}
          {sun && (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em]',
                sun.isNight
                  ? 'border-chart-3/35 bg-chart-3/10 text-chart-3'
                  : 'border-signal/35 bg-signal/10 text-signal',
              )}
            >
              {sun.isNight ? <Moon className="size-3" aria-hidden /> : <Sun className="size-3" aria-hidden />}
              {sun.isNight ? 'Nuit' : 'Jour'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onNow}
          disabled={!times || nowIndex == null || timeIndex === nowIndex}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-hairline bg-panel px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-default disabled:border-hairline/60 disabled:bg-transparent disabled:text-muted-foreground"
        >
          <Clock className="size-3.5" aria-hidden />
          Maintenant
        </button>
      </div>
    </section>
  )
}
