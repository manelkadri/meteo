import type { ReactNode } from 'react'

/** Left panel. On small screens it slides over the map instead of pushing it. */
export function Sidebar({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label="Couches et réglages"
      className="flex w-[264px] shrink-0 flex-col overflow-y-auto border-r border-line bg-sidebar max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-30 max-md:shadow-float"
    >
      {children}
    </aside>
  )
}
