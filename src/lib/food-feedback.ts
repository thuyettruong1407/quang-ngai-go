const reviewKey = 'qngo:reviews:v1'
const reportKey = 'qngo:reports:v1'
export type Review = { id: string; stars: number; text: string; createdAt: string; photoId?: string }
type Reviews = Record<string, Review[]>
type Report = { eateryId: string; note: string; createdAt: string }
const object = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const date = (x: unknown) => typeof x === 'string' && Number.isFinite(Date.parse(x))
const validStars = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 5
const review = (x: unknown): x is Review => object(x) && typeof x.id === 'string' && !!x.id && validStars(x.stars) && typeof x.text === 'string' && x.text.length <= 280 && date(x.createdAt)
const report = (x: unknown): x is Report => object(x) && typeof x.eateryId === 'string' && typeof x.note === 'string' && !!x.note.trim() && x.note.length <= 280 && date(x.createdAt)

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}
export function loadReviews(): Reviews {
  const data = read(reviewKey)
  if (!object(data) || data.v !== 1 || !object(data.byEatery)) return {}
  const entries = Object.entries(data.byEatery)
  if (!entries.every(([, list]) => Array.isArray(list) && list.every(review))) return {}
  return data.byEatery as Reviews
}
export function saveReview(id: string, stars: number, text: string, photoId?: string): Review[] | null {
  if (!validStars(stars) || text.trim().length > 280) return null
  const all = loadReviews()
  const item = { id: globalThis.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, stars, text: text.trim(), createdAt: new Date().toISOString() }
  const next = [{...item,photoId}, ...(all[id] ?? [])]
  return write(reviewKey, { v: 1, byEatery: { ...all, [id]: next } }) ? next : null
}
const sessionReports = new Set<string>()
export function clearFoodFeedback() {
  localStorage.removeItem(reviewKey); localStorage.removeItem(reportKey)
  sessionReports.clear()
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith(`${reportKey}:`)) sessionStorage.removeItem(key)
  }
}
export function alreadyReported(id: string) {
  try { return sessionReports.has(id) || sessionStorage.getItem(`${reportKey}:${id}`) === '1' } catch { return sessionReports.has(id) }
}
export function saveReport(id: string, note: string) {
  if (alreadyReported(id) || !note.trim() || note.trim().length > 280) return false
  const data = read(reportKey)
  const reports = Array.isArray(data) && data.every(report) ? data : []
  if (!write(reportKey, [...reports, { eateryId: id, note: note.trim(), createdAt: new Date().toISOString() }])) return false
  sessionReports.add(id)
  try { sessionStorage.setItem(`${reportKey}:${id}`, '1') } catch { /* In-memory guard still works on this page. */ }
  return true
}
export function ratingLabel(list: Review[] = []) {
  if (!list.length) return 'Chưa có đánh giá'
  const mean = list.reduce((sum, item) => sum + item.stars, 0) / list.length
  return `${mean.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}/5 ★ · ${list.length} đánh giá`
}