'use client'

import { useRef, useState } from 'react'
import { Menu } from '@base-ui/react/menu'
import { CircleHelp, Download, Ellipsis, Moon, Sun } from 'lucide-react'
import { HelpDialog } from '@/frontend/features/help/help-dialog'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { IconButton } from '@/frontend/ui/button'
import { MENU_LINE, MenuPopup } from '@/frontend/ui/menu'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** What is used now and then: it does not need a place of its own in the bar. */
export function MoreMenu() {
  const { exportImage } = useWorkspace()
  const { text } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const [helpOpen, setHelpOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const words = text.toolbar
  return (
    <>
      <Menu.Root>
        <Menu.Trigger ref={trigger} render={<IconButton label={words.more} icon={<Ellipsis aria-hidden />} />} />
        <MenuPopup className="min-w-52">
          <Menu.Item className={MENU_LINE} onClick={() => void exportImage()}>
            <Download aria-hidden />
            {words.export}
          </Menu.Item>
          <Menu.Item className={MENU_LINE} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
            {theme === 'dark' ? words.lightMode : words.darkMode}
          </Menu.Item>
          <Menu.Item className={MENU_LINE} onClick={() => setHelpOpen(true)}>
            <CircleHelp aria-hidden />
            {text.help.button}
          </Menu.Item>
        </MenuPopup>
      </Menu.Root>
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} opener={trigger} />
    </>
  )
}
