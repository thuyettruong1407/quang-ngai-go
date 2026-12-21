import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { featureFilter } from 'mapbox-gl/dist/style-spec/index.es.js'
import { excludeSeaLabel, installMarineLabels } from '../src/features/map/marine-labels.ts'

test('Mapbox evaluates exclusions with absent, legacy and complex expression filters', () => {
  const filters = [undefined, null, ['==', 'class', 'sea'],
    ['all', ['in', 'class', 'sea', 'ocean'], ['!has', 'hidden']],
    ['all', ['==', ['get', 'class'], 'sea'], ['>=', ['coalesce', ['get', 'rank'], 0], 0]]]
  for (const original of filters) {
    const saved = JSON.stringify(original)
    const compiled = featureFilter(excludeSeaLabel(original))
    const evaluate = properties => compiled.filter({ zoom: 3 }, { type: 1, properties: { class: 'sea', ...properties } })
    for (const field of ['name', 'name_en', 'name_vi']) {
      assert.equal(evaluate({ name: 'Other', [field]: 'South China Sea' }), false)
    }
    assert.equal(evaluate({ name: 'Biển Đông' }), true)
    assert.equal(evaluate({}), true)
    if (original) assert.equal(evaluate({ class: 'lake' }), false)
    assert.equal(JSON.stringify(original), saved)
  }
})

class FakeMap extends EventEmitter {
  layers = []
  updates = []
  features = []
  queries = 0
  isStyleLoaded() { return true }
  getStyle() { return { layers: this.layers } }
  getFilter(id) { return this.layers.find(layer => layer.id === id).filter }
  setFilter(id, filter) { this.layers.find(layer => layer.id === id).filter = filter; this.updates.push(id) }
  queryRenderedFeatures() { this.queries++; return this.features }
}
const layers = () => [
  { id: 'marine-label', type: 'symbol', layout: { 'text-field': ['format', ['get', 'name'], {}] } },
  { id: 'water-label', type: 'symbol', filter: null, layout: { 'text-field': null } },
  { id: 'other-label', type: 'symbol', 'source-layer': 'natural_label', layout: { 'text-field': '{name}' } },
  { id: 'ocean-label', type: 'symbol' },
  { id: 'water-fill', type: 'fill' },
  { id: 'vn-archipelagos-island-labels', type: 'symbol', layout: { 'text-field': ['get', 'name'] } },
]

test('style reloads are idempotent, preserve text/data layers and clean up listeners', () => {
  const map = new FakeMap()
  map.layers = layers()
  const text = structuredClone(map.layers.map(layer => layer.layout))
  const dispose = installMarineLabels(map)
  assert.deepEqual(map.updates, ['marine-label', 'water-label', 'ocean-label'])
  assert.deepEqual(map.layers.map(layer => layer.layout), text)
  map.emit('style.load')
  assert.equal(map.updates.length, 3)
  for (const mode of ['flat', 'terrain', 'traffic']) {
    map.layers = layers()
    map.emit('style.load', { mode })
    assert.equal(map.listenerCount('idle'), 1)
    map.emit('idle')
  }
  assert.equal(map.updates.length, 12)
  assert.equal(map.queries, 3)
  map.emit('move'); map.emit('zoom'); map.emit('idle')
  assert.equal(map.queries, 3)
  map.emit('style.load')
  dispose()
  assert.equal(map.listenerCount('style.load'), 0)
  assert.equal(map.listenerCount('idle'), 0)
})

test('remaining symbol features print ids and all symbol text fields', t => {
  const map = new FakeMap()
  map.layers = layers()
  map.features = [{ layer: { id: 'other-label', type: 'symbol' }, properties: { name_en: 'South China Sea' } }]
  const warn = t.mock.method(console, 'warn', () => {})
  const table = t.mock.method(console, 'table', () => {})
  const dispose = installMarineLabels(map)
  map.emit('idle')
  assert.equal(warn.mock.callCount(), 1)
  assert.deepEqual(warn.mock.calls[0].arguments[1], ['other-label'])
  const rows = table.mock.calls[0].arguments[0]
  assert.equal(rows.length, 5)
  assert.equal(rows.find(row => row.id === 'water-label')['text-field'], 'null')
  dispose()
})