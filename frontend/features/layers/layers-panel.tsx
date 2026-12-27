'use client'

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import clsx from 'clsx'
import { GripVertical } from 'lucide-react'
import { useLocality } from '@/frontend/api/hooks'
import { BASEMAPS } from '@/frontend/domain/basemaps'
import { formatNumber } from '@/frontend/domain/format'
import { fieldAt, groupOf, meanOverGrid } from '@/frontend/domain/grid'
import { GLOBE_LAYER_IDS, LAYERS, WIND_HEIGHTS, isWind, variableOf, type LayerId } from '@/frontend/domain/layers'
import { modelText } from '@/frontend/domain/models'
import { SceneSettings } from '@/frontend/features/immersive/scene-settings'
import { Button } from '@/frontend/ui/button'
import { PaletteBar } from '@/frontend/ui/palette-scale'
import { PanelSection } from '@/frontend/ui/panel-section'
import { Select } from '@/frontend/ui/select'
import { Slider } from '@/frontend/ui/slider'
import { Switch } from '@/frontend/ui/switch'
import { usePrefersReducedMotion } from '@/frontend/ui/use-media-query'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { AUTO_MODEL, MODEL_CHOICES } from '@/shared/forecast'
import { ExaggerationSlider } from './exaggeration-slider'

const ROW_HEIGHT = 26

const MODEL_OPTIONS = MODEL_CHOICES.map((id) => {
  const { name, source } = modelText(id)
  return { id, name: id === AUTO_MODEL ? name : `${name} (${source})` }
})

export function LayersPanel() {
  const { mode, reset } = useWorkspace()
  return (
    <>
      <LayerList />
      <LayerSettings />
      <ModelPicker />
      {mode === '3d' && <ReliefSettings />}
      {mode === 'immersive' && <SceneSettings />}
      <BasemapPicker />
      <div className="mt-auto p-3">
        <Button onClick={reset} className="w-full">
          Tout réinitialiser
        </Button>
      </div>
    </>
  )
}

/**
 * Numbers beside the layers: those of the selected place, the same as in its analysis, or the mean of the zone
 * without a place. `source` says which.
 */
function useLayerValues() {
  const { point, pointForecast, forecast, timeline, layers } = useWorkspace()
  const locality = useLocality(point)
  const place = point && pointForecast.data
  const { index } = usePlaceHours(place?.times ?? [], place?.timeZone ?? timeline.timeZone)
  return {
    source: place ? (point.name ?? locality.data?.name ?? 'Point choisi') : 'Moyenne de la zone',
    valueOf(id: LayerId): number | null | undefined {
      const variable = variableOf(id, layers.windHeight)
      if (!variable) return null
      if (place) return place.hourly[variable]?.[index]
      const field = fieldAt(forecast.grids, variable, timeline.time)
      return field && meanOverGrid(field)
    },
  }
}

function LayerList() {
  const { layers, mode } = useWorkspace()
  const { source, valueOf } = useLayerValues()
  const [dragged, setDragged] = useState<LayerId | null>(null)

  /** The list follows the pointer, not the handle: a row that changes place in the page loses the pointer. */
  function drag(event: PointerEvent<HTMLUListElement>) {
    if (!dragged) return
    const top = event.currentTarget.getBoundingClientRect().top
    layers.moveTo(dragged, Math.floor((event.clientY - top) / ROW_HEIGHT))
  }

  if (mode === 'immersive') {
    return (
      <PanelSection title="Nuages" aside={source}>
        <ul className="-mx-1.5">
          {GLOBE_LAYER_IDS.map((id) => (
            <LayerRow key={id} id={id} value={valueOf(id)} />
          ))}
        </ul>
        <p className="mt-1.5 text-2xs text-ink-3">
          Le globe ne dessine que les nuages. Les autres couches se voient en 2D et en relief.
        </p>
      </PanelSection>
    )
  }

  return (
    <PanelSection title="Couches" aside={source}>
      <ul
        className={clsx('-mx-1.5', dragged && 'cursor-grabbing')}
        onPointerMove={drag}
        onLostPointerCapture={() => setDragged(null)}
      >
        {layers.items.map((layer, index) => (
          <LayerRow
            key={layer.id}
            id={layer.id}
            value={valueOf(layer.id)}
            handle={
              <button
                type="button"
                aria-label={`Déplacer la couche ${LAYERS[layer.id].name} (flèches haut et bas)`}
                title="Glisser pour changer l’ordre"
                onPointerDown={(event) => {
                  event.currentTarget.closest('ul')?.setPointerCapture(event.pointerId)
                  setDragged(layer.id)
                  layers.select(layer.id)
                }}
                onKeyDown={(event: KeyboardEvent) => {
                  const delta = { ArrowUp: -1, ArrowDown: 1 }[event.key]
                  if (!delta) return
                  event.preventDefault()
                  layers.moveTo(layer.id, index + delta)
                }}
                className="cursor-grab touch-none text-ink-3/60 hover:text-ink-2 active:cursor-grabbing"
              >
                <GripVertical className="size-3.5" aria-hidden />
              </button>
            }
          />
        ))}
      </ul>
    </PanelSection>
  )
}

function LayerRow({ id, value, handle }: { id: LayerId; value?: number | null; handle?: ReactNode }) {
  const { layers } = useWorkspace()
  const { name, format } = LAYERS[id]
  const visible = layers.items.some((layer) => layer.id === id && layer.visible)
  const selected = layers.selectedId === id
  return (
    <li
      className={clsx('flex items-center gap-1.5 rounded-md pr-2', handle ? 'pl-1' : 'pl-1.5', selected && 'bg-black/[0.07]')}
      style={{ height: ROW_HEIGHT }}
    >
      {handle}
      <input
        type="checkbox"
        className="checkbox"
        checked={visible}
        onChange={(event) => {
          layers.setVisible(id, event.target.checked)
          layers.select(id)
        }}
        aria-label={`Afficher la couche ${name}`}
      />
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => layers.select(id)}
        className="ml-1 flex h-full min-w-0 flex-1 items-center gap-2 text-left"
      >
        <PaletteBar palette={LAYERS[id]} className="h-3 w-5 shrink-0" />
        <span className={clsx('min-w-0 flex-1 truncate', !visible && 'text-ink-2')}>{name}</span>
        <span className="shrink-0 text-xs tabular-nums text-ink-2">{value != null && format(value)}</span>
      </button>
    </li>
  )
}

function LayerSettings() {
  const { layers, mode } = useWorkspace()
  const reducedMotion = usePrefersReducedMotion()
  const layer = layers.items.find((item) => item.id === layers.selectedId)
  if (!layer || (mode === 'immersive' && !GLOBE_LAYER_IDS.includes(layer.id))) return null
  const { name, summary } = LAYERS[layer.id]
  const { wind, setWind, windHeight, setWindHeight } = layers
  return (
    <PanelSection title={name}>
      <p className="mb-2.5 text-xs text-ink-2">{summary}</p>
      {layer.visible && <MissingData id={layer.id} />}
      <div className="space-y-2">
        {isWind(layer.id) && (
          <label className="flex items-center justify-between gap-2 text-xs text-ink-2">
            Hauteur
            <Select label="Hauteur du vent" options={WIND_HEIGHTS} value={windHeight} onChange={setWindHeight} className="text-ink" />
          </label>
        )}
        <Slider
          label="Opacité"
          min={0}
          max={1}
          step={0.05}
          value={layer.opacity}
          valueText={`${Math.round(layer.opacity * 100)} %`}
          onChange={(opacity) => layers.setOpacity(layer.id, opacity)}
          disabled={!layer.visible}
        />
        {layer.id === 'wind-particles' && (
          <>
            <Slider
              label="Vitesse"
              min={0.3}
              max={2.5}
              step={0.1}
              value={wind.speed}
              valueText={`× ${formatNumber(wind.speed, 1)}`}
              onChange={(speed) => setWind({ speed })}
              disabled={!layer.visible}
            />
            <Slider
              label="Densité"
              min={0.25}
              max={1.5}
              step={0.05}
              value={wind.density}
              valueText={`${Math.round(wind.density * 100)} %`}
              onChange={(density) => setWind({ density })}
              disabled={!layer.visible}
            />
            {reducedMotion && (
              <p className="text-2xs text-ink-3">
                Votre système demande de réduire les animations : le vent animé n’est pas dessiné. Utilisez « Vent ».
              </p>
            )}
          </>
        )}
      </div>
    </PanelSection>
  )
}

/** Why a layer that is checked shows nothing. */
function MissingData({ id }: { id: LayerId }) {
  const { layers, forecast, model, flashes } = useWorkspace()
  const variable = variableOf(id, layers.windHeight)
  let reason: string | null = null
  if (variable) {
    const grid = forecast.grids[groupOf(variable)]
    if (grid && !grid.values[variable]) reason = `Le modèle ${modelText(model).name} ne donne pas cette information. Choisissez-en un autre.`
  } else if (flashes.state === 'none') {
    reason = 'Le satellite ne voit pas les heures à venir, ni l’Amérique et l’Asie. Pour la suite, cochez « Risque d’orage ».'
  }
  return reason && <p className="mb-2.5 text-xs text-warning">{reason}</p>
}

/** Model of the map and of the analysis of a place. */
function ModelPicker() {
  const { model, setModel } = useWorkspace()
  return (
    <PanelSection title="Modèle de prévision">
      <Select label="Modèle de prévision" options={MODEL_OPTIONS} value={model} onChange={setModel} className="w-full" />
      <p className="mt-1.5 text-2xs text-ink-3">{modelText(model).origin}</p>
    </PanelSection>
  )
}

function ReliefSettings() {
  const { hillshade, setHillshade } = useWorkspace()
  return (
    <PanelSection title="Relief">
      <ExaggerationSlider />
      <Switch label="Ombrage par le soleil" checked={hillshade} onChange={setHillshade} />
    </PanelSection>
  )
}

function BasemapPicker() {
  const { basemap, setBasemap } = useWorkspace()
  return (
    <PanelSection title="Fond de carte">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Fond de carte">
        {BASEMAPS.map(({ id, name, shortName, thumb }) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-pressed={id === basemap}
            onClick={() => setBasemap(id)}
            className="flex min-w-0 flex-col rounded-md text-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local 256 px thumbnail, already optimised */}
            <img
              src={thumb}
              alt=""
              className={clsx(
                'aspect-[4/3] w-full rounded-md object-cover',
                id === basemap ? 'outline-2 outline-offset-1 outline-accent' : 'shadow-control',
              )}
            />
            <span className={clsx('mt-1 block text-2xs', id === basemap ? 'font-medium text-ink' : 'text-ink-2')}>
              {shortName}
            </span>
          </button>
        ))}
      </div>
    </PanelSection>
  )
}
