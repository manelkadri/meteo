'use client'

import type { ReactNode } from 'react'
import { Download, Globe, Map, Moon, Mountain, PanelLeft, PanelRight, Sun } from 'lucide-react'
import type { ViewMode } from '@/frontend/domain/saved-view'
import { AlertsMenu } from '@/frontend/features/alerts/alerts-menu'
import { HelpDialog } from '@/frontend/features/help/help-dialog'
import { SearchField } from '@/frontend/features/search/search-field'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { Button, IconButton } from '@/frontend/ui/button'
import { Segmented } from '@/frontend/ui/segmented'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { APP_NAME } from '@/shared/app'
import { LanguageMenu } from './language-menu'
import { ViewsMenu } from './views-menu'

const MODES: { id: ViewMode; icon: ReactNode }[] = [
  { id: '2d', icon: <Map aria-hidden /> },
  { id: '3d', icon: <Mountain aria-hidden /> },
  { id: 'immersive', icon: <Globe aria-hidden /> },
]

interface ToolbarProps {
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

/** Actions on the whole window. What concerns a layer, the hour or a place is next to it, and only there. */
export function Toolbar({ sidebarOpen, onToggleSidebar }: ToolbarProps) {
  const { mode, changeMode, exportImage, point, analysisOpen, setAnalysisOpen } = useWorkspace()
  const { text } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const words = text.toolbar
  return (
    // On a phone, the search has a line of its own.
    <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-line bg-window px-2 max-sm:flex-wrap max-sm:gap-x-0 max-sm:px-1.5 max-sm:py-2">
      <IconButton
        label={sidebarOpen ? words.hideLayers : words.showLayers}
        icon={<PanelLeft />}
        onClick={onToggleSidebar}
      />
      <h1 className="mr-3 flex items-center gap-1.5 text-sm font-semibold max-md:sr-only">
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
        <img src="/icon.svg" alt="" className="size-4" />
        {APP_NAME}
      </h1>
      <Segmented
        label={words.view}
        segments={MODES.map(({ id, icon }) => ({ id, icon, label: text.modes[id] }))}
        value={mode}
        onChange={changeMode}
        className="shrink-0 max-[380px]:[&_button]:px-1.5 max-sm:mr-auto max-sm:[&_svg]:hidden"
      />
      <div className="flex min-w-0 flex-1 justify-end max-sm:order-last max-sm:basis-full">
        <SearchField />
      </div>
      <ViewsMenu />
      <Button variant="plain" onClick={() => void exportImage()} title={words.exportTitle} className="max-lg:px-1.5">
        <Download className="size-4" aria-hidden />
        <span className="max-lg:sr-only">{words.export}</span>
      </Button>
      <LanguageMenu />
      <IconButton
        label={theme === 'dark' ? words.lightMode : words.darkMode}
        icon={theme === 'dark' ? <Sun /> : <Moon />}
        onClick={toggleTheme}
      />
      <HelpDialog />
      <AlertsMenu />
      <IconButton
        label={analysisOpen ? words.hideAnalysis : words.showAnalysis}
        icon={<PanelRight />}
        onClick={() => setAnalysisOpen(!analysisOpen)}
        disabled={!point}
      />
    </header>
  )
}
