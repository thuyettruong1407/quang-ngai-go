import assert from 'node:assert/strict'
import { seasonResponse as season } from '../server/season-api.ts'

const weather = { temp: 25, code: 0, rain: 0, wind: 10, humidity: 70 }
const originalFetch = globalThis.fetch
async function request() {
  let payload
  const res = {
    statusCode: 200,
    setHeader() {},
    end(body) { payload = JSON.parse(body) },
  }
  await season({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: { days: 1, tags: [], budget: 1, sea: weather, highland: weather },
  }, res, 'test-key')
  return { status: res.statusCode, payload }
}
try {
  for (const [status, expected] of [[403, 'quyền truy cập'], [404, 'không khả dụng'], [429, 'hạn mức'], [503, 'tạm thời lỗi']]) {
    globalThis.fetch = async () => new Response('{}', { status })
    const result = await request()
    assert.equal(result.status, 502)
    assert.ok(result.payload.error.includes(`HTTP ${status}`))
    assert.ok(result.payload.error.includes(expected))
  }
  for (const [name, expected] of [['TimeoutError', '30 giây'], ['TypeError', 'Không kết nối']]) {
    globalThis.fetch = async () => { throw new DOMException('test', name) }
    assert.ok((await request()).payload.error.includes(expected))
  }
  for (const [body, expected] of [
    [{ candidates: [{}] }, 'không trả về'],
    [{ candidates: [{ content: { parts: [{ text: 'invalid' }] } }] }, 'sai định dạng'],
  ]) {
    globalThis.fetch = async () => Response.json(body)
    assert.ok((await request()).payload.error.includes(expected))
  }
  const data = { summary: 'test', days: [] }
  globalThis.fetch = async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] })
  const result = await request()
  assert.equal(result.status, 200)
  assert.deepEqual(result.payload, data)
  console.log('PASS: HTTP errors, timeout, network error, empty response, invalid JSON, success')
} finally {
  globalThis.fetch = originalFetch
}