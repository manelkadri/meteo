'use client'

import { useState } from 'react'
import { Popover } from '@base-ui/react/popover'
import clsx from 'clsx'
import { Check, ChevronsUpDown } from 'lucide-react'
import { PRESETS, presetOf } from '@/frontend/domain/presets'
import { useLanguage } from '@/frontend/language/language-context'
import { InfoTip } from '@/frontend/ui/info-tip'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Sets of layers that go well together, each shown in one click. The list of layers says which ones are on. */
export function PresetPicker() {
  const { layers } = useWorkspace()
  const { text } = useLanguage()
  const [open, setOpen] = useState(false)
  const words = text.presets
  const current = presetOf(layers.items)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="mb-2 flex h-7 w-full items-center gap-2 rounded-md bg-surface px-2.5 text-left shadow-control">
        <span className="text-ink-2">{words.label}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{current ? words.list[current.id].name : words.custom}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-ink-3" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={4} collisionPadding={8} className="z-40">
          <Popover.Popup className="w-(--anchor-width) min-w-64 rounded-lg bg-surface p-1 shadow-menu outline-none">
            <Popover.Title className="sr-only">{words.label}</Popover.Title>
            <ul>
              {PRESETS.map((preset) => {
                const { name, summary } = words.list[preset.id]
                const chosen = preset === current
                return (
                  <li key={preset.id} className="flex items-center gap-1 rounded-md pr-1.5 hover:bg-black/[0.05]">
                    <button
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        layers.showOnly(preset.layers)
                        setOpen(false)
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left"
                    >
                      <Check className={clsx('size-3.5 shrink-0 text-accent', !chosen && 'invisible')} aria-hidden />
                      <span className="min-w-0">
                        <span className="block font-medium">{name}</span>
                        <span className="block text-2xs text-ink-2">
                          {preset.layers.map((id) => text.layers[id].name).join(', ')}
                        </span>
                      </span>
                    </button>
                    <InfoTip title={name}>{summary}</InfoTip>
                  </li>
                )
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
