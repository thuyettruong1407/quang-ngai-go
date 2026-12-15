import { useEffect, useState } from 'react'
import { directions, type Crossing, type FerryResponse } from './port-types'

type Failure = { kind: 'http' | 'format' | 'invalid' | 'network' | 'timeout'; status?: number }
type State = { day: string; loading: boolean; board?: FerryResponse; failure?: Failure }
class ScheduleError extends Error {
  failure: Failure
  constructor(failure: Failure) { super(failure.kind); this.failure = failure }
}
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max
const time = (v: unknown) => text(v, 40) && (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) || v === 'Chưa công bố')
function crossing(v: unknown): v is Crossing {
  return object(v) && time(v.departureTime) && time(v.arrivalTime) &&
    text(v.vesselName) && text(v.ticketPrice) && text(v.status) &&
    ['duration','vehicleNote','seatNote','vehicleUrl'].every(k => v[k] === undefined || text(v[k], 2048))
}

function parseBoard(value: unknown, day: string): FerryResponse {
  if (!object(value) || value.day !== day || !['live-port','live-agency','standard'].includes(String(value.sourceType)) ||
      !text(value.sourceName) || !Array.isArray(value.routes) || !value.routes.length || value.routes.length > 4 ||
      !value.routes.every(r => object(r) && Object.hasOwn(directions, String(r.direction)) &&
        ['verified','cached','unavailable'].includes(String(r.state)) && Array.isArray(r.trips) && r.trips.length <= 100 && r.trips.every(crossing)) ||
      new Set(value.routes.map(r => r.direction)).size !== value.routes.length ||
      (value.updatedAt !== undefined && (!text(value.updatedAt) || !Number.isFinite(Date.parse(value.updatedAt))))) {
    throw new ScheduleError({ kind: 'invalid' })
  }
  if (value.sourceType === 'standard' && (!Array.isArray(value.schedules) || value.schedules.length > 100 ||
    !value.schedules.every(s => object(s) && Object.hasOwn(directions, String(s.direction)) &&
      ['saky-lyson','lyson-saky','daolon-daobe'].includes(String(s.route)) && ['scheduled','delayed','cancelled'].includes(String(s.status)) &&
      (s.note === undefined || text(s.note)) && crossing(s)))) throw new ScheduleError({ kind: 'invalid' })
  // Older live responses need no schedules array; cards render the checked routes.
  return value as FerryResponse
}

export function usePortBoard(day: string) {
  const [attempt, retry] = useState(0)
  const [state, set] = useState<State>()
  useEffect(() => {
    let disposed = false, active: AbortController | undefined
    async function read() {
      if (active) return
      const controller = new AbortController()
      active = controller
      let timedOut = false
      const deadline = setTimeout(() => { timedOut = true; controller.abort() }, 20000)
      set(s => ({ day, board: s?.day === day ? s.board : undefined, failure: s?.day === day ? s.failure : undefined, loading: true }))
      try {
        // A manual retry must not reuse a cached CDN error/reference response.
        const url = `/api/ferry-schedule?day=${day}${attempt ? `&retry=${Date.now()}` : ''}`
        const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' }, cache: 'no-store' })
        if (!response.ok) throw new ScheduleError({ kind: 'http', status: response.status })
        if (!response.headers.get('content-type')?.includes('application/json')) throw new ScheduleError({ kind: 'format' })
        let raw: unknown
        try { raw = await response.json() }
        catch (e) { if (controller.signal.aborted) throw e; throw new ScheduleError({ kind: 'format' }) }
        const board = parseBoard(raw, day)
        if (!disposed) set({ day, board, loading: false })
      } catch (e) {
        if (!disposed) set(s => ({ day, board: s?.day === day ? s.board : undefined, loading: false,
          failure: timedOut ? { kind: 'timeout' } : e instanceof ScheduleError ? e.failure : { kind: 'network' } }))
      } finally { clearTimeout(deadline); active = undefined }
    }
    void read()
    const timer = setInterval(() => void read(), 5 * 60000)
    return () => { disposed = true; clearInterval(timer); active?.abort() }
  }, [day, attempt])
  const current = state?.day === day ? state : { day, loading: true }
  return { ...current, retry: () => retry(a => a + 1) }
}