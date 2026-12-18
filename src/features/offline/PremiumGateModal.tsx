import { useEffect, useRef } from 'react'
import { Lock, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export function PremiumGateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    node.showModal()
    return () => node.close()
  }, [open])
  if (!open) return null
  return <dialog ref={dialog} className="offline-modal" aria-labelledby="premium-title" onCancel={onClose}
    onClick={event => {
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
    }}>
      <button className="offline-icon-button" aria-label="Đóng" onClick={onClose}><X size={18} /></button>
      <span className="offline-modal-mark"><Lock size={22} /></span>
      <p className="offline-eyebrow"><Sparkles size={14} /> QUYỀN RIÊNG CHO PREMIUM</p>
      <h2 id="premium-title">Mang Quảng Ngãi theo bạn, kể cả khi mất mạng.</h2>
      <p>Mở khóa lịch trình đã chọn và sổ tay địa điểm đã lưu trước chuyến đi.</p>
      <ul className="offline-benefits"><li>Xem lịch trình và địa điểm đã lưu khi mất mạng</li><li>Đánh dấu hoạt động ngay cả khi offline</li><li>Thông tin khẩn cấp luôn có sẵn</li></ul>
      <Link className="button button-primary offline-wide-button" to="/uu-dai/mua-goi" onClick={onClose}>Nâng cấp Premium</Link>
  </dialog>
}
