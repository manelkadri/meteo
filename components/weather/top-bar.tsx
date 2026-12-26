'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Activity,
  Check,
  ChevronDown,
  FileDown,
  Globe2,
  Info,
  Layers,
  LineChart,
  Map as MapIcon,
  Mountain,
  RotateCcw,
  Sun,
} from 'lucide-react'
import { BASEMAPS, type BasemapId, type ViewMode } from '@/lib/weather/basemaps'
import { LAYERS, type LayerId, type LayerState } from '@/lib/weather/catalog'
import { layerGradient, layerHasAlpha } from '@/lib/weather/palette'
import type { AnalysisTab } from '@/lib/weather/point'
import { SearchBox, type PlaceSelection } from './search-box'
import { cn } from '@/lib/utils'

type MenuId = 'fichier' | 'carte' | 'couches' | 'analyse' | 'aide'

const MENUS: { id: MenuId; label: string }[] = [
  { id: 'fichier', label: 'Fichier' },
  { id: 'carte', label: 'Carte' },
  { id: 'couches', label: 'Couches' },
  { id: 'analyse', label: 'Analyse' },
  { id: 'aide', label: 'Aide' },
]

const ITEM_CLASS =
  'flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[12.5px] text-foreground/90 outline-none transition-colors hover:bg-accent focus-visible:bg-accent'

const SECTION_LABEL_CLASS =
  'px-2.5 pb-1 pt-1.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground/80'

const ALPHA_BACKDROP =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.12) 0 3px, rgba(255,255,255,0.03) 3px 6px), #22323c'

interface TopBarProps {
  layers: LayerState[]
  basemap: BasemapId
  viewMode: ViewMode
  exaggeration: number
  hillshade: boolean
  hasPoint: boolean
  onBasemap: (id: BasemapId) => void
  onViewMode: (mode: ViewMode) => void
  onExaggeration: (value: number) => void
  onHillshade: (value: boolean) => void
  onToggleLayer: (id: LayerId) => void
  onSelectPlace: (place: PlaceSelection) => void
  onSelectAnalysis: (tab: AnalysisTab) => void
  onResetView: () => void
  onExportImage: () => void
  onOpenHelp: () => void
}

export function TopBar({
  layers,
  basemap,
  viewMode,
  exaggeration,
  hillshade,
  hasPoint,
  onBasemap,
  onViewMode,
  onExaggeration,
  onHillshade,
  onToggleLayer,
  onSelectPlace,
  onSelectAnalysis,
  onResetView,
  onExportImage,
  onOpenHelp,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!openMenu) return
    function handlePointerDown(event: PointerEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpenMenu(null)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  function closeMenu() {
    setOpenMenu(null)
  }

  function renderMenu(id: MenuId): ReactNode {
    if (id === 'fichier') {
      return (
        <div role="menu" aria-label="Fichier" className="w-[262px]">
          <button
            type="button"
            role="menuitem"
            className={ITEM_CLASS}
            onClick={() => {
              onExportImage()
              closeMenu()
            }}
          >
            <FileDown className="size-3.5 text-signal/85" aria-hidden />
            <span className="flex-1">Exporter la carte en image PNG</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={ITEM_CLASS}
            onClick={() => {
              onResetView()
              closeMenu()
            }}
          >
            <RotateCcw className="size-3.5 text-muted-foreground" aria-hidden />
            <span className="flex-1">Réinitialiser la vue</span>
          </button>
          <div className="my-1 h-px bg-hairline" />
          <p className="px-2.5 pb-1.5 text-[11px] leading-snug text-muted-foreground">
            L’image reprend la carte, les couches actives, l’heure choisie et le relief en cours.
          </p>
        </div>
      )
    }

    if (id === 'carte') {
      return (
        <div role="menu" aria-label="Carte" className="w-[266px]">
          <p className={SECTION_LABEL_CLASS}>Fond de carte</p>
          {BASEMAPS.map((item) => {
            const active = basemap === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className={ITEM_CLASS}
                onClick={() => {
                  onBasemap(item.id)
                  closeMenu()
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- vignette locale 256 px, images non optimisées */}
                <img
                  src={item.thumb}
                  alt=""
                  width={36}
                  height={28}
                  className="h-7 w-9 shrink-0 rounded-[3px] border border-black/50 object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] leading-tight">{item.name}</span>
                  <span className="block truncate font-mono text-[9px] leading-tight text-muted-foreground">
                    {item.hint}
                  </span>
                </span>
                {active && <Check className="size-3.5 shrink-0 text-signal" aria-hidden />}
              </button>
            )
          })}

          <div className="my-1 h-px bg-hairline" />
          <p className={SECTION_LABEL_CLASS}>Affichage</p>
          {(
            [
              { id: '2d' as ViewMode, label: 'Carte 2D', icon: <MapIcon className="size-3.5 text-muted-foreground" aria-hidden /> },
              { id: '3d' as ViewMode, label: 'Relief 3D', icon: <Mountain className="size-3.5 text-muted-foreground" aria-hidden /> },
              {
                id: 'immersive' as ViewMode,
                label: 'Vue immersive (Cesium)',
                icon: <Globe2 className="size-3.5 text-muted-foreground" aria-hidden />,
              },
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className={ITEM_CLASS}
                onClick={() => {
                  onViewMode(mode.id)
                  closeMenu()
                }}
              >
                {mode.icon}
                <span className="flex-1">{mode.label}</span>
                {active && <Check className="size-3.5 shrink-0 text-signal" aria-hidden />}
              </button>
            )
          })}

          {viewMode !== '2d' ? (
            <>
              <div className="px-2.5 pb-1 pt-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="menu-exaggeration" className="text-[12px] text-foreground/85">
                    Exagération verticale
                  </label>
                  <span className="font-mono text-[10px] tabular-nums text-signal">×{exaggeration.toFixed(2)}</span>
                </div>
                <input
                  id="menu-exaggeration"
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.25}
                  value={exaggeration}
                  onChange={(event) => onExaggeration(Number(event.target.value))}
                  className="mc-range mc-range--sm mt-1"
                  style={{ '--fill': `${((exaggeration - 0.5) / 4.5) * 100}%` } as CSSProperties}
                />
                <p className="font-mono text-[9px] text-muted-foreground/75">×0,5 aplati · ×1 réel · ×5 accentué</p>
              </div>
              {viewMode === '3d' && (
                <>
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={hillshade}
                    className={ITEM_CLASS}
                    onClick={() => onHillshade(!hillshade)}
                  >
                    <Sun className="size-3.5 text-signal/85" aria-hidden />
                    <span className="flex-1">Ombrage par le soleil</span>
                    <span
                      className={cn(
                        'grid size-4 shrink-0 place-items-center rounded-[3px] border',
                        hillshade ? 'border-signal bg-signal text-signal-ink' : 'border-border',
                      )}
                    >
                      {hillshade && <Check className="size-3" aria-hidden />}
                    </span>
                  </button>
                  <p className="px-2.5 pb-1.5 font-mono text-[9px] leading-relaxed text-muted-foreground/75">
                    Lumière calculée à l’heure choisie (SunCalc).
                  </p>
                </>
              )}
              {viewMode === 'immersive' && (
                <p className="px-2.5 pb-1.5 font-mono text-[9px] leading-relaxed text-muted-foreground/75">
                  Soleil, lune, clair de lune et rotation : panneau de gauche. Le réglage d’exagération est partagé avec
                  le relief 3D.
                </p>
              )}
            </>
          ) : (
            <p className="px-2.5 pb-1.5 pt-1 text-[11px] leading-snug text-muted-foreground">
              Le relief, l’ombrage solaire et la vue immersive s’activent depuis ce menu.
            </p>
          )}
        </div>
      )
    }

    if (id === 'couches') {
      return (
        <div role="menu" aria-label="Couches" className="w-[272px]">
          <p className={SECTION_LABEL_CLASS}>Afficher / masquer</p>
          {layers.map((layer) => {
            const def = LAYERS[layer.id]
            const gradient = layerGradient(def)
            return (
              <button
                key={layer.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={layer.visible}
                className={ITEM_CLASS}
                onClick={() => onToggleLayer(layer.id)}
              >
                <span
                  aria-hidden
                  className="size-4 shrink-0 rounded-[3px] border border-black/50"
                  style={
                    layerHasAlpha(def)
                      ? { backgroundImage: `${gradient}, ${ALPHA_BACKDROP}` }
                      : { backgroundImage: gradient }
                  }
                />
                <span className="min-w-0 flex-1 truncate">{def.name}</span>
                <span className="shrink-0 font-mono text-[9px] text-muted-foreground">{def.caption}</span>
                <span
                  className={cn(
                    'grid size-4 shrink-0 place-items-center rounded-[3px] border',
                    layer.visible ? 'border-signal bg-signal text-signal-ink' : 'border-border',
                  )}
                >
                  {layer.visible && <Check className="size-3" aria-hidden />}
                </span>
              </button>
            )
          })}
          <div className="my-1 h-px bg-hairline" />
          <p className="px-2.5 pb-1.5 text-[11px] leading-snug text-muted-foreground">
            Ordre d’empilement, opacité et légende : panneau de gauche et carte.
          </p>
        </div>
      )
    }

    if (id === 'analyse') {
      const items: { tab: AnalysisTab; label: string; icon: ReactNode }[] = [
        { tab: 'hourly', label: 'Graphique heure par heure', icon: <LineChart className="size-3.5 text-signal/85" aria-hidden /> },
        { tab: 'vertical', label: 'Coupe verticale par altitude', icon: <Layers className="size-3.5 text-signal/85" aria-hidden /> },
        { tab: 'models', label: 'Comparaison des modèles', icon: <Activity className="size-3.5 text-signal/85" aria-hidden /> },
        { tab: 'environment', label: 'Tableau de bord environnemental', icon: <Sun className="size-3.5 text-signal/85" aria-hidden /> },
      ]
      return (
        <div role="menu" aria-label="Analyse" className="w-[262px]">
          <p className={SECTION_LABEL_CLASS}>Au point sélectionné</p>
          {items.map((item) => (
            <button
              key={item.tab}
              type="button"
              role="menuitem"
              className={ITEM_CLASS}
              onClick={() => {
                onSelectAnalysis(item.tab)
                closeMenu()
              }}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
            </button>
          ))}
          <div className="my-1 h-px bg-hairline" />
          <p className="px-2.5 pb-1.5 text-[11px] leading-snug text-muted-foreground">
            {hasPoint
              ? 'Le panneau d’analyse est ouvert à droite de la carte.'
              : 'Cliquez d’abord un point sur la carte pour l’analyser.'}
          </p>
        </div>
      )
    }

    return (
      <div role="menu" aria-label="Aide" className="w-[248px]">
        <button
          type="button"
          role="menuitem"
          className={ITEM_CLASS}
          onClick={() => {
            onOpenHelp()
            closeMenu()
          }}
        >
          <Info className="size-3.5 text-signal/85" aria-hidden />
          <span className="flex-1">Sources, légende & crédits</span>
        </button>
        <div className="my-1 h-px bg-hairline" />
        <p className="px-2.5 pb-1.5 text-[11px] leading-snug text-muted-foreground">
          Projet open source, données ouvertes. Attribution obligatoire sur la carte.
        </p>
      </div>
    )
  }

  return (
    <header className="relative z-40 flex h-[52px] shrink-0 items-center gap-3 border-b border-hairline bg-chassis px-3">
      <div className="flex shrink-0 items-center gap-2.5">
        <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
          <rect x="1" y="1" width="30" height="30" rx="7" className="fill-panel stroke-signal/45" strokeWidth="1" />
          <path d="M6 21c4-5 7.5-5 11-2s7 3 9-2" fill="none" className="stroke-signal" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M6 26c4-4 7.5-4 11-1.5s7 2 9-2"
            fill="none"
            className="stroke-signal/50"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M7 14.5c3.5-3.5 6.5-3.5 9.5-1s6 2.5 9-2"
            fill="none"
            className="stroke-foreground/80"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="16" cy="7.5" r="2.1" className="fill-signal" />
        </svg>
        <div className="leading-none">
          <p className="text-[14.5px] font-semibold tracking-tight text-foreground">MétéoGIS</p>
          <p className="mt-1 hidden font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground lg:block">
            France métropolitaine
          </p>
        </div>
      </div>

      <nav ref={navRef} aria-label="Menus principaux" className="flex items-center gap-0.5">
        {MENUS.map((menu) => {
          const open = openMenu === menu.id
          return (
            <div key={menu.id} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpenMenu(open ? null : menu.id)}
                className={cn(
                  'flex h-8 items-center gap-1 rounded-md px-2.5 text-[12.5px] font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:outline-signal',
                  open ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
              >
                {menu.label}
                <ChevronDown
                  className={cn('size-3 transition-transform', open && 'rotate-180')}
                  aria-hidden
                />
              </button>
              {open && (
                <div className="mc-enter absolute left-0 top-[calc(100%+8px)] z-50 rounded-lg border border-hairline bg-popover p-1.5 shadow-2xl">
                  {renderMenu(menu.id)}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2.5">
        <SearchBox onSelect={onSelectPlace} />
        <div className="hidden shrink-0 items-center gap-2 rounded-full border border-hairline bg-panel px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground lg:flex">
          <span className="relative flex size-1.5" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-signal" />
          </span>
          Open-Meteo · best match
        </div>
      </div>
    </header>
  )
}
