import { Lock, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export function PremiumGateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return <div className="offline-modal-backdrop" role="presentation" onClick={onClose}>
    <section className="offline-modal" role="dialog" aria-modal="true" aria-labelledby="premium-title" onClick={e => e.stopPropagation()}>
      <button className="offline-icon-button" aria-label="Đóng" onClick={onClose}><X size={18} /></button>
      <span className="offline-modal-mark"><Lock size={22} /></span>
      <p className="offline-eyebrow"><Sparkles size={14} /> QUYỀN RIÊNG CHO PREMIUM</p>
      <h2 id="premium-title">Mang Quảng Ngãi theo bạn, kể cả khi mất mạng.</h2>
      <p>Mở khóa bản đồ SVG, lịch trình đã chọn, sổ tay địa điểm và thông tin GPS đã lưu trước chuyến đi.</p>
      <ul className="offline-benefits"><li>Bản đồ Lý Sơn và toàn bộ Quảng Ngãi không cần tile mạng</li><li>Đánh dấu hoạt động, check-in ngay cả khi offline</li><li>Tự đồng bộ thay đổi khi kết nối trở lại</li></ul>
      <Link className="button button-primary offline-wide-button" to="/uu-dai/mua-goi" onClick={onClose}>Nâng cấp Premium</Link>
    </section>
  </div>
}
