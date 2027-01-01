'use client'

import type { ReactNode } from 'react'
import { STATUS_COLORS } from '@/frontend/domain/chart-colors'
import type { Level } from '@/frontend/domain/environment'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { InfoTip } from '@/frontend/ui/info-tip'

interface SectionProps {
  title: string
  /** Explanation behind an (i), beside the title. */
  info?: string
  /** Step of the scale and the words of its steps. Without a step, there is no data. */
  scale?: { level: Level | null; labels: string[] }
  children: ReactNode
}

export function Section({ title, info, scale, children }: SectionProps) {
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 font-semibold">
          {title}
          {info && <InfoTip title={title}>{info}</InfoTip>}
        </h3>
        {scale && <LevelLabel {...scale} />}
      </div>
      {children}
    </section>
  )
}

export function LevelDot({ level }: { level: Level | null }) {
  const { theme } = useTheme()
  return (
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: STATUS_COLORS[theme][level?.status ?? 'unknown'] }}
    />
  )
}

export function LevelLabel({ level, labels }: { level: Level | null; labels: string[] }) {
  const { text } = useLanguage()
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <LevelDot level={level} />
      {level ? labels[level.index] : text.environment.noData}
    </span>
  )
}

export function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="text-base font-medium tabular-nums">{value}</dd>
    </div>
  )
}
