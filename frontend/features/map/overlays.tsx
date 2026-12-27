'use client'

import type { ReactNode } from 'react'
import { Expand, House, Minus, Plus, Shrink } from 'lucide-react'
import { MAP_CREDITS } from '@/frontend/domain/tiles'
import { IconButton } from '@/frontend/ui/button'
import { Failure } from '@/frontend/ui/feedback'
import { toggleFullscreen, useFullscreen } from '@/frontend/ui/use-fullscreen'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

interface Control {
  label: string
  icon: ReactNode
  onClick: () => void
  pressed?: boolean
}

function ControlGroup({ controls }: { controls: Control[] }) {
  return (
    <div role="group" className="flex flex-col rounded-lg bg-surface/95 p-0.5 shadow-float">
      {controls.map(({ label, icon, onClick, pressed }) => (
        <IconButton key={label} label={label} icon={icon} onClick={onClick} pressed={pressed} />
      ))}
    </div>
  )
}

interface MapControlsProps {
  onZoomIn: () => void
  onZoomOut: () => void
  /** Second group, for what only one engine can do. */
  extra?: Control[]
}

/** Buttons laid over the map: same ones, same place, whichever engine draws it. */
export function MapControls({ onZoomIn, onZoomOut, extra }: MapControlsProps) {
  const { goHome } = useWorkspace()
  const fullscreen = useFullscreen()
  return (
    <div role="group" aria-label="Contrôles de la carte" className="absolute right-3 top-3 space-y-2">
      <ControlGroup
        controls={[
          { label: 'Zoomer', icon: <Plus />, onClick: onZoomIn },
          { label: 'Dézoomer', icon: <Minus />, onClick: onZoomOut },
          { label: 'Revenir sur la France', icon: <House />, onClick: goHome },
          {
            label: fullscreen ? 'Quitter le plein écran' : 'Plein écran',
            icon: fullscreen ? <Shrink /> : <Expand />,
            onClick: () => void toggleFullscreen(),
          },
        ]}
      />
      {extra && <ControlGroup controls={extra} />}
    </div>
  )
}

export function MapCredits() {
  return (
    <p className="absolute bottom-0 right-0 max-w-[70%] truncate rounded-tl-md bg-surface/80 px-2 py-0.5 text-2xs text-ink-2">
      {MAP_CREDITS}
    </p>
  )
}

/** Centred place for loading and error messages. */
export function MapNotice({ children }: { children: ReactNode }) {
  return <div className="absolute left-1/2 top-3 w-max max-w-80 -translate-x-1/2">{children}</div>
}

/** The former zone stays on screen when a new one fails: the title says which case it is. */
export function ForecastFailure() {
  const { forecast } = useWorkspace()
  if (!forecast.error) return null
  return (
    <Failure
      title={forecast.grid ? 'Cette zone n’est pas à jour' : 'Prévisions indisponibles'}
      message={forecast.error.message}
      onRetry={forecast.retry}
    />
  )
}
