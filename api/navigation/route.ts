import type { IncomingMessage, ServerResponse } from 'node:http'
import { normalize, validCoord } from '../../src/features/map/navigation/route.ts'

const limits = new Map<string,{ until:number; count:number }>()
function limited(req: IncomingMessage) {
  const key = (process.env.VERCEL && req.headers['x-real-ip']) || req.socket.remoteAddress || 'local'
  const now = Date.now()
  const entry = limits.get(String(key))
  if (entry && entry.until > now) return ++entry.count > 24
  if (limits.size >= 4096) {
    for (const [ip,value] of limits) if (value.until <= now) limits.delete(ip)
    if (limits.size >= 4096) return true
  }
  limits.set(String(key),{until:now+60000,count:1})
  return false
}

async function body(req: IncomingMessage & { body?: unknown }) {
  if (Number(req.headers['content-length']) > 1024) return null
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
    return raw.length <= 1024 ? JSON.parse(raw) : null
  }
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 1024) return null
  }
  return JSON.parse(raw)
}

export async function navigation(req: IncomingMessage, res: ServerResponse, token?: string) {
  function send(status:number, value:unknown) {
    if (res.destroyed) return
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'})
    res.end(JSON.stringify(typeof value === 'string' ? {error:value} : value))
  }
  if (req.method !== 'POST') return send(405,'Chỉ hỗ trợ POST.')
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,'Cần dữ liệu JSON.')
  const quota = 'Quá nhiều yêu cầu. Hãy thử lại sau một phút.'
  if (limited(req)) return send(429,quota)
  const input = await body(req).catch(() => null)
  if (!validCoord(input?.origin) || !validCoord(input?.destination) || !['driving','walking','cycling'].includes(input.profile)) return send(400,'Tọa độ hoặc phương tiện không hợp lệ.')
  if (!token?.trim()) return send(503,'Chưa cấu hình dịch vụ chỉ đường.')
  const controller = new AbortController()
  const abort = () => controller.abort()
  res.once('close',abort)
  const timer = setTimeout(abort,11000)
  try {
    const query = new URLSearchParams({ steps:'true', overview:'full', geometries:'geojson', language:'vi',
      voice_instructions:'true', banner_instructions:'true', voice_units:'metric', access_token:token.trim() })
    const url = `https://api.mapbox.com/directions/v5/mapbox/${input.profile}/${input.origin};${input.destination}?${query}`
    const response = await fetch(url,{signal:controller.signal,redirect:'error'})
    if ([401,403].includes(response.status)) return send(502,'Mapbox từ chối xác thực dịch vụ chỉ đường.')
    if (response.status === 429) return send(429,quota)
    const data = await response.json() as {code?:string;routes?:unknown[]}
    if (data.code === 'NoRoute' || data.code === 'NoSegment') return send(422,'Không tìm thấy tuyến. Thử phương tiện khác hoặc kiểm tra điểm đến.')
    const route = response.ok && data.code === 'Ok' && normalize(data.routes?.[0])
    if (!route) return send(502,'Dịch vụ không trả về tuyến hợp lệ.')
    send(200,route)
  } catch {
    if (controller.signal.aborted) return send(504,'Hết thời gian chờ tuyến đường.')
    send(502,'Không kết nối được dịch vụ chỉ đường.')
  } finally {
    clearTimeout(timer)
    res.off('close',abort)
  }
}

export default function handler(req: IncomingMessage,res: ServerResponse) {
  return navigation(req,res,process.env.MAPBOX_DIRECTIONS_TOKEN || process.env.VITE_MAPBOX_ACCESS_TOKEN)
}