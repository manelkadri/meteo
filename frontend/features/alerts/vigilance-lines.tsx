'use client'

import clsx from 'clsx'
import { VIGILANCE_COLORS } from '@/frontend/domain/chart-colors'
import { FRANCE } from '@/frontend/domain/countries'
import { startsLater, timeZoneOf, type Warning } from '@/frontend/domain/vigilance'
import { useLanguage } from '@/frontend/language/language-context'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import type { VigilanceLevel } from '@/shared/vigilance'

const FRENCH_SITE = 'https://vigilance.meteofrance.fr'

/** Square in the colour of a level, always beside the name of that level. */
export function LevelMark({ level, className }: { level: VigilanceLevel; className?: string }) {
  return (
    <span
      aria-hidden
      className={clsx('size-2.5 shrink-0 rounded-[3px]', className)}
      style={{ backgroundColor: VIGILANCE_COLORS[level] }}
    />
  )
}

/** Name of a hazard. The words of the service are added to what we cannot translate. */
export function useHazardName() {
  const { text } = useLanguage()
  return ({ hazard, title }: Pick<Warning, 'hazard' | 'title'>) =>
    title ? text.alerts.otherNamed(title) : text.alerts.hazards[hazard]
}

/** Day and hour in the time zone of a country. */
export function useBulletinMoment(country: string) {
  const { timeline } = useWorkspace()
  const { formatMoment } = useLanguage()
  return (instant: number) => formatMoment(instant, timeZoneOf(country, timeline.timeZone))
}

type PeriodProps = Pick<Warning, 'country' | 'from' | 'to' | 'openEnded'>

/** When a warning holds. The start is of no interest once it has passed, unless there is no end. */
export function Period({ country, from, to, openEnded }: PeriodProps) {
  const { timeline } = useWorkspace()
  const { text } = useLanguage()
  const formatMoment = useBulletinMoment(country)
  if (openEnded) return text.alerts.since(formatMoment(from))
  if (from <= timeline.now) return text.alerts.until(formatMoment(to))
  return text.alerts.between(formatMoment(from), formatMoment(to))
}

/** Site of the service that issues the warnings of a country, when it is known. */
export function OfficialLink({ country }: { country: string }) {
  const { warnings } = useWorkspace()
  const { text } = useLanguage()
  const href = country === FRANCE ? FRENCH_SITE : warnings.services[country]?.link
  if (!href) return null
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link hover:underline">
      {country === FRANCE ? text.alerts.officialMap : text.alerts.officialSite}
    </a>
  )
}

/** Warnings of one place for the selected hour, one line for each colour, the worst first. */
export function VigilanceLines({ warnings, className }: { warnings: Warning[]; className?: string }) {
  const { timeline } = useWorkspace()
  const { text, formatClock } = useLanguage()
  const nameOf = useHazardName()
  const levels = [...new Set(warnings.map(({ level }) => level))]
  if (levels.length === 0) return null
  return (
    <ul className={clsx('space-y-0.5 text-xs', className)}>
      {levels.map((level) => {
        const hazards = warnings
          .filter((warning) => warning.level === level)
          .map((warning) => {
            const name = nameOf(warning)
            if (!startsLater(warning, timeline.instant)) return name
            const start = formatClock(new Date(warning.from), timeZoneOf(warning.country, timeline.timeZone))
            return text.alerts.later(name, start)
          })
        return (
          <li key={level} className="flex items-start gap-1.5">
            <LevelMark level={level} className="mt-[3px]" />
            <span className="font-medium">{text.alerts.line(text.alerts.levels[level], hazards.join(', '))}</span>
          </li>
        )
      })}
    </ul>
  )
}
