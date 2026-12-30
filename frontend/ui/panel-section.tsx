import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { InfoTip } from './info-tip'

interface PanelSectionProps {
  title: string
  aside?: string
  /** Explanation behind an (i), beside the title of a section that does not fold. */
  info?: string
  children: ReactNode
  /** Adds a disclosure triangle. */
  collapsible?: boolean
  defaultOpen?: boolean
}

/** Titled block of the sidebar. */
export function PanelSection({ title, aside, info, children, collapsible, defaultOpen = true }: PanelSectionProps) {
  const frame = 'border-b border-line-soft px-3 py-3 last:border-0'
  if (collapsible) {
    return (
      <details className={`group ${frame}`} open={defaultOpen}>
        <summary className="-mx-1 flex cursor-default list-none items-center gap-1 rounded px-1 text-xs font-semibold text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-3 transition-transform group-open:rotate-90" strokeWidth={2.5} aria-hidden />
          <h2>{title}</h2>
        </summary>
        <div className="mt-2">{children}</div>
      </details>
    )
  }
  return (
    <section className={frame}>
      <div className="mb-1.5 flex items-center gap-1">
        <h2 className="text-xs font-semibold text-ink-2">{title}</h2>
        {info && <InfoTip title={title}>{info}</InfoTip>}
        {aside && <span className="ml-auto min-w-0 truncate text-2xs text-ink-3">{aside}</span>}
      </div>
      {children}
    </section>
  )
}
