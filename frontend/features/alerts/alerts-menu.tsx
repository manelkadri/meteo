'use client'

import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Popover } from '@base-ui/react/popover'
import { Bell, ChevronDown, ChevronRight, X } from 'lucide-react'
import { useRetryFailed } from '@/frontend/api/hooks'
import { VIGILANCE_COLORS } from '@/frontend/domain/chart-colors'
import { FRANCE } from '@/frontend/domain/countries'
import { capitalize } from '@/frontend/domain/format'
import { alertsAhead, countYellow, countriesAhead, stormIn, timeZoneOf, type Alert } from '@/frontend/domain/vigilance'
import { useLanguage } from '@/frontend/language/language-context'
import { IconButton } from '@/frontend/ui/button'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { useSeenAlerts } from '@/frontend/workspace/seen-alerts-store'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { LevelMark, OfficialLink, Period, useBulletinMoment, useHazardName } from './vigilance-lines'

/** Beyond this number, the names of the places are folded. */
const MAX_NAMES = 8

/**
 * Official warnings of the country on the map, then the other countries. The list opens by itself once a day for the
 * country of the first view, and again when something new or graver is announced: nobody should have to look for it.
 */
export function AlertsMenu() {
  const { warnings, timeline } = useWorkspace()
  const { text, countryName } = useLanguage()
  const { all, country } = warnings
  const { now } = timeline
  const code = country?.code ?? null
  const alerts = useMemo(() => alertsAhead(all.filter((warning) => warning.country === code), now), [all, code, now])
  const { unseen, markSeen } = useSeenAlerts(alerts, new Date(now).toISOString().slice(0, 10))
  const [asked, setAsked] = useState(false)
  // Moving the map to another country must not open the list each time.
  const [home, setHome] = useState<string | null>(null)
  if (home === null && code !== null) setHome(code)
  const words = text.alerts

  return (
    <Popover.Root
      open={asked || (unseen && code === home)}
      onOpenChange={(open) => {
        setAsked(open)
        if (!open) markSeen()
      }}
    >
      <Popover.Trigger render={<IconButton label={words.button(alerts.length)} icon={<BellIcon alerts={alerts} />} />} />
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={8} className="z-50">
          {/* It can open by itself: the focus stays where it was. */}
          <Popover.Popup
            initialFocus={false}
            className="flex max-h-[min(34rem,70dvh)] w-88 max-w-[calc(100vw-16px)] animate-appear flex-col rounded-lg bg-surface shadow-menu outline-none"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5 pl-3 pr-1.5">
              <Popover.Title className="font-semibold">{code ? words.heading(countryName(code)) : words.title}</Popover.Title>
              <Popover.Close render={<IconButton label={words.close} icon={<X />} />} />
            </div>
            {/* Another country starts at the top of its list. */}
            <div key={code} className="relative min-h-0 overflow-y-auto p-3">
              <CountrySection country={code} alerts={alerts} />
              <Elsewhere
                onChoose={() => {
                  // The list goes on with the next country: this one has been read.
                  markSeen()
                  setAsked(true)
                }}
              />
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function BellIcon({ alerts }: { alerts: Alert[] }) {
  return (
    <span className="relative">
      <Bell aria-hidden />
      {alerts.length > 0 && (
        <span
          className="absolute -right-2 -top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full px-0.5 text-[10px] font-bold leading-none text-white ring-2 ring-window"
          style={{ backgroundColor: VIGILANCE_COLORS[alerts[0].level] }}
        >
          {alerts.length}
        </span>
      )}
    </span>
  )
}

/** Alerts of the country on the map, or why nothing can be said of them. */
function CountrySection({ country, alerts }: { country: string | null; alerts: Alert[] }) {
  const { warnings } = useWorkspace()
  const { text, countryName } = useLanguage()
  const retry = useRetryFailed()
  const words = text.alerts
  const { knowledge, vigilance } = warnings
  if (knowledge === 'failed') return <Failure title={text.failures.warnings} message={words.unknown} onRetry={retry} />
  if (knowledge === 'loading') return <Loading>{text.loading.warnings}</Loading>
  if (country === null) return <p>{words.atSea}</p>
  if (knowledge === 'unshared') return <p>{words.unshared(countryName(country))}</p>

  let source: ReactNode
  if (country === FRANCE) source = <FrenchSource />
  else source = <WorldSource country={country} />
  return (
    <>
      {alerts.length === 0 ? (
        <p>{words.none}</p>
      ) : (
        <>
          {country === FRANCE && vigilance && <FrenchSummary lines={vigilance.summary} />}
          <ul className="space-y-2.5 not-first:mt-2.5">
            {alerts.map((alert) => (
              <AlertRow key={`${alert.hazard}-${alert.title}-${alert.level}`} alert={alert} />
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-2xs text-ink-3">
        {source} <OfficialLink country={country} />
      </p>
    </>
  )
}

/** Météo-France writes it in French only. In another language, the list below and the official site say the rest. */
function FrenchSummary({ lines }: { lines: string[] }) {
  const { id, text } = useLanguage()
  const storm = stormIn(lines)
  const readable = id === 'fr' ? lines : []
  if (!storm && readable.length === 0) return null
  return (
    <div className="text-xs">
      {storm && <p className="mb-1 text-base font-semibold">{text.alerts.storm(storm)}</p>}
      {readable.map((line) => (
        <p key={line} className="mb-1.5">
          {line}
        </p>
      ))}
    </div>
  )
}

/** What the list leaves out, and how fresh it is. */
function FrenchSource() {
  const { warnings, timeline } = useWorkspace()
  const { text } = useLanguage()
  const formatMoment = useBulletinMoment(FRANCE)
  const { vigilance, all } = warnings
  if (!vigilance) return null
  const yellow = countYellow(all.filter(({ country }) => country === FRANCE), timeline.now)
  return (
    <>
      {yellow > 0 && `${text.alerts.yellow(yellow)} `}
      {text.alerts.issued(formatMoment(vigilance.issuedAt), formatMoment(vigilance.to))}
    </>
  )
}

/** The service has to be named: it issued the warnings. */
function WorldSource({ country }: { country: string }) {
  const { warnings, timeline } = useWorkspace()
  const { id, text, formatClock, timeZonePlace } = useLanguage()
  const { services, readAt } = warnings
  if (!readAt) return null
  const zone = timeZoneOf(country, timeline.timeZone)
  const service = services[country]?.name?.[id] ?? text.alerts.anyService
  return text.alerts.relayed(service, formatClock(new Date(readAt), zone), text.timeOf(timeZonePlace(zone)))
}

function AlertRow({ alert }: { alert: Alert }) {
  const { text } = useLanguage()
  const nameOf = useHazardName()
  const words = text.alerts
  const { country, level, areas, cut } = alert
  const names = areas.join(', ')
  const count = country === FRANCE ? words.departments(areas.length) : words.zones(areas.length, cut)
  return (
    <li className="border-l-4 pl-2.5" style={{ borderColor: VIGILANCE_COLORS[level] }}>
      <p className="font-semibold">{capitalize(nameOf(alert))}</p>
      <p className="flex items-center gap-1.5 text-xs text-ink-2">
        <LevelMark level={level} />
        <span>
          {words.levels[level]}, <Period {...alert} />
        </span>
      </p>
      {areas.length > MAX_NAMES ? (
        <details className="text-xs">
          <summary className="w-fit cursor-pointer text-link">{count}</summary>
          {names}
        </details>
      ) : (
        <p className="text-xs">{names}</p>
      )}
    </li>
  )
}

/** The other countries that have alerts, the nearest first. Each one moves the map, and the list follows the map. */
function Elsewhere({ onChoose }: { onChoose: () => void }) {
  const { warnings, timeline, view, showCountry } = useWorkspace()
  const { text, countryName } = useLanguage()
  const nameOf = useHazardName()
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const { all, countries, country } = warnings
  const center = view?.center
  const others = useMemo(() => {
    const byCode = new Map(countries.map((item) => [item.code, item]))
    return countriesAhead(all, timeline.now).flatMap(({ country: code, alerts }) => {
      const found = byCode.get(code)
      if (!found || !center || code === country?.code) return []
      const [lng, lat] = found.label
      const turn = Math.abs(lng - center.lng) % 360
      const away = Math.hypot(Math.min(turn, 360 - turn) * Math.cos((center.lat * Math.PI) / 180), lat - center.lat)
      return [{ found, alerts, away }]
    })
  }, [all, countries, country, center, timeline.now])
  if (others.length === 0) return null

  /** Scrolls the box only: on a phone, `scrollIntoView` moves the whole page. */
  function showList() {
    if (!heading.current || !list.current) return
    const top = list.current.offsetTop - heading.current.offsetHeight
    list.current.parentElement?.scrollTo({ top, behavior: 'smooth' })
  }

  return (
    <>
      {/* Always in sight, at the bottom of a long list: nobody would look for it there. */}
      <h3 ref={heading} className="sticky -bottom-3 -mx-3 mt-3 border-t border-line-soft bg-surface">
        <button
          type="button"
          onClick={showList}
          className="flex w-full items-center justify-between px-3 py-2.5 text-left font-semibold"
        >
          {text.alerts.elsewhere(others.length)}
          <ChevronDown aria-hidden className="size-3.5 text-ink-3" />
        </button>
      </h3>
      <ul ref={list} className="-mx-1.5">
        {others
          .toSorted((a, b) => a.away - b.away)
          .map(({ found, alerts }) => (
            <li key={found.code}>
              <button
                type="button"
                onClick={() => {
                  onChoose()
                  // The worst alert comes first.
                  showCountry(found, alerts.find(({ zones }) => zones.length > 0)?.zones[0].box)
                }}
                className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-veil/5"
              >
                <LevelMark level={alerts[0].level} />
                <span className="shrink-0 font-medium">{countryName(found.code)}</span>
                <span className="sr-only">{text.alerts.levels[alerts[0].level]}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-ink-2">{alerts.map(nameOf).join(', ')}</span>
                <ChevronRight aria-hidden className="size-3.5 shrink-0 text-ink-3" />
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}
