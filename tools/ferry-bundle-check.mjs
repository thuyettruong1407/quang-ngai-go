// Reproduce Vercel's JS-only Function: no server/src TypeScript files in its directory.
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const tmp = await mkdtemp(join(tmpdir(), 'ferry-vercel-'))
const previousFetch = globalThis.fetch
const previousVercel = process.env.VERCEL
try {
  await mkdir(join(tmp, 'api'))
  await copyFile(join(root, 'api', 'ferry-schedule.js'), join(tmp, 'api', 'ferry-schedule.js'))
  await symlink(join(root, 'node_modules'), join(tmp, 'node_modules'), 'junction')
  await writeFile(join(tmp, 'package.json'), '{"type":"module"}')
  // Runtime Cache must not prevent the handler starting when running on Vercel.
  process.env.VERCEL = '1'
  const { default: handler } = await import(pathToFileURL(join(tmp, 'api', 'ferry-schedule.js')).href)
  assert.equal(typeof handler, 'function')
  globalThis.fetch = async () => { throw Error('Source offline') }
  const request = { method: 'GET', url: '/api/ferry-schedule', headers: {} }
  const response = { statusCode: 200, headers: {}, setHeader(name, value) { this.headers[name.toLowerCase()] = value }, end(body) { this.body = body } }
  await handler(request, response)
  assert.equal(response.statusCode, 200)
  assert.match(response.headers['content-type'], /application\/json/)
  const board = JSON.parse(response.body)
  assert.match(board.day, /^\d{4}-\d\d-\d\d$/)
  assert.equal(board.sourceType, 'standard')
  assert.equal(board.schedules.length, 11)
  assert.ok(board.routes.length > 0)
  const denied = { ...response, headers: {}, body: '', setHeader: response.setHeader, end: response.end }
  await handler({ ...request, url: '/api/ferry-schedule?refresh=1' }, denied)
  assert.equal(denied.statusCode, 401)
  console.log('PASS isolated Vercel JS entry imports without server/*.ts and returns JSON fallback/401')
} finally {
  globalThis.fetch = previousFetch
  if (previousVercel === undefined) delete process.env.VERCEL
  else process.env.VERCEL = previousVercel
  await rm(tmp, { recursive: true, force: true })
}