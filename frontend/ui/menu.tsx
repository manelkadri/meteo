import type { ReactNode } from 'react'
import { Menu } from '@base-ui/react/menu'
import clsx from 'clsx'

/** One line of a menu, whatever its role. */
export const MENU_LINE =
  'flex h-8 cursor-default items-center gap-2.5 rounded-md px-2 outline-none data-highlighted:bg-veil/[0.06] [&>svg]:size-4 [&>svg]:text-ink-2'

/** List that a button of the top bar opens under itself. */
export function MenuPopup({ className, children }: { className: string; children: ReactNode }) {
  return (
    <Menu.Portal>
      <Menu.Positioner align="end" sideOffset={6} collisionPadding={8} className="z-50">
        <Menu.Popup className={clsx('rounded-lg bg-window p-1 shadow-menu outline-none', className)}>{children}</Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
}
