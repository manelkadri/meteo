import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

interface PanelSectionProps {
  title: string
  aside?: string
  children: ReactNode
  /** Adds a disclosure triangle. */
  collapsible?: boolean
  defaultOpen?: boolean
}

/** Titled block of the sidebar. */
export function PanelSection({ title, aside, children, collapsible, defaultOpen = true }: PanelSectionProps) {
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
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold text-ink-2">{title}</h2>
        {aside && <span className="min-w-0 truncate text-2xs text-ink-3">{aside}</span>}
      </div>
      {children}
    </section>
  )
}
