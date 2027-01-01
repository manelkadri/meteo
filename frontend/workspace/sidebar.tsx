'use client'

import type { ReactNode } from 'react'
import { useLanguage } from '@/frontend/language/language-context'

/** Left panel. On small screens it slides over the map instead of pushing it. */
export function Sidebar({ children }: { children: ReactNode }) {
  const { text } = useLanguage()
  return (
    <aside
      aria-label={text.panel.label}
      className="flex w-[288px] shrink-0 flex-col overflow-y-auto border-r border-line bg-sidebar max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-30 max-md:shadow-float"
    >
      {children}
    </aside>
  )
}
