import { ArrowRight, Ship, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import cover from '../../assets/brand/cover.webp'
import type { ReactNode } from 'react'

export function HomeBanner({ children }: { children?: ReactNode }) {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  return <section className="postcard postcard-cover container">
    <div className="postcard-copy">
      <p className="eyebrow"><Compass size={17} aria-hidden="true"/>{vi ? 'Cẩm nang du lịch' : 'Travel guide'}</p>
      <h1>{vi ? 'Đi Quảng Ngãi thật dễ,' : 'Easy to explore Quảng Ngãi,'}{' '}<span>{vi ? 'nhớ Quảng Ngãi thật lâu.' : 'hard to forget.'}</span></h1>
      {children}
      <div className="postcard-actions">
        <Link className="button button-primary" to="/diem-den">{t('Khám phá ngay')} <ArrowRight size={17} /></Link>
        <a href="#ferry-title"><Ship size={18} /> {vi ? 'Lịch tàu Lý Sơn' : 'Lý Sơn ferries'}</a>
      </div>
    </div>
    <figure><img src={cover} width="700" height="460" fetchPriority="high" alt="" />
    </figure>
  </section>
}