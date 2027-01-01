'use client'

import { useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { CalendarClock, Expand, House, LoaderCircle, Minus, Plus, Satellite, Shrink } from 'lucide-react'
import { HOUR_MS } from '@/frontend/domain/satellite'
import { useLanguage } from '@/frontend/language/language-context'
import { IconButton } from '@/frontend/ui/button'
import { Failure } from '@/frontend/ui/feedback'
import { toggleFullscreen, useFullscreen } from '@/frontend/ui/use-fullscreen'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { CARD_LOST } from './use-map'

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
  const { text } = useLanguage()
  const words = text.map
  const fullscreen = useFullscreen()
  return (
    <div role="group" aria-label={words.controls} className="absolute right-3 top-3 space-y-2">
      <ControlGroup
        controls={[
          { label: words.zoomIn, icon: <Plus />, onClick: onZoomIn },
          { label: words.zoomOut, icon: <Minus />, onClick: onZoomOut },
          { label: words.home, icon: <House />, onClick: goHome },
          {
            label: fullscreen ? words.leaveFullscreen : words.enterFullscreen,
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
    // Beside the legend: it can take several lines.
    <p className="absolute bottom-0 right-0 rounded-tl-md bg-surface/80 px-2 py-0.5 text-right text-2xs text-ink-2 md:max-w-[calc(100%-15.5rem)]">
      {credits}
    </p>
  )
}

/** Says what the satellite has seen and what is only forecast. */
export function Origins() {
  const { cloudsShown, observed, flashesShown, flashes, timeline } = useWorkspace()
  const { text, formatClock } = useLanguage()
  if (!timeline.ready) return null
  const words = text.origins
  const clock = (instant: number) => formatClock(new Date(instant), timeline.timeZone)

  let clouds = words.cloudsLoading
  if (observed.state === 'none') clouds = words.cloudsForecast
  else if (observed.data) clouds = words.cloudsSeen(clock(observed.data.instant))

  let lightning = words.lightningLoading
  if (flashes.state === 'none') lightning = words.lightningNone
  else if (flashes.data) {
    const { instant, highest } = flashes.data
    const describe = highest ? words.lightningSeen : words.lightningAbsent
    lightning = describe(clock(instant - HOUR_MS), clock(instant))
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

/** Place of the error messages. */
export function MapNotice({ children }: { children: ReactNode }) {
  return <div className="absolute left-1/2 top-3 w-max max-w-80 -translate-x-1/2">{children}</div>
}

interface MapLoadingProps {
  /** Null when nothing is on its way. */
  message: string | null
  /** For a map that is already there: a short wait goes unnoticed, and does not flash a message. */
  delayed?: boolean
}

/** What the map is waiting for, in the middle of it. The map can still be moved underneath. */
export function MapLoading({ message, delayed }: MapLoadingProps) {
  if (!message) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-4">
      <p
        role="status"
        className={clsx(
          'flex animate-appear items-center gap-3 rounded-xl bg-accent px-5 py-3.5 text-base font-medium text-white shadow-menu ring-2 ring-white/80',
          delayed && '[animation-delay:600ms]',
        )}
      >
        <LoaderCircle className="size-6 shrink-0 animate-spin" aria-hidden />
        {message}
      </p>
    </div>
  )
}

/** Asks the browser for WebGL 2, and for its reason when it refuses. */
function askForWebGL2() {
  const canvas = document.createElement('canvas')
  let reason = ''
  canvas.addEventListener('webglcontextcreationerror', (event) => {
    reason = (event as WebGLContextEvent).statusMessage
  })
  const context = canvas.getContext('webgl2')
  // A page only gets a few of them: this one is given back at once.
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return { granted: context !== null, reason }
}

interface EngineFailureProps {
  title: string
  /** What to say when the browser is not to blame. */
  message: string
  error: string
}

/**
 * The map or the globe did not start, or was lost. Both need WebGL 2. A browser can refuse it for good, or only until
 * the page is loaded again when the graphics card has crashed: hence the reload.
 */
export function EngineFailure({ title, message, error }: EngineFailureProps) {
  const { text } = useLanguage()
  const [webgl] = useState(askForWebGL2)
  const reason = error === CARD_LOST ? text.failures.cardLost : error
  return (
    <Failure
      title={title}
      message={webgl.granted ? message : text.failures.webgl}
      detail={webgl.granted ? reason : webgl.reason}
      onRetry={() => window.location.reload()}
    />
  )
}

/**
 * What is wrong with the forecast, if anything. The former zone stays on screen when a new one fails: the title says
 * which case it is.
 */
export function ForecastStatus() {
  const { forecast, uncovered, model } = useWorkspace()
  const { text, describeError } = useLanguage()
  if (!forecast.error) {
    return uncovered ? (
      <p role="status" className="max-w-72 rounded-lg bg-surface/95 px-3 py-2 shadow-float">
        {text.failures.uncovered(text.models[model].name)}
      </p>
    ) : null
  }
  return (
    <Failure
      title={forecast.grid ? text.failures.zoneOutdated : text.failures.forecast}
      message={describeError(forecast.error)}
      onRetry={forecast.retry}
    />
  )
}
