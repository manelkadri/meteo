'use client'

import { useState, type PointerEvent, type ReactNode } from 'react'
import clsx from 'clsx'
import {
  ChevronRight,
  Cloud,
  CloudRain,
  GripVertical,
  Leaf,
  Thermometer,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Family } from '@/frontend/domain/layer-order'
import { GLOBE_LAYER_IDS, layersIn, type FamilyId, type LayerId } from '@/frontend/domain/layers'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { InfoTip } from '@/frontend/ui/info-tip'
import { PaletteBar } from '@/frontend/ui/palette-scale'
import { PanelSection } from '@/frontend/ui/panel-section'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { PresetPicker } from './preset-picker'
import { useLayerValues } from './use-layer-values'

const ROW_HEIGHT = 26

const ICONS: Record<FamilyId, LucideIcon> = {
  atmosphere: Wind,
  sea: Waves,
  storms: Zap,
  environment: Leaf,
  clouds: Cloud,
  precipitation: CloudRain,
  temperature: Thermometer,
}

/** The layers by family. The list and the map are in the same order: what is higher covers what is lower. */
export function LayerList() {
  const { layers, mode } = useWorkspace()
  const { text } = useLanguage()
  const { source, writtenOf } = useLayerValues()
  const [dragged, setDragged] = useState<FamilyId | null>(null)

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

  /** Families have different heights: the dragged one passes a neighbour when the pointer is beyond its middle. */
  function drag(event: PointerEvent<HTMLUListElement>) {
    if (!dragged) return
    const rows = [...event.currentTarget.children]
    const middleOf = (place: number) => {
      const { top, height } = rows[place].getBoundingClientRect()
      return top + height / 2
    }
    const from = layers.families.findIndex(({ id }) => id === dragged)
    let place = from
    while (place > 0 && event.clientY < middleOf(place - 1)) place--
    while (place < rows.length - 1 && event.clientY > middleOf(place + 1)) place++
    if (place !== from) layers.moveFamily(dragged, place)
  }

  return (
    <PanelSection title={text.panel.layers} info={text.panel.layersInfo} aside={source}>
      <PresetPicker />
      <ul
        className={clsx('-mx-1.5', dragged && 'cursor-grabbing')}
        onPointerMove={drag}
        onLostPointerCapture={() => setDragged(null)}
      >
        {layers.families.map((family, place) => (
          <FamilyItem
            key={family.id}
            family={family}
            valueOf={writtenOf}
            dragged={dragged === family.id}
            handle={
              <Handle
                label={text.panel.moveFamily(text.panel.families[family.id])}
                onGrab={() => setDragged(family.id)}
                onStep={(step) => layers.moveFamily(family.id, place + step)}
              />
            }
          />
        ))}
      </ul>
    </PanelSection>
  )
}

interface FamilyItemProps {
  family: Family
  valueOf: (id: LayerId) => string | null
  /** Folded while it moves: it passes the others faster, and takes its layers along. */
  dragged: boolean
  handle: ReactNode
}

function FamilyItem({ family: { id, layers: ids }, valueOf, dragged, handle }: FamilyItemProps) {
  const { layers } = useWorkspace()
  const { text } = useLanguage()
  const [draggedLayer, setDraggedLayer] = useState<LayerId | null>(null)
  const open = layers.openFamilies.includes(id) && !dragged
  const shown = layers.items.filter((layer) => layer.visible && ids.includes(layer.id)).length
  const Icon = ICONS[id]
  const content = `layers-${id}`

  /** The list follows the pointer, not the handle: a row that changes place in the page loses the pointer. */
  function drag(event: PointerEvent<HTMLUListElement>) {
    if (!draggedLayer) return
    const top = event.currentTarget.getBoundingClientRect().top
    layers.moveLayer(draggedLayer, Math.floor((event.clientY - top) / ROW_HEIGHT))
  }

  return (
    <li className={clsx('rounded-md', dragged && 'bg-veil/[0.07]')}>
      <div className="flex h-7 items-center gap-1.5 pl-1">
        {handle}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={content}
          onClick={() => layers.toggleFamily(id)}
          className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-0.5 pr-1.5 text-left hover:bg-veil/[0.05]"
        >
          <Icon className={clsx('size-4 shrink-0', shown > 0 ? 'text-link' : 'text-ink-3')} aria-hidden />
          <span className="min-w-0 flex-1 truncate font-medium">{text.panel.families[id]}</span>
          <span className="sr-only">{text.panel.shownOf(shown, ids.length)}</span>
          <span
            aria-hidden
            className={clsx(
              'shrink-0 rounded-full px-1.5 text-2xs tabular-nums',
              shown > 0 ? 'bg-accent-soft font-medium text-link' : 'text-ink-3',
            )}
          >
            {shown}/{ids.length}
          </span>
          <ChevronRight
            className={clsx('size-3.5 shrink-0 text-ink-3 transition-transform', open && 'rotate-90')}
            aria-hidden
          />
        </button>
      </div>
      <div
        id={content}
        inert={!open}
        className={clsx('grid transition-[grid-template-rows] duration-200', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      >
        <ul
          className={clsx('min-h-0 overflow-hidden', draggedLayer && 'cursor-grabbing')}
          onPointerMove={drag}
          onLostPointerCapture={() => setDraggedLayer(null)}
        >
          {ids.map((layer, place) => (
            <LayerRow
              key={layer}
              id={layer}
              value={valueOf(layer)}
              handle={
                <Handle
                  label={text.panel.move(text.layers[layer].name)}
                  onGrab={() => {
                    setDraggedLayer(layer)
                    layers.select(layer)
                  }}
                  onStep={(step) => layers.moveLayer(layer, place + step)}
                />
              }
            />
          ))}
        </ul>
      </div>
    </li>
  )
}

interface HandleProps {
  label: string
  onGrab: () => void
  /** One place up (-1) or down (1), with the arrows of the keyboard. */
  onStep: (step: number) => void
}

/** Moves a layer or a family. The list around it receives the pointer until it is released. */
function Handle({ label, onGrab, onStep }: HandleProps) {
  const { text } = useLanguage()
  return (
    <button
      type="button"
      aria-label={label}
      title={text.panel.moveHint}
      onPointerDown={(event) => {
        event.currentTarget.closest('ul')?.setPointerCapture(event.pointerId)
        onGrab()
      }}
      onKeyDown={(event) => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
        if (!step) return
        event.preventDefault()
        onStep(step)
      }}
      className="cursor-grab touch-none text-ink-3/60 hover:text-ink-2 active:cursor-grabbing"
    >
      <GripVertical className="size-3.5" aria-hidden />
    </button>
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
      className={clsx(
        'relative flex items-center gap-1.5 rounded-md pr-1',
        handle ? 'pl-2.5' : 'pl-1.5',
        selected && 'bg-veil/[0.07]',
      )}
      style={{ height: ROW_HEIGHT }}
    >
      {layers.turnedOn?.ids.includes(id) && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-point-out rounded-md bg-accent/25 motion-reduce:animate-none"
        />
      )}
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
