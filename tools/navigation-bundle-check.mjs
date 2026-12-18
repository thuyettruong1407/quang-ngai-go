import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { EventEmitter } from 'node:events'

test('deployed navigation entry starts without source files and serves all profiles', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'navigation-bundle-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const entry = join(directory, 'route.mjs')
  await copyFile(new URL('../api/navigation/route.js', import.meta.url), entry)
  const { default: handler, navigation } = await import(pathToFileURL(entry).href)
  async function invoke(method, body, token) {
    const res = new EventEmitter()
    res.writeHead = (status, headers) => { res.status = status; res.headers = headers }
    res.end = value => { res.body = JSON.parse(value) }
    const req = { method, body, headers: { 'content-type': 'application/json' }, socket: { remoteAddress: 'bundle-test' } }
    if (token === undefined) await handler(req, res)
    else await navigation(req, res, token)
    return res
  }
  assert.equal((await invoke('GET')).status, 405)
  assert.equal((await invoke('POST', {})).status, 400)
  const origin = [108.804, 15.12], destination = [108.81, 15.125]
  t.mock.method(globalThis, 'fetch', async url => {
    const request = new URL(url)
    assert.match(request.pathname, /\/mapbox\/(driving|walking|cycling)\//)
    return Response.json({ code: 'Ok', routes: [{
      distance: 800, duration: 600,
      geometry: { type: 'LineString', coordinates: [origin, destination] },
      legs: [{ steps: [
        { distance: 800, duration: 600, maneuver: { type: 'depart', instruction: 'Đi thẳng', location: origin } },
        { distance: 0, duration: 0, maneuver: { type: 'arrive', instruction: 'Đã đến nơi', location: destination } },
      ] }],
    }] })
  })
  for (const profile of ['driving', 'walking', 'cycling']) {
    const response = await invoke('POST', { origin, destination, profile }, 'test-token')
    assert.equal(response.status, 200)
    assert.equal(response.headers['Cache-Control'], 'private, no-store')
    assert.equal(response.body.steps.length, 2)
    assert.deepEqual(response.body.geometry.coordinates, [origin, destination])
  }
})