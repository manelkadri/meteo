'use client'

import type { CSSProperties } from 'react'
import { ChevronDown, ChevronUp, Eye, EyeOff, Pause, Play } from 'lucide-react'
import { BASEMAPS, type BasemapId, type ViewMode } from '@/lib/weather/basemaps'
import { LAYERS, type LayerId, type LayerState, type WindAnimationState } from '@/lib/weather/catalog'
import type { GridMeta } from '@/lib/weather/grid'
import { layerGradient, layerHasAlpha } from '@/lib/weather/palette'
import type { ImmersionSettings } from '@/lib/weather/immersion'
import { fmt } from '@/lib/weather/time'
import { ImmersiveControls } from './immersive-controls'
import { cn } from '@/lib/utils'

interface LayersPanelProps {
  layers: LayerState[]
  stats: Partial<Record<LayerId, string>>
  basemap: BasemapId
  onBasemap: (id: BasemapId) => void
  onToggle: (id: LayerId) => void
  onOpacity: (id: LayerId, opacity: number) => void
  onMove: (id: LayerId, direction: -1 | 1) => void
  gridMeta: GridMeta | null
  windAnim: WindAnimationState
  onWindAnimChange: (patch: Partial<WindAnimationState>) => void
  viewMode: ViewMode
  immersion: ImmersionSettings
  onImmersionChange: (patch: Partial<ImmersionSettings>) => void
  exaggeration: number
  onExaggerationChange: (value: number) => void
}

const ALPHA_BACKDROP =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.12) 0 3px, rgba(255,255,255,0.03) 3px 6px), #22323c'

function swatchStyle(id: LayerId): CSSProperties {
  const def = LAYERS[id]
  const gradient = layerGradient(def)
  return layerHasAlpha(def) ? { backgroundImage: `${gradient}, ${ALPHA_BACKDROP}` } : { backgroundImage: gradient }
}

export function LayersPanel({
  layers,
  stats,
  basemap,
  onBasemap,
  onToggle,
  onOpacity,
  onMove,
  gridMeta,
  windAnim,
  onWindAnimChange,
  viewMode,
  immersion,
  onImmersionChange,
  exaggeration,
  onExaggerationChange,
}: LayersPanelProps) {
  const activeCount = layers.filter((l) => l.visible).length
  const spacing = gridMeta ? Math.max(gridMeta.stepLon, gridMeta.stepLat) : null

  return (
    <aside
      aria-label="Fonds de carte et couches météo"
      className={cn(
        'hidden w-[300px] shrink-0 flex-col border-r border-hairline bg-panel md:flex',
        viewMode === 'immersive' && 'mc-scroll overflow-y-auto',
      )}
    >
      {viewMode === 'immersive' && (
        <ImmersiveControls
          immersion={immersion}
          onImmersionChange={onImmersionChange}
          exaggeration={exaggeration}
          onExaggeration={onExaggerationChange}
        />
      )}
      <div className="flex items-center justify-between px-3.5 pb-1.5 pt-3">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Fond de carte</h2>
        <span className="font-mono text-[10px] text-muted-foreground/70">F01</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5 px-3.5" role="group" aria-label="Choix du fond de carte">
        {BASEMAPS.map((item) => {
          const active = item.id === basemap
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onBasemap(item.id)}
              aria-pressed={active}
              className={cn(
                'group flex flex-col gap-1 rounded-md border p-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal',
                active
                  ? 'border-signal/80 bg-signal/10'
                  : 'border-hairline bg-raised/40 hover:border-border hover:bg-raised',
              )}
            >
              <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element -- vignette locale 256 px, images non optimisées */}
                <img
                  src={item.thumb}
                  alt=""
                  width={256}
                  height={256}
                  loading="lazy"
                  className={cn(
                    'size-full object-cover transition-transform duration-300 group-hover:scale-105',
                    active ? 'saturate-100' : 'saturate-[0.75]',
                  )}
                />
                {active && (
                  <span className="absolute right-1 top-1 size-1.5 rounded-full bg-signal shadow-[0_0_0_2px_rgba(10,17,22,0.7)]" />
                )}
              </span>
              <span className="flex flex-col px-0.5 pb-0.5">
                <span
                  className={cn(
                    'min-h-[25px] text-[10.5px] font-medium leading-[1.2]',
                    active ? 'text-foreground' : 'text-foreground/75',
                  )}
                >
                  {item.name}
                </span>
                <span className="truncate font-mono text-[9px] leading-tight text-muted-foreground">{item.hint}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-hairline px-3.5 pb-1 pt-2.5">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Couches météo</h2>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {activeCount} / {layers.length} actives
        </span>
      </div>
      <p className="px-3.5 pb-1.5 text-[11px] leading-snug text-muted-foreground">
        Le haut de la pile s’affiche au-dessus.
      </p>

      <ol
        className={cn(
          'mc-scroll space-y-1 px-3.5 pb-2',
          viewMode === 'immersive' ? 'overflow-visible' : 'flex-1 overflow-y-auto',
        )}
      >
        {layers.map((layer, index) => {
          const def = LAYERS[layer.id]
          const stat = stats[layer.id]
          const fill = `${Math.round(layer.opacity * 100)}%`
          return (
            <li
              key={layer.id}
              className={cn(
                'rounded-md border transition-colors',
                layer.visible ? 'border-border bg-raised/60' : 'border-hairline/70 bg-raised/20',
              )}
            >
              <div className="flex items-center gap-2 py-1.5 pl-2 pr-1.5">
                <button
                  type="button"
                  onClick={() => onToggle(layer.id)}
                  aria-pressed={layer.visible}
                  aria-label={`${layer.visible ? 'Masquer' : 'Afficher'} la couche ${def.name}`}
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-[5px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                    layer.visible
                      ? 'border-signal/50 bg-signal/15 text-signal'
                      : 'border-hairline text-muted-foreground hover:border-border hover:text-foreground',
                  )}
                >
                  {layer.visible ? (
                    <Eye className="size-3.5" aria-hidden />
                  ) : (
                    <EyeOff className="size-3.5" aria-hidden />
                  )}
                </button>
                <span
                  aria-hidden
                  className="size-5 shrink-0 rounded-[4px] border border-black/50 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                  style={swatchStyle(layer.id)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={cn(
                        'truncate text-[13px] font-medium leading-tight',
                        layer.visible ? 'text-foreground' : 'text-foreground/60',
                      )}
                    >
                      {def.name}
                    </p>
                    {stat && (
                      <span className="shrink-0 font-mono text-[9.5px] leading-tight text-muted-foreground">
                        {stat}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10px] leading-tight text-muted-foreground/85">
                    {def.caption}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col">
                  <button
                    type="button"
                    onClick={() => onMove(layer.id, -1)}
                    disabled={index === 0}
                    aria-label={`Monter la couche ${def.name}`}
                    className="grid h-4 w-5 place-items-center rounded-[3px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-signal disabled:opacity-20 disabled:hover:bg-transparent"
                  >
                    <ChevronUp className="size-3" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(layer.id, 1)}
                    disabled={index === layers.length - 1}
                    aria-label={`Descendre la couche ${def.name}`}
                    className="grid h-4 w-5 place-items-center rounded-[3px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-signal disabled:opacity-20 disabled:hover:bg-transparent"
                  >
                    <ChevronDown className="size-3" aria-hidden />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 pb-1.5 pl-[46px] pr-2.5">
                <label
                  htmlFor={`opacity-${layer.id}`}
                  className="shrink-0 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground"
                >
                  Opacité
                </label>
                <input
                  id={`opacity-${layer.id}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={layer.opacity}
                  disabled={!layer.visible}
                  onChange={(event) => onOpacity(layer.id, Number(event.target.value))}
                  aria-valuetext={`${Math.round(layer.opacity * 100)} %`}
                  className="mc-range mc-range--sm min-w-0 flex-1"
                  style={{ '--fill': fill } as CSSProperties}
                />
                <span className="w-8 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                  {fill}
                </span>
              </div>

              {layer.id === 'wind-particles' && layer.visible && (
                <div className="space-y-1.5 border-t border-hairline/70 px-2.5 pb-2 pt-1.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onWindAnimChange({ playing: !windAnim.playing })}
                      aria-pressed={windAnim.playing}
                      aria-label={windAnim.playing ? 'Mettre en pause l’animation du vent' : 'Lire l’animation du vent'}
                      className="grid size-6 shrink-0 place-items-center rounded-[4px] border border-signal/50 bg-signal/15 text-signal transition-colors hover:bg-signal/25 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal"
                    >
                      {windAnim.playing ? (
                        <Pause className="size-3" aria-hidden />
                      ) : (
                        <Play className="ml-0.5 size-3" aria-hidden />
                      )}
                    </button>
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                      Animation
                    </span>
                    <span className="ml-auto font-mono text-[9.5px] text-muted-foreground">
                      {windAnim.playing ? 'Lecture' : 'Pause'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="wind-anim-speed"
                      className="w-[42px] shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground"
                    >
                      Vitesse
                    </label>
                    <input
                      id="wind-anim-speed"
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.1}
                      value={windAnim.speed}
                      onChange={(event) => onWindAnimChange({ speed: Number(event.target.value) })}
                      aria-valuetext={`×${windAnim.speed.toFixed(1)}`}
                      className="mc-range mc-range--sm min-w-0 flex-1"
                      style={{ '--fill': `${((windAnim.speed - 0.3) / 2.2) * 100}%` } as CSSProperties}
                    />
                    <span className="w-8 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                      ×{windAnim.speed.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="wind-anim-density"
                      className="w-[42px] shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground"
                    >
                      Densité
                    </label>
                    <input
                      id="wind-anim-density"
                      type="range"
                      min={0.25}
                      max={1.5}
                      step={0.05}
                      value={windAnim.density}
                      onChange={(event) => onWindAnimChange({ density: Number(event.target.value) })}
                      aria-valuetext={`${Math.round(windAnim.density * 100)} %`}
                      className="mc-range mc-range--sm min-w-0 flex-1"
                      style={{ '--fill': `${((windAnim.density - 0.25) / 1.25) * 100}%` } as CSSProperties}
                    />
                    <span className="w-8 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                      {Math.round(windAnim.density * 100)} %
                    </span>
                  </div>
                  <p className="font-mono text-[9px] leading-snug text-muted-foreground/80">
                    Couleur = vitesse du vent en km/h.
                  </p>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <div className="shrink-0 border-t border-hairline px-3.5 py-2 font-mono text-[9.5px] leading-snug text-muted-foreground">
        <p>France métropolitaine · {gridMeta ? gridMeta.bandLabel : 'grille adaptative'}</p>
        <p>
          {gridMeta
            ? `Grille ${gridMeta.cols} × ${gridMeta.rows} · maille ≈ ${fmt(spacing, 2)}°`
            : 'Grille adaptative au zoom'}
        </p>
        <p>Interpolation bilinéaire · Open-Meteo best match</p>
      </div>
    </aside>
  )
}
