'use client'

import { Menu } from '@base-ui/react/menu'
import { Check, Earth } from 'lucide-react'
import { useLanguage } from '@/frontend/language/language-context'
import { LANGUAGES } from '@/frontend/language/languages'
import { Button } from '@/frontend/ui/button'
import { LANGUAGE_IDS } from '@/shared/language'

/** Language of the whole interface. The browser remembers it. */
export function LanguageMenu() {
  const { id, name, text, setLanguage } = useLanguage()
  return (
    <Menu.Root>
      <Menu.Trigger
        render={<Button variant="plain" className="max-lg:px-1.5" />}
        aria-label={`${text.toolbar.language} : ${name}`}
        title={text.toolbar.language}
      >
        <Earth className="size-4" aria-hidden />
        <span className="uppercase max-lg:hidden">{id}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="w-44 rounded-lg bg-window p-1 shadow-menu outline-none">
            <Menu.RadioGroup value={id} onValueChange={setLanguage}>
              {LANGUAGE_IDS.map((choice) => (
                <Menu.RadioItem
                  key={choice}
                  value={choice}
                  closeOnClick
                  lang={choice}
                  className="flex h-8 cursor-default items-center gap-2.5 rounded-md px-2 outline-none data-highlighted:bg-black/[0.06]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
                  <img src={`/flags/${choice}.svg`} alt="" className="h-3.5 w-[21px] rounded-[2px] shadow-control" />
                  {LANGUAGES[choice].name}
                  <Menu.RadioItemIndicator className="ml-auto">
                    <Check className="size-4 text-accent" aria-hidden />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
