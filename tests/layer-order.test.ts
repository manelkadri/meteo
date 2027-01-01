import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arrange, familiesIn, familiesOf, moveFamily, moveLayer } from '@/frontend/domain/layer-order'
import { FAMILIES, LAYERS, STACK_ORDER, defaultLayers, type LayerId } from '@/frontend/domain/layers'
import { PRESETS } from '@/frontend/domain/presets'

const familyIds = (order: LayerId[]) => familiesIn(order).map(({ id }) => id)
const layersIn = (order: LayerId[], family: string) => familiesIn(order).find(({ id }) => id === family)?.layers

test('every layer has one family, and one only', () => {
  assert.deepEqual(Object.values(FAMILIES).flat().toSorted(), Object.keys(LAYERS).toSorted())
  assert.equal(defaultLayers().length, Object.keys(LAYERS).length)
})

test('a layer moves inside its family, and never out of it', () => {
  const up = moveLayer(STACK_ORDER, 'gusts', 0)
  assert.deepEqual(layersIn(up, 'atmosphere'), ['gusts', 'wind-particles', 'wind', 'pressure', 'freezing-level'])
  assert.deepEqual(familyIds(up), familyIds(STACK_ORDER))
  assert.equal(layersIn(moveLayer(STACK_ORDER, 'gusts', 99), 'atmosphere')?.at(-1), 'gusts')
  assert.equal(layersIn(moveLayer(STACK_ORDER, 'gusts', -3), 'atmosphere')?.[0], 'gusts')
})

test('a family moves with all its layers, in their own order', () => {
  const arranged = moveLayer(STACK_ORDER, 'clouds-low', 0)
  const moved = moveFamily(arranged, 'clouds', 0)
  assert.deepEqual(moved.slice(0, 4), ['clouds-low', 'clouds-high', 'clouds-mid', 'visibility'])
  assert.equal(moved.length, STACK_ORDER.length)
  assert.equal(new Set(moved).size, STACK_ORDER.length)
  assert.deepEqual(moveFamily(moved, 'clouds', familyIds(STACK_ORDER).indexOf('clouds')), arranged)
})

test('a saved order comes back as it was', () => {
  const chosen = moveFamily(moveLayer(STACK_ORDER, 'snow', 0), 'temperature', 0)
  assert.deepEqual(arrange(JSON.parse(JSON.stringify(chosen))), chosen)
})

test('an older or damaged order is completed, without losing a layer', () => {
  assert.deepEqual(arrange([]), STACK_ORDER)
  assert.deepEqual(arrange(['gone', 'rain', 'rain']).toSorted(), STACK_ORDER.toSorted())
  // Before the families, any layer could be anywhere.
  const mixed = arrange(['temperature', 'rain', 'wind', 'humidity', 'snow'])
  assert.equal(mixed[0], 'temperature')
  assert.deepEqual(layersIn(mixed, 'temperature'), ['temperature', 'humidity'])
  assert.deepEqual(layersIn(mixed, 'precipitation'), ['rain', 'snow'])
  assert.equal(mixed.length, STACK_ORDER.length)
})

test('the families of each suggestion are those of its layers', () => {
  const expected = {
    essential: ['atmosphere', 'clouds', 'temperature'],
    storm: ['atmosphere', 'precipitation'],
    thunder: ['storms', 'precipitation'],
    rain: ['clouds', 'precipitation'],
    mountain: ['atmosphere', 'precipitation', 'temperature'],
    seaside: ['sea', 'atmosphere', 'precipitation', 'temperature'],
    road: ['precipitation', 'clouds', 'temperature'],
    health: ['environment'],
  }
  assert.deepEqual(Object.fromEntries(PRESETS.map(({ id, layers }) => [id, familiesOf(layers)])), expected)
})
