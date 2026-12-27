'use client'

import dynamic from 'next/dynamic'
import { HelpDialog } from '@/frontend/features/help/help-dialog'
import { Inspector } from '@/frontend/features/inspector/inspector'
import { LayersPanel } from '@/frontend/features/layers/layers-panel'
import { MapView } from '@/frontend/features/map/map-view'
import { MenuBar } from '@/frontend/features/menubar/menu-bar'
import { TimeBar } from '@/frontend/features/timeline/time-bar'
import { Toolbar } from '@/frontend/features/toolbar/toolbar'
import { Loading } from '@/frontend/ui/feedback'
import { useMediaQuery } from '@/frontend/ui/use-media-query'
import { Sidebar } from './sidebar'
import { StatusBar } from './status-bar'
import { useShortcuts } from './use-shortcuts'
import { WorkspaceProvider, useWorkspace } from './workspace-context'

/** Cesium weighs several megabytes: it is only downloaded when the globe is opened. */
const ImmersiveView = dynamic(
  () => import('@/frontend/features/immersive/immersive-view').then((module) => module.ImmersiveView),
  {
    ssr: false,
    loading: () => (
      <div className="grid size-full place-items-center">
        <Loading>Chargement du globe</Loading>
      </div>
    ),
  },
)

export function Workspace() {
  return (
    <WorkspaceProvider>
      <Window />
    </WorkspaceProvider>
  )
}

function Window() {
  const { mode, sidebar, setSidebar, inspector, helpOpen, setHelpOpen, notice } = useWorkspace()
  const wide = useMediaQuery('(min-width: 768px)', true)
  const sidebarOpen = sidebar ?? wide
  useShortcuts()

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <MenuBar />
      <Toolbar sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebar(!sidebarOpen)} />
      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <Sidebar>
            <LayersPanel />
          </Sidebar>
        )}
        <main className="relative min-w-0 flex-1 overflow-hidden" aria-label="Carte">
          {mode === 'immersive' ? <ImmersiveView /> : <MapView />}
          {notice && (
            <p
              role="status"
              className="absolute bottom-9 left-1/2 z-20 w-max max-w-[90%] -translate-x-1/2 animate-appear rounded-lg bg-[#2c2c2e]/90 px-3 py-2 text-white shadow-float"
            >
              {notice}
            </p>
          )}
        </main>
        {inspector && <Inspector />}
      </div>
      <TimeBar />
      <StatusBar />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  )
}
