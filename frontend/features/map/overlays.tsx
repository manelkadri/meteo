'use client'

import type { ReactNode } from 'react'
import { CalendarClock, Expand, House, Minus, Plus, Satellite, Shrink } from 'lucide-react'
import { mapCredits } from '@/frontend/domain/tiles'
import { formatClock } from '@/frontend/domain/time'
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
  const { cloudsShown, observed } = useWorkspace()
  return (
    <p className="absolute bottom-0 right-0 max-w-[70%] rounded-tl-md bg-surface/80 px-2 py-0.5 text-right text-2xs text-ink-2">
      {mapCredits(cloudsShown ? observed.sky : null)}
    </p>
  )
}

/** Says whether the clouds on the map were seen by the satellite or are drawn from the forecast. */
export function CloudOrigin() {
  const { cloudsShown, observed, timeline } = useWorkspace()
  if (!cloudsShown || !timeline.ready) return null
  const { state, sky } = observed
  const Icon = state === 'forecast' ? CalendarClock : Satellite
  return (
    <p
      role="status"
      className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-surface/95 px-2 py-1 text-xs shadow-float"
    >
      <Icon className={state === 'forecast' ? 'size-3.5 text-ink-3' : 'size-3.5 text-accent'} aria-hidden />
      {state === 'forecast'
        ? 'Nuages prévus, forme dessinée'
        : sky
          ? `Nuages observés par satellite à ${formatClock(new Date(sky.instant), timeline.timeZone)}`
          : 'Image satellite en cours de chargement'}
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
