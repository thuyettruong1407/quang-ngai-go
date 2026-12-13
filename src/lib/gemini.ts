import { fallbackAdvice, seasonHint } from './season'
import { itineraryText } from './itinerary-labels'
import type { Forecast } from './open-meteo'
import type { Interest } from '../data/itineraries'

export type GeminiAdvice = { summary: string; days: { title: string; stops: string[] }[]; itineraryId: string; source: 'gemini' | 'local' }

function parseAdvice(raw: string, fallback: GeminiAdvice): GeminiAdvice {
  try {
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}')
    if (start < 0 || end <= start) return fallback
    const data = JSON.parse(raw.slice(start, end + 1)) as Partial<GeminiAdvice>
    if (typeof data.summary !== 'string' || !Array.isArray(data.days) || data.days.length === 0) return fallback
    const days = data.days.filter(d => d && typeof d.title === 'string' && Array.isArray(d.stops)).map(d => ({
      title: itineraryText(d.title).slice(0, 80),
      stops: d.stops.filter(s => typeof s === 'string').slice(0, 8).map(s => itineraryText(s).slice(0, 220)),
    }))
    if (!days.length) return fallback
    return { summary: itineraryText(data.summary).slice(0, 1200), days, itineraryId: typeof data.itineraryId === 'string' ? data.itineraryId : fallback.itineraryId, source: 'gemini' }
  } catch { return fallback }
}

export async function analyzeSeason(input: {
  sea?: Forecast
  highland?: Forecast
  days: number
  tags: Interest[]
  budget: number
  signal?: AbortSignal
}): Promise<GeminiAdvice> {
  const local = { ...fallbackAdvice(input.sea, input.highland, input.days, input.tags), source: 'local' as const }
  const key = import.meta.env.VITE_GEMINI_API_KEY?.trim()
  if (!key || typeof key !== 'string' || key.length < 20) return local
  const hint = seasonHint()
  const body = {
    generationConfig: { responseMimeType: 'application/json' },
    systemInstruction: { parts: [{ text: 'Trong summary, title và stops, viết tên riêng, địa danh, món ăn và tên quán bằng tiếng Việt có dấu. Chỉ trường itineraryId dùng mã dạng slug.' }] },
    contents: [{
      parts: [{
        text: `Bạn là hướng dẫn viên du lịch tỉnh Quảng Ngãi (sau sáp nhập Kon Tum, 96 xã/phường/đặc khu). Trả về DUY NHẤT JSON: {"summary":"string","days":[{"title":"string","stops":["string"]}],"itineraryId":"string"}. itineraryId phải là một trong: rung-bien-dao, hai-ngay-ly-son, ba-ngay-tiet-kiem, mot-ngay-van-hoa, mot-ngay-bien. Mùa: ${hint.season}. Số ngày: ${input.days}. Sở thích: ${input.tags.join(',') || 'chung'}. Ngân sách mức ${input.budget}. Thời tiết biển: ${JSON.stringify(input.sea?.now ?? null)}. Thời tiết Măng Đen: ${JSON.stringify(input.highland?.now ?? null)}. Viết tiếng Việt, ngắn, an toàn (tàu biển, đèo, sương mù).`,
      }],
    }],
  }
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: input.signal,
    })
    if (!res.ok) return local
    const json = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    const text = json.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? ''
    return parseAdvice(text, local)
  } catch {
    return local
  }
}
