'use client'

import { Popover } from '@base-ui/react/popover'
import clsx from 'clsx'
import { Info } from 'lucide-react'
import { useLanguage } from '@/frontend/language/language-context'

interface InfoTipProps {
  /** What is explained. */
  title: string
  children: string
  className?: string
}

/**
 * The (i) beside a word that needs explaining. It opens under the pointer, and with a click or a tap: a tooltip alone
 * could not be read on a phone.
 */
export function InfoTip({ title, children, className }: InfoTipProps) {
  const { text } = useLanguage()
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={120}
        aria-label={text.moreAbout(title)}
        className={clsx(
          'grid size-[18px] shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:text-accent data-popup-open:text-accent',
          className,
        )}
      >
        <Info className="size-3.5" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className="w-max max-w-72 animate-appear rounded-lg bg-surface px-3 py-2.5 text-xs shadow-menu outline-none">
            <Popover.Title className="mb-0.5 font-semibold">{title}</Popover.Title>
            <Popover.Description className="text-ink-2">{children}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
