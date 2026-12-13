import { useState } from 'react'
import { Link } from 'react-router-dom'
import { destinations } from '../../data/destinations'
import { badges, readVisits } from '../../lib/journal'
import { usePlan } from '../../lib/plan'
import { Thumbnail } from './journal'

export function RecapPage() {
  const tier = usePlan(), [message, status] = useState('')
  if (tier === 'free') return <section className="container food-panel"><h1>Recap chuyến đi</h1><Link to="/uu-dai">Mở Recap với Premium →</Link></section>
  const visits = readVisits(), places = destinations.filter(d => visits.some(v => v.placeId === d.id))
  const text = `Đi như người Quảng · ${places.map(p => p.name).join(' → ')} · ${visits.length} lần check-in.`
  const photos = visits.flatMap(v => v.photoId ? [v.photoId] : [])
  async function share() {
    try {
      if (navigator.share) await navigator.share({text}); else await navigator.clipboard.writeText(text)
      status('Đã chia sẻ hoặc sao chép Recap.')
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) status(text) }
  }
  return <article className="container food-page"><header className="food-heading"><p className="eyebrow">NHẬT KÝ · PREMIUM</p><h1>Recap chuyến đi</h1><p>{visits.length} lần check-in · {places.length} điểm đến</p></header>{places.length ? <section className="food-panel"><p>{places.map(p => p.name).join(' · ')}</p>{photos.map(id => <Thumbnail key={id} id={id} />)}<h2>Huy hiệu đã mở</h2><p>{badges(visits).filter(b => b.open).map(b => b.name).join(' · ')}</p><button className="button button-primary" onClick={share}>Chia sẻ Recap</button><p role="status">{message}</p></section> : <p>Chưa có kỷ niệm. Check-in tại điểm đến để bắt đầu Recap.</p>}<Link className="food-link" to="/toi">Về nhật ký</Link></article>
}