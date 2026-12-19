import { premiumAccess } from '../server/membership.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { budgets, interests, type Interest } from '../src/data/itineraries.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return season(req, res, process.env.GEMINI_API_KEY)
}

export async function season(req: IncomingMessage, res: ServerResponse, key?: string) {
  if (await premiumAccess(req)) return seasonResponse(req,res,key)
  res.writeHead(403,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{}')
}
export async function seasonResponse(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  key?: string,
) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  function send(status: number, data: unknown) {
    res.statusCode = status
    res.end(JSON.stringify(data))
  }
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
    return send(400, {})
  if (!key?.trim())
    return send(503, {
      error: 'Chưa cấu hình khóa Gemini trên máy chủ. Bạn vẫn có thể tự tạo lịch trình.',
    })
  let prompt: string
  try {
    let raw = JSON.stringify(req.body) ?? ''
    if (!raw)
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 4096) return send(413, {})
      }
    if (raw.length > 4096) return send(413, {})
    const { days, tags, budget, sea, highland } = JSON.parse(raw)
    if (
      ![1, 2, 3, 5].includes(days) ||
      ![1, 2, 3].includes(budget) ||
      !Array.isArray(tags) ||
      tags.length > 4 ||
      !tags.every((t) => typeof t === 'string' && Object.hasOwn(interests, t))
    )
      return send(400, {})
    function current(now: Record<string, unknown>) {
      const fields = ['temp', 'code', 'rain', 'wind', 'humidity']
      if (
        !fields.some((k) => Number.isFinite(now[k])) ||
        !fields.every((k) => now[k] === null || Number.isFinite(now[k]))
      )
        throw new Error('weather')
      return JSON.stringify(Object.fromEntries(fields.map((k) => [k, now[k]])))
    }
    prompt = `Lập lịch Quảng Ngãi đúng ${days} ngày, sở thích ${tags.map((t: Interest) => interests[t]).join(', ') || 'chung'}, ngân sách mỗi người ${budgets[budget - 1]}.
    Hôm nay ${new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}. Open-Meteo hiện tại (°C, mã WMO, mưa mm, gió km/h, độ ẩm %): Lý Sơn ${current(sea)}, Măng Đen ${current(highland)}.
    So sánh Biển & Đảo (Lý Sơn, Mỹ Khê, Sa Huỳnh) với đồi núi/rừng (Măng Đen hoặc vùng cao lân cận). Điều phối theo mùa, sức đi, giờ di chuyển, nghỉ ngơi. Nhắc kiểm tra tàu, đèo, không suy diễn dự báo xa.
    Viết tiếng Việt có dấu, JSON duy nhất {"summary":"so sánh và lý do chọn","name":"tên chuyến","days":[{"title":"tên ngày","weather":"ghi chú thời tiết","activities":[{"slot":"Sáng","name":"hoạt động","description":"mô tả","location":"địa điểm","estimated":100000}]}]}. Mỗi ngày 1-8 hoạt động, slot chỉ Sáng/Trưa/Chiều/Tối, estimated nguyên đồng không âm, bao gồm đi lại và lưu trú.`
  } catch {
    return send(400, { error: 'Thông tin chuyến đi hoặc thời tiết chưa hợp lệ.' })
  }
  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim() },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          generationConfig: { responseMimeType: 'application/json' },
          contents: [{ parts: [{ text: prompt }] }],
        }),
      },
    )
    if (!response.ok) {
      const messages: Record<number, string> = {
        400: 'Gemini từ chối yêu cầu. Hãy kiểm tra khóa API và cấu hình dịch vụ.',
        401: 'Khóa Gemini không hợp lệ. Hãy cập nhật khóa trên máy chủ.',
        403: 'Gemini từ chối quyền truy cập. Hãy kiểm tra giới hạn khóa và bật Generative Language API.',
        404: 'Mô hình Gemini đang cấu hình không khả dụng. Cần kiểm tra cấu hình máy chủ.',
        429: 'Gemini đã hết hạn mức hoặc có quá nhiều yêu cầu. Hãy kiểm tra quota và thử lại sau.',
      }
      console.warn('[api/season] Gemini HTTP', response.status)
      return send(502, {
        error: `Gemini (HTTP ${response.status}): ${messages[response.status] ?? 'Dịch vụ tạm thời lỗi. Hãy thử lại sau.'}`,
      })
    }
    const result = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const text = result.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
    if (!text?.trim())
      return send(502, { error: 'Gemini không trả về nội dung lịch trình. Hãy thử phân tích lại.' })
    send(200, JSON.parse(text))
  } catch (error) {
    const timeout = error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)
    send(502, {
      error:
        timeout
          ? 'Gemini phản hồi quá 30 giây. Hãy thử lại sau.'
          : error instanceof SyntaxError
          ? 'Gemini trả về dữ liệu sai định dạng.'
          : 'Không kết nối được Gemini. Hãy thử lại sau.',
    })
  }
}
