'use client'

import { useState, type ReactNode } from 'react'
import { CalendarClock, Expand, House, Minus, Plus, Satellite, Shrink } from 'lucide-react'
import { modelText } from '@/frontend/domain/models'
import { HOUR_MS } from '@/frontend/domain/satellite'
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
  const { credits } = useWorkspace()
  return (
    <p className="absolute bottom-0 right-0 max-w-[70%] rounded-tl-md bg-surface/80 px-2 py-0.5 text-right text-2xs text-ink-2">
      {credits}
    </p>
  )
}

/** Says what the satellite has seen and what is only forecast. */
export function Origins() {
  const { cloudsShown, observed, flashesShown, flashes, timeline } = useWorkspace()
  if (!timeline.ready) return null
  const clock = (instant: number) => formatClock(new Date(instant), timeline.timeZone)

  let clouds = 'Image satellite en cours de chargement'
  if (observed.state === 'none') clouds = 'Nuages prévus, forme dessinée'
  else if (observed.data) clouds = `Nuages observés par satellite à ${clock(observed.data.instant)}`

  let lightning = 'Éclairs en cours de chargement'
  if (flashes.state === 'none') lightning = 'Éclairs : aucune image pour cette heure'
  else if (flashes.data) {
    const { instant, highest } = flashes.data
    const period = `de ${clock(instant - HOUR_MS)} à ${clock(instant)}`
    lightning = highest ? `Éclairs vus par satellite ${period}` : `Aucun éclair vu par satellite ${period}`
  }

  return (
    <div role="status" className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
      {cloudsShown && <Origin observed={observed.state !== 'none'}>{clouds}</Origin>}
      {flashesShown && <Origin observed={flashes.state !== 'none'}>{lightning}</Origin>}
    </div>
  )
}

function Origin({ observed, children }: { observed: boolean; children: ReactNode }) {
  const Icon = observed ? Satellite : CalendarClock
  return (
    <p className="flex items-center gap-1.5 rounded-md bg-surface/95 px-2 py-1 text-xs shadow-float">
      <Icon className={observed ? 'size-3.5 text-accent' : 'size-3.5 text-ink-3'} aria-hidden />
      {children}
    </p>
  )
}

/** Centred place for loading and error messages. */
export function MapNotice({ children }: { children: ReactNode }) {
  return <div className="absolute left-1/2 top-3 w-max max-w-80 -translate-x-1/2">{children}</div>
}

function supportsWebGL2() {
  const context = document.createElement('canvas').getContext('webgl2')
  // A page only gets a few of them: this one is given back at once.
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return context !== null
}

interface EngineFailureProps {
  title: string
  /** What to say when the browser is not to blame. */
  message: string
}

/** The map or the globe did not start. Both need WebGL 2: when the browser refuses it, the user can act on it. */
export function EngineFailure({ title, message }: EngineFailureProps) {
  const [supported] = useState(supportsWebGL2)
  return (
    <Failure
      title={title}
      message={
        supported
          ? message
          : 'Ce navigateur bloque WebGL 2, nécessaire à l’affichage. Activez l’accélération graphique dans ses réglages, puis fermez-le et rouvrez-le. Si cela ne suffit pas, mettez-le à jour ou essayez-en un autre.'
      }
    />
  )
}

/**
 * What is wrong with the forecast, if anything. The former zone stays on screen when a new one fails: the title says
 * which case it is.
 */
export function ForecastStatus() {
  const { forecast, uncovered, model } = useWorkspace()
  if (!forecast.error) {
    return uncovered ? (
      <p role="status" className="max-w-72 rounded-lg bg-surface/95 px-3 py-2 shadow-float">
        Le modèle {modelText(model).name} s’arrête avant cette heure. Choisissez un autre modèle ou une heure plus proche.
      </p>
    ) : null
  }
  return (
    <Failure
      title={forecast.grid ? 'Cette zone n’est pas à jour' : 'Prévisions indisponibles'}
      message={forecast.error.message}
      onRetry={forecast.retry}
    />
  )
}
