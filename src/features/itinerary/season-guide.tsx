import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../weather/use-forecast'
import { analyzeSeason, type GeminiAdvice } from '../../lib/gemini'
import type { Interest } from '../../data/itineraries'

export function SeasonGuide({ days = 3, tags = [], budget = 2, onApply }: {
  days?: number
  tags?: Interest[]
  budget?: number
  onApply?: (id: string) => void
}) {
  const sea = useForecast(areas[1])
  const highland = useForecast(areas[3])
  const [busy, setBusy] = useState(false)
  const [advice, setAdvice] = useState<GeminiAdvice | null>(null)
  async function run() {
    setBusy(true)
    setAdvice(null)
    try {
      const next = await analyzeSeason({ sea: sea.result?.data, highland: highland.result?.data, days, tags, budget })
      setAdvice(next)
    } finally { setBusy(false) }
  }
  return <section className="container season-guide">
    <div className="season-head">
      <p className="eyebrow"><Sparkles size={16} /> GỢI Ý THEO MÙA</p>
      <h2>Biển đang nắng, núi đang se?</h2>
      <p className="season-lead">Đối chiếu Lý Sơn – Mỹ Khê – Sa Huỳnh với Măng Đen, rồi xếp thứ tự ngày cho vừa mùa và vừa sức.</p>
      <button className="button button-primary" disabled={busy} onClick={() => void run()}>Phân tích & Gợi ý theo mùa / Sắp xếp lịch trình</button>
    </div>
    {busy && <><p role="status">Đang phân tích , đợi chút nha ...</p><div className="season-days" aria-hidden="true"><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /></div></>}
    {advice && <div className="season-result">
      <blockquote className="season-quote">
        <h3>Gợi ý theo mùa & thời tiết hiện tại</h3>
        <p>{advice.summary}</p>
        {advice.source === 'local' && <small>Đang dùng gợi ý nội bộ (chưa có hoặc Gemini không phản hồi).</small>}
      </blockquote>
      <div className="season-days">
        <h3>Lịch trình theo ngày</h3>
        <ol>{advice.days.map((d, i) => <li key={d.title}><span className="season-day-no">{String(i + 1).padStart(2, '0')}</span><div><strong>{d.title}</strong><ul>{d.stops.map(s => <li key={s}>{s}</li>)}</ul></div></li>)}</ol>
      </div>
      {onApply
        ? <button className="cloud-action" onClick={() => onApply(advice.itineraryId)}>Áp dụng vào lịch trình của tôi</button>
        : <Link className="cloud-action" to={`/lich-trinh?mau=${advice.itineraryId}`}>Áp dụng vào lịch trình của tôi</Link>}
    </div>}
  </section>
}
