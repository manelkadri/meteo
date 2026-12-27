'use client'

import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { BodyPosition, SunInfo } from '@/frontend/domain/astronomy'
import { cardinal, formatCoordinates, formatNumber, formatQuantity, NO_VALUE } from '@/frontend/domain/format'
import { formatClock, timeZoneCity } from '@/frontend/domain/time'
import { IconButton } from '@/frontend/ui/button'
import { useMediaQuery } from '@/frontend/ui/use-media-query'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Positions of the sun and the moon at the selected hour, for the selected place. */
export function AstronomyPanel() {
  const { astronomy, astronomyPlace, timeline } = useWorkspace()
  const wide = useMediaQuery('(min-width: 768px)', true)
  const [choice, setChoice] = useState<boolean | null>(null)
  const open = choice ?? wide
  if (!astronomy) return null
  const { sun, moon } = astronomy
  const { timeZone, instant } = timeline
  const clock = (date: Date | null) => formatClock(date, timeZone)

  return (
    <section
      aria-label="Soleil et lune"
      className="absolute bottom-7 left-3 max-h-[calc(100%-2.5rem)] w-72 max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-lg bg-surface/95 px-3 py-2 shadow-float"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Soleil et lune</h2>
        <IconButton
          label={open ? 'Réduire le panneau' : 'Déplier le panneau'}
          aria-expanded={open}
          icon={open ? <ChevronDown /> : <ChevronUp />}
          onClick={() => setChoice(!open)}
          className="-mr-1.5"
        />
      </header>
      {!open && (
        <p className="pb-0.5 text-xs text-ink-2">
          Soleil à {formatQuantity(sun.position.altitudeDeg, '°')}, lune éclairée à{' '}
          {formatQuantity(moon.fraction * 100, '%')}
        </p>
      )}
      {open && (
        <>
          <p className="text-xs text-ink-2">
            {formatCoordinates(astronomyPlace.lng, astronomyPlace.lat, 2)}, heure de {timeZoneCity(timeZone)}
          </p>

          <Body title="Soleil" position={sun.position}>
            <SunPath sun={sun} instant={instant} />
            <dl className="mt-1.5 grid grid-cols-3 gap-2">
              <Fact label="Lever">{clock(sun.sunrise)}</Fact>
              <Fact label="Coucher">{clock(sun.sunset)}</Fact>
              <Fact label="Durée du jour">{duration(sun.dayLengthMinutes)}</Fact>
            </dl>
            <dl className="mt-1.5 text-xs">
              <Twilight label="Crépuscule civil" from={clock(sun.civilDawn)} to={clock(sun.civilDusk)} />
              <Twilight label="Crépuscule nautique" from={clock(sun.nauticalDawn)} to={clock(sun.nauticalDusk)} />
              <Twilight label="Crépuscule astronomique" from={clock(sun.astronomicalDawn)} to={clock(sun.astronomicalDusk)} />
            </dl>
          </Body>

          <Body title="Lune" position={moon.position}>
            <div className="flex items-center gap-2.5">
              <MoonDisc phase={moon.phase} />
              <p className="text-xs">
                <span className="text-sm">{moon.phaseName}</span>
                <br />
                <span className="text-ink-2">
                  Éclairée à {formatQuantity(moon.fraction * 100, '%')}, {formatNumber(moon.ageDays)} jours
                </span>
              </p>
            </div>
            {moon.alwaysUp || moon.alwaysDown ? (
              <p className="mt-1.5 text-xs text-ink-2">
                {moon.alwaysUp ? 'Au-dessus de' : 'Sous'} l’horizon toute la journée.
              </p>
            ) : (
              <dl className="mt-1.5 grid grid-cols-3 gap-2">
                <Fact label="Lever">{clock(moon.rise)}</Fact>
                <Fact label="Coucher">{clock(moon.set)}</Fact>
              </dl>
            )}
          </Body>
        </>
      )}
    </section>
  )
}

function duration(minutes: number | null): string {
  if (minutes === null) return NO_VALUE
  const total = Math.round(minutes)
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`
}

function Body({ title, position, children }: { title: string; position: BodyPosition; children: ReactNode }) {
  return (
    <div className="mt-2 border-t border-line-soft pt-2">
      <h3 className="flex items-baseline justify-between text-xs">
        <span className="font-semibold">{title}</span>
        <span className="tabular-nums text-ink-2" title={`Azimut ${formatNumber(position.azimuthDeg)}°`}>
          {formatNumber(Math.abs(position.altitudeDeg), 1)}° {position.isAboveHorizon ? 'au-dessus de' : 'sous'} l’horizon,{' '}
          {formatNumber(position.azimuthDeg)}° {cardinal(position.azimuthDeg)}
        </span>
      </h3>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-2xs text-ink-3">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  )
}

function Twilight({ label, from, to }: { label: string; from: string; to: string }) {
  return (
    <div className="flex justify-between py-px">
      <dt className="text-ink-2">{label}</dt>
      <dd className="tabular-nums">
        {from} à {to}
      </dd>
    </div>
  )
}

const PATH = { width: 264, height: 46, left: 14, right: 250, horizon: 36, top: -20 }
const PATH_CURVE = `M${PATH.left} ${PATH.horizon} Q${PATH.width / 2} ${PATH.top} ${PATH.right} ${PATH.horizon}`

/** Schematic course of the sun between its rising and its setting. */
function SunPath({ sun, instant }: { sun: SunInfo; instant: number }) {
  if (!sun.sunrise || !sun.sunset) return null
  const share = (instant - sun.sunrise.getTime()) / (sun.sunset.getTime() - sun.sunrise.getTime())
  const day = share >= 0 && share <= 1
  // Same quadratic curve as the drawn path. At night the sun waits below the horizon.
  const x = PATH.left + Math.max(0, Math.min(1, share)) * (PATH.right - PATH.left)
  const y = day ? PATH.horizon + 2 * share * (1 - share) * (PATH.top - PATH.horizon) : PATH.horizon + 7
  return (
    <svg viewBox={`0 0 ${PATH.width} ${PATH.height}`} className="block w-full" role="img" aria-label="Course du soleil">
      <path d={PATH_CURVE} fill="#fdf3d3" stroke="#e5b93c" strokeWidth={1.5} />
      <line x1={0} x2={PATH.width} y1={PATH.horizon} y2={PATH.horizon} stroke="#c2c2c8" />
      <circle cx={x} cy={y} r={5.5} fill={day ? '#f2a600' : '#8a8f9d'} stroke="#fff" strokeWidth={2} />
    </svg>
  )
}

/** Disc of the moon as seen from the northern hemisphere. */
function MoonDisc({ phase }: { phase: number }) {
  const waning = phase >= 0.5
  const half = waning ? 1 - phase : phase
  const terminator = Math.abs(Math.cos(2 * Math.PI * half)) * 11
  const [lit, dark] = ['#f6efd8', '#4a5060']
  return (
    <svg viewBox="0 0 24 24" className="size-9 shrink-0" aria-hidden>
      <g transform={waning ? 'translate(24 0) scale(-1 1)' : undefined}>
        <circle cx={12} cy={12} r={11} fill={dark} />
        <path d="M12 1A11 11 0 0 1 12 23Z" fill={lit} />
        <ellipse cx={12} cy={12} rx={terminator} ry={11} fill={half < 0.25 ? dark : lit} />
      </g>
      <circle cx={12} cy={12} r={11.25} fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={0.5} />
    </svg>
  )
}
