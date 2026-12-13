import { Anchor, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export function LySonTicketCta() { return <section className="ticket-cta container"><div className="ticket-copy"><span className="ticket-icon"><Anchor size={23} /></span><div><p className="eyebrow">SẴN SÀNG RA ĐẢO?</p><h2>Đặt vé tàu đi Lý Sơn</h2><p>Bản thử nghiệm dẫn đến Lịch trình, chưa hỗ trợ mua vé.</p></div></div><Link className="button ticket-button" to="/lich-trinh">Đặt vé ngay <ArrowRight size={17} /></Link></section> }