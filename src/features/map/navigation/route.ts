export type Coord = [longitude: number, latitude: number]
export type Profile = 'driving' | 'walking' | 'cycling'
export type Voice = { distanceAlongGeometry: number; announcement: string }
export type Banner = { distanceAlongGeometry: number; primary: { text: string } }
export type Step = {
  distance: number; duration: number; name: string
  maneuver: { type: string; instruction: string; modifier?: string; location: Coord; exit?: number }
  voiceInstructions?: Voice[]; bannerInstructions?: Banner[]
}
export type Route = {
  distance: number; duration: number
  geometry: { type: 'LineString'; coordinates: Coord[] }
  legs: { steps: Step[]; distance: number; duration: number }[]
  steps: Step[]; voiceInstructions: Voice[]; bannerInstructions: Banner[]
}
export function validCoord(p: unknown): p is Coord {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90
}
export function normalize(data: unknown): Route | undefined {
  const r = data as Route | undefined
  const valid = (v: number) => Number.isFinite(v) && v >= 0
  if (!r || !valid(r.distance) || !valid(r.duration) || r.geometry?.type !== 'LineString' ||
      !Array.isArray(r.geometry.coordinates) || r.geometry.coordinates.length < 2 || !r.geometry.coordinates.every(validCoord) ||
      !Array.isArray(r.legs) || !r.legs.every(l => Array.isArray(l?.steps))) return
  const steps = r.legs.flatMap(l => l.steps)
  if (steps.length < 2 || steps.at(-1)?.maneuver?.type !== 'arrive' || !steps.every(s =>
    s && valid(s.distance) && valid(s.duration) && validCoord(s.maneuver?.location) && typeof s.maneuver.type === 'string' &&
    typeof s.maneuver.instruction === 'string' && (!s.voiceInstructions || (Array.isArray(s.voiceInstructions) &&
      s.voiceInstructions.every(v => v && valid(v.distanceAlongGeometry) && typeof v.announcement === 'string'))) &&
    (!s.bannerInstructions || (Array.isArray(s.bannerInstructions) && s.bannerInstructions.every(b => b && valid(b.distanceAlongGeometry) && typeof b.primary?.text === 'string'))))) return
  return { distance:r.distance, duration:r.duration, geometry:r.geometry, legs:r.legs, steps,
    voiceInstructions:steps.flatMap(s => s.voiceInstructions ?? []), bannerInstructions:steps.flatMap(s => s.bannerInstructions ?? []) }
}

export async function requestRoute(origin: Coord, destination: Coord, profile: Profile, signal: AbortSignal) {
  if (!validCoord(origin) || !validCoord(destination)) throw Error('Tọa độ không hợp lệ.')
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal.addEventListener('abort', cancel, {once:true})
  const timer = setTimeout(cancel, 15000)
  try {
    const response = await fetch('/api/navigation/route', { method:'POST', headers:{'Content-Type':'application/json'},
      signal:controller.signal, body:JSON.stringify({ origin, destination, profile }) })
    const data = await response.json().catch(() => null) as {error?:unknown} | null
    if (!response.ok) throw Error(typeof data?.error === 'string' ? data.error : 'Không thể tính tuyến. Hãy thử lại.')
    const route = normalize(data)
    if (!route) throw Error('Dữ liệu tuyến đường không hợp lệ.')
    return route
  } catch (e) {
    if (controller.signal.aborted) throw Error('Hết thời gian chờ tuyến đường.',{cause:e})
    if (e instanceof TypeError) throw Error('Không kết nối được máy chủ. Hãy kiểm tra mạng.',{cause:e})
    throw e
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort',cancel)
  }
}