'use client'

import dynamic from 'next/dynamic'
import { Inspector } from '@/frontend/features/inspector/inspector'
import { LayersPanel } from '@/frontend/features/layers/layers-panel'
import { MapView } from '@/frontend/features/map/map-view'
import { MapLoading } from '@/frontend/features/map/overlays'
import { TimeBar } from '@/frontend/features/timeline/time-bar'
import { Toolbar } from '@/frontend/features/toolbar/toolbar'
import { LanguageProvider, useLanguage } from '@/frontend/language/language-context'
import { ThemeProvider } from '@/frontend/theme/theme-context'
import { useMediaQuery } from '@/frontend/ui/use-media-query'
import type { LanguageId } from '@/shared/language'
import type { Theme } from '@/shared/theme'
import { Sidebar } from './sidebar'
import { StatusBar } from './status-bar'
import { WorkspaceProvider, useWorkspace } from './workspace-context'

/** Cesium weighs several megabytes: it is only downloaded when the globe is opened. */
const ImmersiveView = dynamic(
  () => import('@/frontend/features/immersive/immersive-view').then((module) => module.ImmersiveView),
  {
    ssr: false,
    loading: () => <GlobeLoading />,
  },
)

function GlobeLoading() {
  const { text } = useLanguage()
  return <MapLoading message={text.loading.globe} />
}

export function Workspace({ language, theme }: { language: LanguageId; theme: Theme }) {
  return (
    <ThemeProvider initial={theme}>
      <LanguageProvider initial={language}>
        <WorkspaceProvider>
          <Window />
        </WorkspaceProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}

function Window() {
  const { mode, sidebar, setSidebar, point, analysisOpen, notice } = useWorkspace()
  const { text } = useLanguage()
  const wide = useMediaQuery('(min-width: 768px)', true)
  const sidebarOpen = sidebar ?? wide

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Toolbar sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebar(!sidebarOpen)} />
      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <Sidebar>
            <LayersPanel />
          </Sidebar>
        )}
        <main className="relative min-w-0 flex-1 overflow-hidden" aria-label={text.map.main}>
          {mode === 'immersive' ? <ImmersiveView /> : <MapView />}
          {notice && (
            <p
              role="status"
              className="absolute bottom-9 left-1/2 z-20 w-max max-w-[90%] -translate-x-1/2 animate-appear rounded-lg bg-[#2c2c2e]/90 dark:bg-[#50515a] px-3 py-2 text-white shadow-float"
            >
              {notice}
            </p>
          )}
        </main>
        {point && analysisOpen && <Inspector point={point} />}
      </div>
      <TimeBar />
      <StatusBar />
    </div>
  )
}
