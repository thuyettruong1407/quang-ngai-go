import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const page = read('src/pages/map.tsx')
const hub = read('src/features/offline/OfflineHub.tsx')
assert.doesNotMatch(page, /OfflineMap|OfflineHub|che-do|usePlan/)
assert.match(page, /if \(!online\)/)
assert.match(page, /<MapExplorer \/>/)
assert.doesNotMatch(hub, /OfflineMap|setTab\('map'\)|onOpenMap/)
assert.match(hub, /<OfflineItinerary/)
assert.match(hub, /<SavedPlaces/)
for (const file of ['OfflineItinerary.tsx', 'SavedPlaces.tsx']) {
  assert.doesNotMatch(read(`src/features/offline/${file}`), /onOpenMap/)
}
console.log('PASS: offline map entry points removed; online map, itinerary and saved places retained')