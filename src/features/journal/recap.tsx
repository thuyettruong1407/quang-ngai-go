import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { destinations } from '../../data/destinations'
import { badges, readVisits } from '../../lib/journal'
import { usePlan } from '../../lib/plan'
import { Thumbnail } from './journal'

export function RecapPage() {
  const { t } = useLocale()

  const tier = usePlan(), [message, status] = useState('')
  if (tier === 'free') return <section className="container food-panel recap-lock"><h1>{t("Recap chuyến đi")}</h1><Link to="/uu-dai">{t("Mở Recap với Premium →")}</Link></section>
  const visits = readVisits(), places = destinations.filter(d => visits.some(v => v.placeId === d.id))
  const text = t('Đi như người Quảng · {} · {} lần check-in.',places.map(p => t(p.name)).join(' → '),visits.length)
  const photos = visits.flatMap(v => v.photoId ? [v.photoId] : [])
  async function share() {
    try {
      if (navigator.share) await navigator.share({text}); else await navigator.clipboard.writeText(text)
      status('Đã chia sẻ hoặc sao chép Recap.')
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) status(text) }
  }
  return <article className="container food-page recap"><header className="food-heading"><p className="eyebrow">{t("NHẬT KÝ · PREMIUM")}</p><h1>{t("Recap chuyến đi")}</h1><p className="recap-stats"><strong>{visits.length}</strong> {t("lần check-in ·")} <strong>{places.length}</strong> {t("điểm đến")}</p></header>{places.length ? <section className="food-panel"><p>{places.map(p => p.name).join(' · ')}</p>{photos.map(id => <Thumbnail key={id} id={id} />)}<h2>{t("Huy hiệu đã mở")}</h2><p>{badges(visits).filter(b => b.open).map(b => t(b.name)).join(' · ')}</p><button className="button button-primary" onClick={share}>{t("Chia sẻ Recap")}</button><p role="status">{t(message)}</p></section> : <p>{t("Chưa có kỷ niệm. Check-in tại điểm đến để bắt đầu Recap.")}</p>}<Link className="food-link" to="/toi">{t("Về nhật ký")}</Link></article>
}