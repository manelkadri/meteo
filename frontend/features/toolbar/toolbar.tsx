'use client'

import type { ReactNode } from 'react'
import { ChevronDown, Globe, Layers, Map, Mountain, PanelLeft, PanelRight, SquareStack, ChartSpline } from 'lucide-react'
import { BasemapItems, LayerItems } from '@/frontend/features/menubar/menu-content'
import { SearchField } from '@/frontend/features/search/search-field'
import { Button, IconButton } from '@/frontend/ui/button'
import { Menu } from '@/frontend/ui/menu'
import { Segmented, type Segment } from '@/frontend/ui/segmented'
import { useWorkspace, type ViewMode } from '@/frontend/workspace/workspace-context'

const VIEWS: Segment<ViewMode>[] = [
  { id: '2d', label: '2D', icon: <Map aria-hidden /> },
  { id: '3d', label: 'Relief', icon: <Mountain aria-hidden /> },
  { id: 'immersive', label: 'Globe', icon: <Globe aria-hidden /> },
]

function PopUpButton({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Menu
      triggerClassName="flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-ink-2 hover:bg-black/5 hover:text-ink data-popup-open:bg-black/10 [&_svg]:size-4"
      trigger={
        <>
          {icon}
          <span className="max-lg:sr-only">{label}</span>
          <ChevronDown className="!size-3" aria-hidden />
        </>
      }
    >
      {children}
    </Menu>
  )
}

interface ToolbarProps {
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

export function Toolbar({ sidebarOpen, onToggleSidebar }: ToolbarProps) {
  const { mode, changeMode, inspector, setInspector, openAnalysis } = useWorkspace()
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-window px-2">
      <IconButton
        label={sidebarOpen ? 'Masquer la barre latérale' : 'Afficher la barre latérale'}
        icon={<PanelLeft />}
        onClick={onToggleSidebar}
      />
      <Segmented label="Vue" segments={VIEWS} value={mode} onChange={changeMode} className="shrink-0 max-sm:[&_svg]:hidden" />
      <div className="flex items-center max-md:hidden">
        <PopUpButton label="Fond de carte" icon={<SquareStack aria-hidden />}>
          <BasemapItems />
        </PopUpButton>
        <PopUpButton label="Couches" icon={<Layers aria-hidden />}>
          <LayerItems />
        </PopUpButton>
        <Button variant="plain" onClick={() => openAnalysis('models')} title="Comparer les modèles">
          <ChartSpline className="size-4" aria-hidden />
          <span className="max-lg:sr-only">Comparer les modèles</span>
        </Button>
      </div>
      <div className="flex min-w-0 flex-1 justify-end">
        <SearchField />
      </div>
      <IconButton
        label={inspector ? 'Masquer l’analyse' : 'Afficher l’analyse'}
        icon={<PanelRight />}
        onClick={() => setInspector(!inspector)}
      />
    </div>
  )
}
