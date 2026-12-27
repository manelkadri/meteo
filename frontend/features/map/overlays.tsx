import type { ReactNode } from 'react'
import clsx from 'clsx'
import { IconButton } from '@/frontend/ui/button'

export interface Control {
  label: string
  icon: ReactNode
  onClick: () => void
  pressed?: boolean
}

/** Column of buttons laid over the map. */
export function ControlGroup({ controls, className }: { controls: Control[]; className?: string }) {
  return (
    <div
      role="group"
      aria-label="Contrôles de la carte"
      className={clsx('flex flex-col rounded-lg bg-surface/95 p-0.5 shadow-float', className)}
    >
      {controls.map(({ label, icon, onClick, pressed }) => (
        <IconButton key={label} label={label} icon={icon} onClick={onClick} pressed={pressed} />
      ))}
    </div>
  )
}

/** Attribution required by the licences of the data and of the maps. */
export function MapCredits({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <p
      title={title}
      className="absolute bottom-0 right-0 max-w-[70%] truncate rounded-tl-md bg-surface/80 px-2 py-0.5 text-2xs text-ink-2"
    >
      {children}
    </p>
  )
}

/** Centred place for loading and error messages. */
export function MapNotice({ children }: { children: ReactNode }) {
  return <div className="absolute left-1/2 top-3 w-max max-w-80 -translate-x-1/2">{children}</div>
}
