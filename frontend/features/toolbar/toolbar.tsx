'use client'

import { Download, Globe, Map, Mountain, PanelLeft, PanelRight } from 'lucide-react'
import { MODE_NAMES, type ViewMode } from '@/frontend/domain/saved-view'
import { HelpDialog } from '@/frontend/features/help/help-dialog'
import { SearchField } from '@/frontend/features/search/search-field'
import { Button, IconButton } from '@/frontend/ui/button'
import { Segmented, type Segment } from '@/frontend/ui/segmented'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { ViewsMenu } from './views-menu'

const MODES: Segment<ViewMode>[] = [
  { id: '2d', label: MODE_NAMES['2d'], icon: <Map aria-hidden /> },
  { id: '3d', label: MODE_NAMES['3d'], icon: <Mountain aria-hidden /> },
  { id: 'immersive', label: MODE_NAMES.immersive, icon: <Globe aria-hidden /> },
]

interface ToolbarProps {
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

/** Actions on the whole window. What concerns a layer, the hour or a place is next to it, and only there. */
export function Toolbar({ sidebarOpen, onToggleSidebar }: ToolbarProps) {
  const { mode, changeMode, exportImage, point, analysisOpen, setAnalysisOpen } = useWorkspace()
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-window px-2">
      <IconButton
        label={sidebarOpen ? 'Masquer les couches' : 'Afficher les couches'}
        icon={<PanelLeft />}
        onClick={onToggleSidebar}
      />
      <h1 className="mr-3 flex items-center gap-1.5 text-sm font-semibold max-md:sr-only">
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
        <img src="/icon.svg" alt="" className="size-4" />
        MétéoGIS
      </h1>
      <Segmented
        label="Vue"
        segments={MODES}
        value={mode}
        onChange={changeMode}
        className="shrink-0 max-sm:[&_svg]:hidden"
      />
      <div className="flex min-w-0 flex-1 justify-end">
        <SearchField />
      </div>
      <ViewsMenu />
      <Button variant="plain" onClick={() => void exportImage()} title="Enregistrer la carte en image" className="max-lg:px-1.5">
        <Download className="size-4" aria-hidden />
        <span className="max-lg:sr-only">Exporter</span>
      </Button>
      <HelpDialog />
      <IconButton
        label={analysisOpen ? 'Masquer l’analyse du lieu' : 'Afficher l’analyse du lieu'}
        icon={<PanelRight />}
        onClick={() => setAnalysisOpen(!analysisOpen)}
        disabled={!point}
      />
    </header>
  )
}
