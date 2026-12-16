import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Load the pure TS modules without adding a test framework or changing browser imports.
const asModule = source => `data:text/javascript;base64,${Buffer.from(ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })).toString('base64')}`
const lunarUrl = asModule(readFileSync(new URL('../src/lib/vietnamese-lunar.ts', import.meta.url), 'utf8'))
const dataUrl = asModule(readFileSync(new URL('../src/data/festivals.ts', import.meta.url), 'utf8'))
const source = readFileSync(new URL('../src/lib/festivals.ts', import.meta.url), 'utf8')
const { lunarToSolar } = await import(lunarUrl)
const { getUpcomingFestivals, mergeFestivals, parseSpecialFestival, cachedFestivals, vietnamDate } = await import(asModule(source.replace('../data/festivals', dataUrl).replace('./vietnamese-lunar', lunarUrl)))
const ref = day => new Date(`${day}T12:00:00+07:00`)
for (const [year, tet] of [[2023, '2023-01-22'], [2024, '2024-02-10'], [2025, '2025-01-29'], [2026, '2026-02-17'], [2027, '2027-02-06'], [2028, '2028-01-26']]) assert.equal(lunarToSolar(1, 1, year), tet)
assert.equal(lunarToSolar(10, 3, 2026), '2026-04-26')
assert.equal(lunarToSolar(15, 8, 2026), '2026-09-25')
assert.equal(lunarToSolar(1, 12, 2025), '2026-01-19')
assert.equal(vietnamDate(new Date('2026-12-31T17:00:00Z')), '2027-01-01')
const find = (day, id) => getUpcomingFestivals(ref(day)).find(e => e.id === id)
const localDay = lunarToSolar(16, 3, 2026)
assert.equal(find(localDay, 'ly-son').status, 'ongoing')
assert.equal(find(localDay, 'ly-son').daysRemaining, 0)
const shifted = offset => new Date(Date.parse(localDay + 'T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10)
assert.equal(find(shifted(1), 'ly-son').startDate, lunarToSolar(16, 3, 2027))
assert.equal(find(shifted(-30), 'ly-son').status, 'upcoming')
assert.equal(find(shifted(-31), 'ly-son').status, 'future')
assert.ok(getUpcomingFestivals(ref('2027-01-01')).every(e => e.location.includes('Quảng Ngãi')))
assert.equal(find('2027-01-01', 'tet'), undefined)
assert.throws(() => getUpcomingFestivals(new Date('invalid')), RangeError)
const special = { id: 'local', name: 'Sự kiện', location: 'Lý Sơn · Quảng Ngãi', startDate: '2026-12-30', endDate: '2027-01-02', visible: true }
assert.ok(parseSpecialFestival(special))
assert.equal(parseSpecialFestival({ ...special, startDate: '2026-02-30' }), null)
assert.equal(parseSpecialFestival({ ...special, endDate: '2026-01-01' }), null)
assert.equal(mergeFestivals([], [special], ref('2027-01-01'))[0].status, 'ongoing')
assert.equal(mergeFestivals([], [{ ...special, visible: false }], ref('2027-01-01')).length, 0)
assert.equal(mergeFestivals([], [special], ref('2027-01-03')).length, 0)
assert.equal(mergeFestivals([], [{ ...special, location: 'Hà Nội' }], ref('2027-01-01')).length, 0)
assert.equal(mergeFestivals([], [{ ...special, location: 'Quang Ngai' }], ref('2027-01-01')).length, 1)
let stored = null, writes = 0
globalThis.localStorage = { getItem: () => stored, setItem: (_key, value) => { stored = value; writes++ } }
cachedFestivals(ref('2026-12-31')); cachedFestivals(ref('2026-12-31'))
assert.equal(writes, 1)
cachedFestivals(ref('2027-01-01')); assert.equal(writes, 2)
stored = 'broken'; assert.equal(cachedFestivals(ref('2027-01-01')).length, 1)
globalThis.localStorage = { getItem() { throw Error('denied') }, setItem() { throw Error('denied') } }
assert.equal(cachedFestivals(ref('2027-01-01')).length, 1)
for (let year = 2023; year <= 2035; year++) for (let month = 1; month <= 12; month++) {
  const day = `${year}-${String(month).padStart(2, '0')}-20`
  const events = getUpcomingFestivals(ref(day))
  assert.equal(events.length, 1)
  assert.ok(events.every((e, i) => e.endDate >= day && e.daysRemaining >= 0 && (!i || events[i - 1].daysRemaining <= e.daysRemaining)))
}
console.log('Festival checks passed: lunar dates, leap years, UTC+7, rollover, multi-day status, sorting, dynamic events and cache.')