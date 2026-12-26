'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, Sun } from 'lucide-react'
import type { AstronomyInfo, BodyPosition } from '@/lib/weather/astronomy'
import {
  cardinal,
  clockLabel,
  fmt,
  formatSunClock,
  localIsoToDate,
  parseLocalIso,
  timeZoneShortLabel,
} from '@/lib/weather/time'

interface AstronomyPanelProps {
  selectedTime: string
  astronomy: AstronomyInfo
  center: { lng: number; lat: number }
  timeZone: string
}

const W = 232
const H = 40
const HORIZON_Y = 27
const ARC_LEFT = 12
const ARC_RIGHT = W - 12
const ARC_CONTROL_Y = -8

/** Position on the quadratic sun path (t = 0 at sunrise, 1 at sunset). */
function arcPoint(t: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, t))
  const x = (1 - clamped) ** 2 * ARC_LEFT + 2 * clamped * (1 - clamped) * (W / 2) + clamped ** 2 * ARC_RIGHT
  const y = (1 - clamped) ** 2 * HORIZON_Y + 2 * clamped * (1 - clamped) * ARC_CONTROL_Y + clamped ** 2 * HORIZON_Y
  return { x, y }
}

function MoonPhaseIcon({ phase, size = 26 }: { phase: number; size?: number }) {
  const r = 11
  const p = ((phase % 1) + 1) % 1
  const mirrored = p >= 0.5
  const q = mirrored ? 1 - p : p
  const rx = Math.abs(Math.cos(2 * Math.PI * q)) * r
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <circle cx="14" cy="14" r={r + 1.5} fill="#0a1116" stroke="#40525f" strokeWidth="0.7" />
      <g transform={mirrored ? 'translate(28 0) scale(-1 1)' : undefined}>
        <circle cx="14" cy="14" r={r} fill="#22303a" />
        <path d={`M 14 ${14 - r} A ${r} ${r} 0 0 1 14 ${14 + r} Z`} fill="#f2ecd9" />
        {q < 0.25 ? (
          <ellipse cx="14" cy="14" rx={rx} ry={r} fill="#22303a" />
        ) : q > 0.25 ? (
          <ellipse cx="14" cy="14" rx={rx} ry={r} fill="#f2ecd9" />
        ) : null}
      </g>
    </svg>
  )
}

function HorizonChip({ position }: { position: BodyPosition }) {
  const label = position.isAboveHorizon ? 'Au-dessus' : 'Sous l’horizon'
  return (
    <span
      title={position.isAboveHorizon ? 'Au-dessus de l’horizon' : 'Sous l’horizon'}
      className="shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em]"
      style={
        position.isAboveHorizon
          ? { color: '#f2d15a', borderColor: 'rgba(242,209,90,0.45)', backgroundColor: 'rgba(242,209,90,0.1)' }
          : { color: '#90a3ae', borderColor: '#2a3a45', backgroundColor: 'rgba(255,255,255,0.03)' }
      }
    >
      {label}
    </span>
  )
}

export function AstronomyPanel({ selectedTime, astronomy, center, timeZone }: AstronomyPanelProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  )
  const { sun, moon } = astronomy
  const instant = localIsoToDate(selectedTime, timeZone)
  const { hour } = parseLocalIso(selectedTime)

  let sunT: number | null = null
  if (sun.sunrise && sun.sunset && sun.sunset.getTime() > sun.sunrise.getTime()) {
    sunT = (instant.getTime() - sun.sunrise.getTime()) / (sun.sunset.getTime() - sun.sunrise.getTime())
  }
  const sunPoint = sunT == null ? null : sunT >= 0 && sunT <= 1 ? arcPoint(sunT) : null
  const nightProgress = sunT == null ? 0.5 : sunT < 0 ? 0.5 + sunT / 2 : sunT > 1 ? (sunT - 1) / 2 : 0.5

  const dayLength = sun.dayLengthMinutes
  const dayLengthLabel =
    dayLength == null
      ? '—'
      : `${Math.floor(dayLength / 60)} h ${String(Math.round(dayLength % 60)).padStart(2, '0')}`

  return (
    <section
      aria-label="Soleil et lune"
      className="mc-enter mc-scroll pointer-events-auto absolute bottom-11 left-3 z-20 max-h-[calc(100%-144px)] w-[266px] max-w-[calc(100%-24px)] overflow-y-auto rounded-lg border border-hairline bg-panel/90 p-2.5 shadow-xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Soleil & lune</h2>
        <span className="ml-auto font-mono text-[9.5px] text-foreground/85" title={timeZone}>
          {clockLabel(selectedTime)} · {timeZoneShortLabel(timeZone)}
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Déployer Soleil & Lune' : 'Réduire Soleil & Lune'}
          title={collapsed ? 'Déployer' : 'Réduire'}
          className="grid size-6 shrink-0 place-items-center rounded-[4px] border border-hairline text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal"
        >
          {collapsed ? <ChevronUp className="size-3" aria-hidden /> : <ChevronDown className="size-3" aria-hidden />}
        </button>
      </div>
      {collapsed ? (
        <p className="mt-0.5 font-mono text-[8.5px] text-muted-foreground/80">
          Soleil {fmt(sun.position.altitudeDeg, 1)}° · Lune {fmt(moon.fraction * 100, 0)} % ({moon.phaseName.toLowerCase()})
        </p>
      ) : (
      <>
      <p className="mt-0.5 font-mono text-[8.5px] text-muted-foreground/80">
        {fmt(Math.abs(center.lat), 2)}° {center.lat >= 0 ? 'N' : 'S'} · {fmt(Math.abs(center.lng), 2)}°{' '}
        {center.lng >= 0 ? 'E' : 'O'} · calcul SunCalc
      </p>

      {/* Sun */}
      <div className="mt-2 rounded-md border border-hairline/70 bg-raised/40 p-2">
        <div className="flex items-center gap-2">
          <Sun className="size-3.5 shrink-0 text-signal" aria-hidden />
          <span className="text-[11.5px] font-medium text-foreground">Soleil</span>
          <span className="ml-auto" />
          <HorizonChip position={sun.position} />
        </div>
        <div className="mt-1 flex items-baseline justify-between font-mono text-[9.5px] text-muted-foreground">
          <span>
            Azimut <span className="text-foreground/90">{fmt(sun.position.azimuthDeg, 0)}°</span>{' '}
            {cardinal(sun.position.azimuthDeg)}
          </span>
          <span>
            Élévation <span className="text-foreground/90">{fmt(sun.position.altitudeDeg, 1)}°</span>
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between font-mono text-[9.5px] text-muted-foreground">
          <span>
            Lever <span className="text-foreground/90">{formatSunClock(sun.sunrise, timeZone)}</span>
          </span>
          <span>
            Coucher <span className="text-foreground/90">{formatSunClock(sun.sunset, timeZone)}</span>
          </span>
          <span>
            Jour <span className="text-foreground/90">{dayLengthLabel}</span>
          </span>
        </div>
        <p
          className="mt-0.5 font-mono text-[8.5px] leading-snug text-muted-foreground/80"
          title={`Crépuscule civil : ${formatSunClock(sun.civilDawn, timeZone)} → ${formatSunClock(sun.civilDusk, timeZone)} · nautique : ${formatSunClock(sun.nauticalDawn, timeZone)} → ${formatSunClock(sun.nauticalDusk, timeZone)} · astronomique : ${formatSunClock(sun.astronomicalDawn, timeZone)} → ${formatSunClock(sun.astronomicalDusk, timeZone)}`}
        >
          Crépuscule civil {formatSunClock(sun.civilDawn, timeZone)} → {formatSunClock(sun.civilDusk, timeZone)}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label="Trajectoire apparente du soleil">
          <line x1="2" x2={W - 2} y1={HORIZON_Y + 0.5} y2={HORIZON_Y + 0.5} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <path
            d={`M ${ARC_LEFT} ${HORIZON_Y} Q ${W / 2} ${ARC_CONTROL_Y} ${ARC_RIGHT} ${HORIZON_Y}`}
            fill="none"
            stroke="rgba(242,169,59,0.4)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          {sunPoint ? (
            <>
              <path
                d={`M ${ARC_LEFT} ${HORIZON_Y} Q ${W / 2} ${ARC_CONTROL_Y} ${ARC_RIGHT} ${HORIZON_Y}`}
                fill="none"
                stroke="rgba(242,169,59,0.12)"
                strokeWidth="6"
              />
              <circle cx={sunPoint.x} cy={sunPoint.y} r="6" fill="rgba(242,169,59,0.25)" />
              <circle cx={sunPoint.x} cy={sunPoint.y} r="3.4" fill="#f2a93b" stroke="#0a1116" strokeWidth="1" />
            </>
          ) : (
            <circle
              cx={ARC_LEFT + nightProgress * (ARC_RIGHT - ARC_LEFT)}
              cy={HORIZON_Y + 8}
              r="2.8"
              fill="#6d7f8b"
              stroke="#0a1116"
              strokeWidth="1"
            />
          )}
          <text x="2" y={H - 1} fontSize="7.5" className="fill-current font-mono text-muted-foreground/75">
            {formatSunClock(sun.sunrise, timeZone)}
          </text>
          <text x={W - 2} y={H - 1} textAnchor="end" fontSize="7.5" className="fill-current font-mono text-muted-foreground/75">
            {formatSunClock(sun.sunset, timeZone)}
          </text>
        </svg>
      </div>

      {/* Moon */}
      <div className="mt-1.5 rounded-md border border-hairline/70 bg-raised/40 p-2">
        <div className="flex items-center gap-2">
          <MoonPhaseIcon phase={moon.phase} size={26} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium leading-tight text-foreground">{moon.phaseName}</p>
            <p className="font-mono text-[9px] leading-tight text-muted-foreground">
              {fmt(moon.fraction * 100, 0)} % éclairée · âge {fmt(moon.ageDays, 1)} j
            </p>
          </div>
          <HorizonChip position={moon.position} />
        </div>
        <div className="mt-1 flex items-baseline justify-between font-mono text-[9.5px] text-muted-foreground">
          <span>
            Azimut <span className="text-foreground/90">{fmt(moon.position.azimuthDeg, 0)}°</span>{' '}
            {cardinal(moon.position.azimuthDeg)}
          </span>
          <span>
            Élévation <span className="text-foreground/90">{fmt(moon.position.altitudeDeg, 1)}°</span>
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between font-mono text-[9.5px] text-muted-foreground">
          <span>
            Lever <span className="text-foreground/90">{formatSunClock(moon.rise, timeZone)}</span>
          </span>
          <span>
            Coucher <span className="text-foreground/90">{formatSunClock(moon.set, timeZone)}</span>
          </span>
        </div>
        {moon.alwaysUp && (
          <p className="mt-0.5 font-mono text-[8.5px] text-muted-foreground/80">Lune au-dessus de l’horizon toute la journée.</p>
        )}
        {moon.alwaysDown && (
          <p className="mt-0.5 font-mono text-[8.5px] text-muted-foreground/80">Lune sous l’horizon toute la journée.</p>
        )}
      </div>

      <p className="mt-1.5 font-mono text-[8.5px] leading-snug text-muted-foreground/75">
        Heure locale {String(hour).padStart(2, '0')} h ({timeZone}) · phase lunaire calculée pour la date (SunCalc),
        pas une pleine lune générique. Clair de lune : simulation d’éclairage.
      </p>
      </>
      )}
    </section>
  )
}
