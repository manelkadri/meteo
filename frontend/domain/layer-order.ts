import { FAMILIES, LAYERS, STACK_ORDER, type FamilyId, type LayerId } from './layers'

/**
 * Order of the layers, in the list and on the map: what is higher in the list covers what is lower. A family is a run
 * of layers that follow each other, so the order of the layers says everything, the order of the families included.
 */

/** A family as it is in the list: its layers in the order that was chosen. */
export interface Family {
  id: FamilyId
  layers: LayerId[]
}

export const isFamily = (id: string): id is FamilyId => Object.hasOwn(FAMILIES, id)
export const isLayer = (id: string): id is LayerId => Object.hasOwn(LAYERS, id)

const FAMILY_OF = new Map<LayerId, FamilyId>(
  Object.entries(FAMILIES).flatMap(([family, layers]) => layers.map((id) => [id, family as FamilyId] as const)),
)

/** Families of some layers, each one once. */
export const familiesOf = (ids: readonly LayerId[]): FamilyId[] => [...new Set(ids.map((id) => FAMILY_OF.get(id)!))]

/** The families in the order of the list: the place of each one is that of its first layer. */
export function familiesIn(order: readonly LayerId[]): Family[] {
  return familiesOf(order).map((id) => ({ id, layers: order.filter((layer) => FAMILY_OF.get(layer) === id) }))
}

const flatten = (families: Family[]) => families.flatMap(({ layers }) => layers)

/**
 * An order that was saved, made complete. It can be older than a layer: each missing one is added just above the one
 * that it usually covers. It can also be older than the families: their layers are brought together.
 */
export function arrange(saved: readonly string[]): LayerId[] {
  const order = [...new Set(saved.filter(isLayer))]
  for (const id of STACK_ORDER.toReversed()) {
    if (order.includes(id)) continue
    const place = order.indexOf(STACK_ORDER[STACK_ORDER.indexOf(id) + 1])
    order.splice(place < 0 ? order.length : place, 0, id)
  }
  return flatten(familiesIn(order))
}

/** Puts an item at a place of a list. Beyond the ends, it stops at the last place. */
function put<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  next.splice(Math.max(0, Math.min(list.length - 1, to)), 0, ...next.splice(from, 1))
  return next
}

/** Moves a layer to a place inside its family. */
export function moveLayer(order: readonly LayerId[], id: LayerId, place: number): LayerId[] {
  return flatten(
    familiesIn(order).map((family) =>
      family.layers.includes(id) ? { ...family, layers: put(family.layers, family.layers.indexOf(id), place) } : family,
    ),
  )
}

/** Moves a family among the others, with all its layers. */
export function moveFamily(order: readonly LayerId[], id: FamilyId, place: number): LayerId[] {
  const families = familiesIn(order)
  return flatten(put(families, families.findIndex((family) => family.id === id), place))
}
