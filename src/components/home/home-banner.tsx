import { ArrowRight, Ship } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import arch from '../../styles/arch.svg'
import type { ReactNode } from 'react'

export function HomeBanner({ children }: { children?: ReactNode }) {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  return <section className="postcard container">
    <div className="postcard-copy">
      <p className="eyebrow">{vi ? 'Cẩm nang du lịch · Miền Trung Việt Nam' : 'Travel guide · Central Vietnam'}</p>
      <h1>{vi ? 'Chào bạn đến với' : 'Welcome to'}<br />Quảng Ngãi<span>.</span></h1>
      {children}
      <div className="postcard-actions">
        <Link className="button button-primary" to="/diem-den">{t('Khám phá ngay')} <ArrowRight size={17} /></Link>
        <a href="#ferry-title"><Ship size={18} /> {vi ? 'Lịch tàu Lý Sơn' : 'Lý Sơn ferries'}</a>
      </div>
    </div>
    <figure><img src={arch} width="700" height="460" fetchPriority="high" alt={vi ? 'Bình minh qua Cổng Tò Vò' : 'Sunrise at Tò Vò Arch'} />
      <figcaption>{vi ? 'Cổng Tò Vò' : 'Tò Vò Arch'} · Lý Sơn</figcaption>
    </figure>
  </section>
}