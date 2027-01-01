import assert from 'node:assert/strict'
import { test } from 'node:test'
import { basemapFor, isBeyondIgn } from '../frontend/domain/basemaps'

test('the IGN map is replaced abroad, once zoomed in', () => {
  assert.equal(isBeyondIgn('ES', 8), true)
  assert.equal(isBeyondIgn('ES', 5), false)
  assert.equal(isBeyondIgn('FR', 12), false)
  assert.equal(basemapFor('fr', null, true), 'osm')
  assert.equal(basemapFor('fr', null, false), 'plan-ign')
})

test('a base map that someone picked abroad stays', () => {
  assert.equal(basemapFor('fr', { id: 'plan-ign', language: 'fr', beyondIgn: true }, true), 'plan-ign')
  assert.equal(basemapFor('fr', { id: 'plan-ign', language: 'fr', beyondIgn: false }, true), 'osm')
  assert.equal(basemapFor('fr', { id: 'ortho', language: 'fr', beyondIgn: false }, true), 'ortho')
})
