import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, MapPin } from 'lucide-react'
import { useRows } from '../../lib/cloud'
import { useLocale } from '../../lib/locale'
import { cachedFestivals, mergeFestivals, parseSpecialFestival, vietnamDate } from '../../lib/festivals'
import './festivals.css'

export function FestivalBoard() {
  const { t } = useLocale()
  const [expanded, setExpanded] = useState(false)
  return <section id="le-hoi" className="container home-section festival-section" aria-labelledby="festival-title">
    <div className="home-section-heading festival-heading" role="button" tabIndex={0} aria-expanded={expanded} aria-controls="festival-content" onClick={() => setExpanded(value => !value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setExpanded(value => !value) } }}>
      <div><p className="eyebrow"><CalendarDays size={16} /> {t('Lễ hội & văn hóa')}</p><h2 id="festival-title">{t('Lịch lễ hội Quảng Ngãi')}</h2></div>
    </div>
    <div id="festival-content" hidden={!expanded}>{expanded && <FestivalContent />}</div>
  </section>
}

function FestivalContent() {
  const { t } = useLocale()
  const [calendar, setCalendar] = useState(() => ({ day: vietnamDate(), items: cachedFestivals() }))
  const { rows, loading, error } = useRows('festivals', undefined, 'visible')
  useEffect(() => {
    function refresh() {
      const now = new Date(), day = vietnamDate(now)
      setCalendar(previous => previous.day === day ? previous : { day, items: cachedFestivals(now) })
    }
    // Poll across midnight; focus/visibility also handle suspended mobile tabs.
    const timer = window.setInterval(refresh, 1000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const festivals = useMemo(() => mergeFestivals(calendar.items, rows.flatMap(row => {
    const parsed = parseSpecialFestival(row)
    return parsed ? [parsed] : []
  }), new Date(calendar.day + 'T00:00:00+07:00')), [calendar, rows])
  const formatDate = (date: string) => date.split('-').reverse().join('/')
  return <>
    <p><small>{t('Tự động cập nhật mỗi ngày · Giờ Việt Nam')}</small></p>
    {loading && <p role="status">{t('Đang tải sự kiện địa phương…')}</p>}
    {error && <p role="alert">{t('Chưa tải được sự kiện bổ sung. Lịch lễ hội thường niên vẫn khả dụng.')}</p>}
    <div className="festival-grid">{festivals.map(festival => <article className="festival-card" key={festival.id}>
      <span className={`festival-badge ${festival.status}`}>{festival.status === 'ongoing' ? t('Đang diễn ra') : t('Còn {} ngày nữa', festival.daysRemaining)}</span>
      <h3>{t(festival.name)}</h3>
      <p className="festival-location"><MapPin size={15} aria-hidden="true" />{t(festival.location)}</p>
      <p><CalendarDays size={15} aria-hidden="true" /> <time dateTime={festival.startDate}>{formatDate(festival.startDate)}</time>{festival.endDate !== festival.startDate && <> – <time dateTime={festival.endDate}>{formatDate(festival.endDate)}</time></>}</p>
      {festival.lunarLabel && <small>{t(festival.lunarLabel)}</small>}
      {festival.note && <p className="festival-note">{t(festival.note)}</p>}
    </article>)}</div>
    {!festivals.length && <p role="status">{t('Chưa có lễ hội trong thời gian này.')}</p>}
  </>
}