'use client'

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import clsx from 'clsx'
import { GripVertical } from 'lucide-react'
import { useAirForecast, useLocality } from '@/frontend/api/hooks'
import { BASEMAPS } from '@/frontend/domain/basemaps'
import { fieldAt, groupOf, meanOverGrid, valuesOf } from '@/frontend/domain/grid'
import { GLOBE_LAYER_IDS, LAYERS, WIND_HEIGHTS, isWind, layersIn, variableOf, type LayerId } from '@/frontend/domain/layers'
import { MODEL_SOURCES } from '@/frontend/domain/models'
import { isSymbol, positionIn, symbolSize } from '@/frontend/domain/palette'
import { FRANCE } from '@/frontend/domain/countries'
import { coversHour } from '@/frontend/domain/vigilance'
import { SceneSettings } from '@/frontend/features/immersive/scene-settings'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { Button } from '@/frontend/ui/button'
import { InfoTip } from '@/frontend/ui/info-tip'
import { PaletteBar } from '@/frontend/ui/palette-scale'
import { PanelSection } from '@/frontend/ui/panel-section'
import { Select } from '@/frontend/ui/select'
import { Slider } from '@/frontend/ui/slider'
import { Switch } from '@/frontend/ui/switch'
import { usePrefersReducedMotion } from '@/frontend/ui/use-media-query'
import { usePlaceHours } from '@/frontend/workspace/use-place-hours'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { AUTO_MODEL, MODEL_CHOICES } from '@/shared/forecast'
import { pollenLevel } from '@/shared/pollen'
import { ExaggerationSlider } from './exaggeration-slider'
import { PresetPicker } from './preset-picker'

const ROW_HEIGHT = 26

export function LayersPanel() {
  const { mode, reset } = useWorkspace()
  const { text } = useLanguage()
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
          {text.panel.reset}
        </Button>
      </div>
    </>
  )
}

const NO_HOURS: string[] = []

/**
 * Values beside the layers: those of the selected place, the same as in its analysis, or the mean of the zone
 * without a place. `source` says which.
 */
function useLayerValues() {
  const { point, pointForecast, forecast, timeline, layers, warnings } = useWorkspace()
  const { text, formatLayerValue } = useLanguage()
  const locality = useLocality(point)
  const air = useAirForecast(point).data
  const place = point && pointForecast.data
  const { index } = usePlaceHours(place?.times ?? NO_HOURS, place?.timeZone ?? timeline.timeZone)
  const { index: airIndex } = usePlaceHours(air?.times ?? NO_HOURS, air?.timeZone ?? timeline.timeZone)

  function valueOf(id: LayerId): number | null | undefined {
    const variable = variableOf(id, layers.windHeight)
    if (!variable) return null
    if (place) {
      if (variable === 'pollen_level') return air && pollenLevel(air.hourly, airIndex)
      if (variable === 'european_aqi' || variable === 'uv_index') return air?.hourly[variable]?.[airIndex]
      return place.hourly[variable]?.[index]
    }
    const field = fieldAt(forecast.grids, variable, timeline.time)
    return field && meanOverGrid(field)
  }

  return {
    source: place ? (point.name ?? locality.data?.name ?? text.panel.chosenPlace) : text.panel.zoneMean,
    writtenOf(id: LayerId): string | null {
      if (id === 'vigilance') {
        if (!place || !warnings.place) return null
        const { current, knowledge } = warnings.place
        if (current.length > 0) return text.alerts.levels[current[0].level]
        return knowledge === 'known' ? text.alerts.noneShort : null
      }
      const value = valueOf(id)
      return value == null ? null : formatLayerValue(id, value)
    },
  }
}

function LayerList() {
  const { layers, mode } = useWorkspace()
  const { text } = useLanguage()
  const { source, writtenOf } = useLayerValues()
  const [dragged, setDragged] = useState<LayerId | null>(null)

  /** The list follows the pointer, not the handle: a row that changes place in the page loses the pointer. */
  function drag(event: PointerEvent<HTMLUListElement>) {
    if (!dragged) return
    const top = event.currentTarget.getBoundingClientRect().top
    layers.moveTo(dragged, Math.floor((event.clientY - top) / ROW_HEIGHT))
  }

  if (mode === 'immersive') {
    return (
      <PanelSection title={text.panel.clouds} aside={source}>
        <ul className="-mx-1.5">
          {GLOBE_LAYER_IDS.map((id) => (
            <LayerRow key={id} id={id} value={writtenOf(id)} />
          ))}
        </ul>
        <p className="mt-1.5 text-2xs text-ink-3">{text.panel.globeOnlyClouds}</p>
      </PanelSection>
    )
  }

  return (
    <PanelSection title={text.panel.layers} info={text.panel.layersInfo} aside={source}>
      <PresetPicker />
      <ul
        className={clsx('-mx-1.5', dragged && 'cursor-grabbing')}
        onPointerMove={drag}
        onLostPointerCapture={() => setDragged(null)}
      >
        {layers.items.map((layer, index) => (
          <LayerRow
            key={layer.id}
            id={layer.id}
            value={writtenOf(layer.id)}
            handle={
              <button
                type="button"
                aria-label={text.panel.move(text.layers[layer.id].name)}
                title={text.panel.moveHint}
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

function LayerRow({ id, value, handle }: { id: LayerId; value: string | null; handle?: ReactNode }) {
  const { layers } = useWorkspace()
  const { text } = useLanguage()
  const { theme } = useTheme()
  const { name, summary } = text.layers[id]
  const visible = layers.items.some((layer) => layer.id === id && layer.visible)
  const selected = layers.selectedId === id
  return (
    <li
      className={clsx('flex items-center gap-1.5 rounded-md pr-1', handle ? 'pl-1' : 'pl-1.5', selected && 'bg-veil/[0.07]')}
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
        aria-label={text.panel.show(name)}
      />
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => layers.select(id)}
        className="ml-1 flex h-full min-w-0 flex-1 items-center gap-2 text-left"
      >
        <PaletteBar palette={layersIn(theme)[id]} className="h-3 w-5 shrink-0" />
        <span className={clsx('min-w-0 flex-1 truncate', !visible && 'text-ink-2')}>{name}</span>
        <span className="shrink-0 text-xs tabular-nums text-ink-2">{value}</span>
      </button>
      <InfoTip title={name}>{summary}</InfoTip>
    </li>
  )
}

function LayerSettings() {
  const { layers, mode } = useWorkspace()
  const { text, formatNumber, formatShare } = useLanguage()
  const reducedMotion = usePrefersReducedMotion()
  const layer = layers.items.find((item) => item.id === layers.selectedId)
  if (!layer || (mode === 'immersive' && !GLOBE_LAYER_IDS.includes(layer.id))) return null
  const { wind, setWind, windHeight, setWindHeight } = layers
  const words = text.panel
  return (
    <PanelSection title={text.layers[layer.id].name}>
      {layer.visible && <MissingData id={layer.id} />}
      <div className="space-y-2">
        {isWind(layer.id) && (
          <label className="flex items-center justify-between gap-2 text-xs text-ink-2">
            {words.height}
            <Select
              label={words.windHeight}
              options={WIND_HEIGHTS.map((id) => ({ id, name: text.windHeights[id] }))}
              value={windHeight}
              onChange={setWindHeight}
              className="text-ink"
            />
          </label>
        )}
        <Slider
          label={words.opacity}
          min={0}
          max={1}
          step={0.05}
          value={layer.opacity}
          valueText={formatShare(layer.opacity)}
          onChange={(opacity) => layers.setOpacity(layer.id, opacity)}
          disabled={!layer.visible}
        />
        {layer.id === 'wind-particles' && (
          <>
            <Slider
              label={words.speed}
              min={0.3}
              max={2.5}
              step={0.1}
              value={wind.speed}
              valueText={`× ${formatNumber(wind.speed, 1)}`}
              onChange={(speed) => setWind({ speed })}
              disabled={!layer.visible}
            />
            <Slider
              label={words.density}
              min={0.25}
              max={1.5}
              step={0.05}
              value={wind.density}
              valueText={formatShare(wind.density)}
              onChange={(density) => setWind({ density })}
              disabled={!layer.visible}
            />
            {reducedMotion && <p className="text-2xs text-ink-3">{words.reducedMotion(text.layers.wind.name)}</p>}
          </>
        )}
      </div>
    </PanelSection>
  )
}

/** Why a layer that is checked shows nothing. */
function MissingData({ id }: { id: LayerId }) {
  const reason = useMissingData(id)
  return reason && <p className="mb-2.5 text-xs text-warning">{reason}</p>
}

function useMissingData(id: LayerId): string | null {
  const { layers, forecast, timeline, model, flashes, warnings, alertLevels } = useWorkspace()
  const { text } = useLanguage()
  const words = text.panel
  if (id === 'vigilance') {
    const { vigilance, country, knowledge } = warnings
    if (alertLevels.length > 0 || knowledge === 'loading') return null
    if (knowledge === 'failed') return text.failures.warnings
    const late = country?.code === FRANCE && vigilance && !coversHour(vigilance, timeline.instant)
    return late ? words.noBulletin : words.noZone
  }
  const variable = variableOf(id, layers.windHeight)
  if (!variable) return flashes.state === 'none' ? words.noLightning(text.layers['storm-risk'].name) : null

  const shown = fieldAt(forecast.grids, variable, timeline.time)
  if (!shown) return null
  if (!shown.field) return words.notGiven(text.models[model].name)
  const values = valuesOf(shown)
  // Beyond the last hour of a weather model, the map says so itself.
  if (values.length === 0) return groupOf(variable) === 'environment' ? words.noAir : null
  const { drawing, domain } = LAYERS[id]
  const empty = isSymbol(drawing) && values.every((value) => symbolSize(drawing, positionIn(domain, value)) === 0)
  return empty ? words.nothingHere : null
}

/** Model of the map and of the analysis of a place. */
function ModelPicker() {
  const { model, setModel } = useWorkspace()
  const { text } = useLanguage()
  const options = MODEL_CHOICES.map((id) => {
    const { name } = text.models[id]
    return { id, name: id === AUTO_MODEL ? name : `${name} (${MODEL_SOURCES[id]})` }
  })
  return (
    <PanelSection title={text.panel.model} info={text.panel.modelInfo}>
      <Select label={text.panel.model} options={options} value={model} onChange={setModel} className="w-full" />
      <p className="mt-1.5 text-2xs text-ink-3">{text.models[model].origin}</p>
    </PanelSection>
  )
}

function ReliefSettings() {
  const { hillshade, setHillshade } = useWorkspace()
  const { text } = useLanguage()
  return (
    <PanelSection title={text.panel.relief}>
      <ExaggerationSlider />
      <Switch label={text.panel.hillshade} checked={hillshade} onChange={setHillshade} />
    </PanelSection>
  )
}

function BasemapPicker() {
  const { basemap, setBasemap } = useWorkspace()
  const { text } = useLanguage()
  return (
    <PanelSection title={text.panel.basemap}>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={text.panel.basemap}>
        {BASEMAPS.map(({ id, thumb, drawn }) => (
          <button
            key={id}
            type="button"
            aria-label={text.basemaps[id].name}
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
                // As on the map.
                drawn && 'dark:hue-rotate-180 dark:invert-[0.85] dark:saturate-50',
                id === basemap ? 'outline-2 outline-offset-1 outline-link' : 'shadow-control',
              )}
            />
            <span className={clsx('mt-1 block text-2xs', id === basemap ? 'font-medium text-ink' : 'text-ink-2')}>
              {text.basemaps[id].short}
            </span>
          </button>
        ))}
      </div>
    </PanelSection>
  )
}
