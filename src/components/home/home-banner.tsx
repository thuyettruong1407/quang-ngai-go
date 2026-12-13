import { ArrowRight, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

export function HomeBanner() {
  return <section className="home-banner container"><div className="banner-copy"><p className="eyebrow"><span className="eyebrow-dot" /> CẨM NANG ĐI ĐÂU, ĂN GÌ</p><h1>Đi như người Quảng,<br /><em>thương như người nhà.</em></h1><p>Để Quảng Ngãi kể bạn nghe những điều bình dị mà nhớ mãi.</p><Link className="button button-primary" to="/diem-den">Khám phá ngay <ArrowRight size={17} /></Link></div><div className="banner-art"><span className="banner-sun" /><span className="banner-mountain mountain-one" /><span className="banner-mountain mountain-two" /><span className="banner-wave" /><span className="banner-stamp"><Compass size={18} /> QUẢNG NGÃI<br /><b>GO</b></span></div></section>
}