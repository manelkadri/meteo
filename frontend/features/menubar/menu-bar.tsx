'use client'

import { Menubar } from '@base-ui/react/menubar'
import { Menu, MenuCheckItem, MenuHeading, MenuItem, MenuRadioGroup, MenuSeparator } from '@/frontend/ui/menu'
import { toggleFullscreen, useFullscreen } from '@/frontend/ui/use-fullscreen'
import { SHORTCUTS } from '@/frontend/workspace/use-shortcuts'
import { useWorkspace, type AnalysisTab, type ViewMode } from '@/frontend/workspace/workspace-context'
import { BasemapItems, LayerItems } from './menu-content'

const TRIGGER = 'h-6 rounded-[5px] px-2 text-sm max-sm:px-1.5 data-popup-open:bg-black/10 hover:bg-black/5'

const VIEWS: { id: ViewMode; label: string; shortcut: string }[] = [
  { id: '2d', label: 'Carte 2D', shortcut: SHORTCUTS.flat },
  { id: '3d', label: 'Relief 3D', shortcut: SHORTCUTS.relief },
  { id: 'immersive', label: 'Globe immersif', shortcut: SHORTCUTS.immersive },
]

const ANALYSES: { id: AnalysisTab; label: string }[] = [
  { id: 'hourly', label: 'Heure par heure' },
  { id: 'vertical', label: 'Coupe verticale' },
  { id: 'models', label: 'Comparaison des modèles' },
  { id: 'environment', label: 'Environnement' },
]

export function MenuBar() {
  const workspace = useWorkspace()
  const { timeline, mode, hillshade } = workspace
  const fullscreen = useFullscreen()
  return (
    <header className="flex h-[30px] shrink-0 items-center gap-1 bg-window px-2 pt-0.5">
      <h1 className="flex items-center gap-1.5 pl-1 pr-2 text-sm font-semibold">
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
        <img src="/icon.svg" alt="" className="size-4" />
        <span className="max-sm:sr-only">MétéoGIS</span>
      </h1>
      <Menubar modal={false} className="flex min-w-0 items-center overflow-x-auto">
        <Menu trigger="Fichier" triggerClassName={TRIGGER} inMenubar>
          <MenuItem onSelect={() => void workspace.exportImage()}>Exporter la carte en PNG</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={workspace.reset}>Tout réinitialiser</MenuItem>
        </Menu>

        <Menu trigger="Carte" triggerClassName={TRIGGER} inMenubar>
          <MenuRadioGroup label="Vue" value={mode} onChange={workspace.changeMode} options={VIEWS} />
          <MenuSeparator />
          <MenuHeading>Fond de carte</MenuHeading>
          <BasemapItems />
          <MenuSeparator />
          <MenuCheckItem checked={hillshade} onChange={workspace.setHillshade} disabled={mode !== '3d'}>
            Ombrage du relief par le soleil
          </MenuCheckItem>
          <MenuItem onSelect={workspace.goHome}>Recentrer sur la France</MenuItem>
          <MenuItem onSelect={() => void toggleFullscreen()}>
            {fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
          </MenuItem>
        </Menu>

        <Menu trigger="Couches" triggerClassName={TRIGGER} inMenubar>
          <LayerItems />
        </Menu>

        <Menu trigger="Temps" triggerClassName={TRIGGER} inMenubar>
          <MenuItem onSelect={timeline.togglePlay} shortcut={SHORTCUTS.play} disabled={!timeline.ready}>
            {timeline.playing ? 'Arrêter la lecture' : 'Lire heure par heure'}
          </MenuItem>
          <MenuItem onSelect={() => timeline.step(-1)} shortcut={SHORTCUTS.previous} disabled={!timeline.ready}>
            Heure précédente
          </MenuItem>
          <MenuItem onSelect={() => timeline.step(1)} shortcut={SHORTCUTS.next} disabled={!timeline.ready}>
            Heure suivante
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={timeline.followNow} shortcut={SHORTCUTS.now} disabled={!timeline.ready}>
            Revenir à maintenant
          </MenuItem>
        </Menu>

        <Menu trigger="Analyse" triggerClassName={TRIGGER} inMenubar>
          {ANALYSES.map(({ id, label }) => (
            <MenuItem key={id} onSelect={() => workspace.openAnalysis(id)}>
              {label}
            </MenuItem>
          ))}
        </Menu>

        <Menu trigger="Aide" triggerClassName={TRIGGER} inMenubar>
          <MenuItem onSelect={() => workspace.setHelpOpen(true)}>Sources, méthodes et limites</MenuItem>
        </Menu>
      </Menubar>
    </header>
  )
}
