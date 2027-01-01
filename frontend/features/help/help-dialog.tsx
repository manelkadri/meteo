'use client'

import type { RefObject } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useLanguage } from '@/frontend/language/language-context'

const LINKS = [
  { label: 'Open-Meteo', href: 'https://open-meteo.com/' },
  { label: 'EUMETSAT', href: 'https://view.eumetsat.int/' },
  { label: 'Géoplateforme IGN', href: 'https://geoservices.ign.fr/' },
  { label: 'OpenStreetMap', href: 'https://www.openstreetmap.org/' },
  { label: 'OpenFreeMap', href: 'https://openfreemap.org/' },
  { label: 'Mapterhorn', href: 'https://mapterhorn.com/' },
  { label: 'CesiumJS', href: 'https://cesium.com/platform/cesiumjs/' },
]

interface HelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Gets the focus back: the line of the menu that opened the window is gone. */
  opener: RefObject<HTMLElement | null>
}

export function HelpDialog({ open, onOpenChange, opener }: HelpDialogProps) {
  const { text } = useLanguage()
  const words = text.help
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/25 dark:bg-black/50" />
        <Dialog.Popup
          finalFocus={opener}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[84vh] w-[600px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-window shadow-menu outline-none"
        >
          <header className="flex items-center justify-between border-b border-line py-2.5 pl-5 pr-3">
            <Dialog.Title className="text-base font-semibold">{words.title}</Dialog.Title>
            <Dialog.Close
              aria-label={words.close}
              className="grid size-7 place-items-center rounded-md text-ink-2 hover:bg-veil/5"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </header>
          <div className="space-y-5 overflow-y-auto px-5 py-4">
            {words.topics.map(({ title, paragraphs }) => (
              <section key={title}>
                <h3 className="mb-1 font-semibold">{title}</h3>
                <div className="space-y-1.5 text-ink-2">
                  {paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {LINKS.map(({ label, href }) => (
                <li key={href}>
                  <a href={href} target="_blank" rel="noreferrer" className="text-link hover:underline">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
