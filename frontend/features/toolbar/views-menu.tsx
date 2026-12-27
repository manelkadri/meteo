'use client'

import { useState, type FormEvent } from 'react'
import { Popover } from '@base-ui/react/popover'
import { Bookmark, X } from 'lucide-react'
import { MODE_NAMES, type SavedView } from '@/frontend/domain/saved-view'
import { formatMoment } from '@/frontend/domain/time'
import { Button, IconButton } from '@/frontend/ui/button'
import { useSavedViews } from '@/frontend/workspace/saved-views-store'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Saves what is on screen under a name, and finds it again. */
export function ViewsMenu() {
  const { captureView, openView, notify, point, timeline } = useWorkspace()
  const { views, save, remove } = useSavedViews()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const suggestion = point?.name ?? `Vue ${views.length + 1}`

  /** The browser can refuse to store data, in a private window for instance. */
  function store(change: () => void) {
    try {
      change()
    } catch (error) {
      console.warn('Vues enregistrées', error)
      notify('Le navigateur a refusé d’enregistrer la vue.')
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const settings = captureView()
    if (!settings) {
      notify('La carte n’est pas encore chargée.')
      return
    }
    store(() => {
      save(name.trim() || suggestion, settings)
      setName('')
    })
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={<Button variant="plain" className="max-lg:px-1.5" />}
        title="Enregistrer cette vue ou en retrouver une"
      >
        <Bookmark className="size-4" aria-hidden />
        <span className="max-lg:sr-only">Vues</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} className="z-50">
          <Popover.Popup className="w-72 max-w-[94vw] rounded-lg bg-window shadow-menu outline-none">
            <form onSubmit={handleSubmit} className="p-3">
              <Popover.Title className="text-xs font-semibold text-ink-2">Enregistrer cette vue</Popover.Title>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  aria-label="Nom de la vue"
                  placeholder={suggestion}
                  maxLength={60}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-7 min-w-0 flex-1 rounded-md bg-surface px-2 shadow-control outline-none placeholder:text-ink-3 focus:ring-3 focus:ring-accent/35"
                />
                <Button type="submit" variant="primary">
                  Enregistrer
                </Button>
              </div>
              <p className="mt-2 text-2xs text-ink-3">
                Zone, couches, modèle, lieu et heure sont gardés dans ce navigateur, nulle part ailleurs.
              </p>
            </form>
            {views.length > 0 && (
              <ul aria-label="Vues enregistrées" className="max-h-72 overflow-y-auto border-t border-line p-1">
                {views.map((view) => (
                  <ViewRow
                    key={view.id}
                    view={view}
                    timeZone={timeline.timeZone}
                    onOpen={() => {
                      openView(view)
                      setOpen(false)
                    }}
                    onRemove={() => store(() => remove(view.id))}
                  />
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

interface ViewRowProps {
  view: SavedView
  timeZone: string
  onOpen: () => void
  onRemove: () => void
}

function ViewRow({ view: { name, mode, instant }, timeZone, onOpen, onRemove }: ViewRowProps) {
  return (
    <li className="flex items-center gap-1 rounded-md pr-1 hover:bg-black/[0.05]">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-md px-2 py-1 text-left">
        <span className="block truncate">{name}</span>
        <span className="block truncate text-xs text-ink-2">
          {MODE_NAMES[mode]}, {instant === null ? 'à l’heure actuelle' : formatMoment(instant, timeZone)}
        </span>
      </button>
      <IconButton label={`Supprimer la vue ${name}`} icon={<X />} onClick={onRemove} />
    </li>
  )
}
