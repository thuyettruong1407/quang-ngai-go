import { useLocale } from '../../lib/locale'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { Ticket } from 'lucide-react'
import { voucherStatus, type Voucher } from '../../data/vouchers'
import { useVouchers } from '../../lib/catalog'
import { db } from '../../lib/firebase'
import {doc,getDoc} from 'firebase/firestore'
import { planLabels, savePlan, usePlan, type Tier } from '../../lib/plan'
import './offers.css'

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { t } = useLocale()

  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className="card-details offer-dialog" ref={ref} aria-labelledby="offer-dialog-title" onCancel={e => { e.preventDefault(); close() }}>
    <h2 id="offer-dialog-title">{t(title)}</h2>{children}<button className="offer-secondary" onClick={close}>{t("Đóng")}</button>
  </dialog>
}

function QrDialog({ voucher, close }: { voucher: Voucher; close: () => void }) {
  const { t } = useLocale()

  const [message, setMessage] = useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(voucher.code); setMessage('Đã sao chép mã.') }
    catch { setMessage('Không thể sao chép tự động. Hãy chọn và sao chép mã chữ bên trên.') }
  }
  return <Modal title={voucher.title} close={close}>
    <QRCodeSVG value={voucher.code} size={192} marginSize={4} level="M" title={t("Mã QR: {}", voucher.title)} />
    <code>{voucher.code}</code><p>{db?t("Xuất trình mã cho nhân viên đối chiếu tại quầy."):t("Mã demo, chưa đối soát với quán.")}</p>
    <button className="button button-primary" onClick={copy}>{t("Sao chép mã")}</button><p role="status">{t(message)}</p>
  </Modal>
}

function VoucherShelf({ tier }: { tier: Tier }) {
  const { t } = useLocale()

  const {rows:vouchers}=useVouchers(),[error,status]=useState('')
  async function reveal(v:Voucher){try{if(!db){select(v);return}const snap=await getDoc(doc(db,'voucherCodes',v.id));if(!snap.exists())throw Error('Chưa cấp mã phiếu.');select({...v,code:snap.data().code});status('')}catch{status('Không lấy được mã. Kiểm tra kết nối, thời hạn và quyền của gói.')}}
  const [selected, select] = useState<Voucher | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const midnight = new Date(now); midnight.setHours(24, 0, 0, 0)
    const timer = window.setTimeout(refresh, Math.max(0, midnight.getTime() - Date.now()))
    window.addEventListener('focus', refresh)
    return () => { clearTimeout(timer); window.removeEventListener('focus', refresh) }
  }, [now])
  return <section><h2>{t('Kho voucher')}</h2><p>{t("Chọn một phiếu còn hạn để xem mã QR hoặc sao chép mã chữ.")}</p>
    <p role="status">{t(error)}</p><div className="offer-grid">{vouchers.map(v => {
      const state = voucherStatus(v, tier, now)
      return <article className="offer-ticket" key={v.id}><small><Ticket size={16} /> {v.premium ? 'Premium' : t("Miễn phí")} · {db?t("Phiếu ưu đãi"):t("Phiếu mẫu")}</small><h3>{t(v.title)}</h3><p>{t(v.area)}</p>
        <div><time dateTime={v.expires}>{t("Hạn:")} {v.expires.split('-').reverse().join('/')}</time><button disabled={state !== 'available'} className="offer-secondary" onClick={() => { setNow(new Date()); void reveal(v) }}>{state === 'expired' ? t("Hết hạn") : state === 'locked' ? t("Dành cho Premium") : t("Xem QR")}</button></div>
      </article>
    })}</div>{selected && voucherStatus(selected, tier, now) === 'available' && <QrDialog voucher={selected} close={() => select(null)} />}
  </section>
}

function CompareTable() {
  const { t } = useLocale()

  return <section className="offer-box"><h2>{t("So sánh hai gói")}</h2><table><caption className="sr-only">{t("Quyền lợi của gói Miễn phí và Premium giả lập")}</caption><thead><tr><th scope="col">{t("Quyền lợi")}</th><th scope="col">{t("Miễn phí")}</th><th scope="col">Premium</th></tr></thead><tbody>
    {[
      ['Thuyết minh, bản đồ, ăn gì, thời tiết', 'Có', 'Có'], ['Lịch trình', '1 mẫu liên vùng', 'Tất cả mẫu'],
      ['Xem QR của phiếu còn hạn', 'Phiếu miễn phí', 'Tất cả phiếu'], ['Quản lý chi phí, Recap, tải lịch', 'Không', 'Có'], ['Quảng cáo', 'Có', 'Không'], ['Giá gói', '0 ₫', '49.000 ₫/7 ngày hoặc 149.000 ₫/năm'],
    ].map(([label, free, premium]) => <tr key={label}><th scope="row">{t(label)}</th><td>{t(free)}</td><td>{t(premium)}</td></tr>)}
  </tbody></table></section>
}
export function OffersPage() {
  const { t } = useLocale()

  const tier = usePlan()
  return <article className="container offers"><header className="offer-heading"><p className="eyebrow">{t("SỔ PHIẾU QUẢNG NGÃI GO")}</p><h1>{t("Ưu đãi & Premium")}</h1><p>{db?t("Gói tài khoản:"):t("Gói trên máy này:")} <strong>{t(planLabels[tier])}</strong></p><Link className="button button-primary" to="/uu-dai/mua-goi">{tier === 'free' ? t("Tìm hiểu gói Premium") : t("Quản lý gói")}</Link></header>
    <VoucherShelf key={tier} tier={tier} /><CompareTable /></article>
}
export function CheckoutPage() {
  const { t } = useLocale()

  const tier = usePlan(), [target, setTarget] = useState<Tier | null>(null), [message, status] = useState('')
  const next = tier === 'free' ? 'premium' : 'free'
  const [days, setDays] = useState<7 | 365>(7)
  function confirm() {
    if (target !== next) return
    const ok = savePlan(next, days)
    status(ok ? t("Đã chuyển sang {} trên máy này.", planLabels[next]) : 'Không lưu được gói trên máy này. Trạng thái gói chưa thay đổi.')
    setTarget(null)
  }
  return <article className="container offers"><Link className="food-link" to="/uu-dai">{t("← Kho voucher")}</Link><header className="offer-heading"><p className="eyebrow">{t("QUẦY ĐỔI GÓI · GIẢ LẬP")}</p><h1>{t("Premium Quảng Ngãi GO")}</h1><p>{t("Giá minh họa:")} <strong>{t("49.000 ₫/chuyến 7 ngày hoặc 149.000 ₫/năm")}</strong>{t(". Không thu tiền, không tự động gia hạn và không yêu cầu thông tin thẻ.")}</p></header>
    <section className="offer-box"><h2>{t("Gói hiện tại:")} {t(planLabels[tier])}</h2><p>{t("Premium mở thêm lịch trình và mã QR của các phiếu Premium còn hạn. Đổi gói không ảnh hưởng nhật ký hoặc nhận xét của bạn.")}</p><button className="button button-primary" onClick={() => { status(''); setTarget(next) }}>{next === 'premium' ? t("Kích hoạt Premium (demo)") : t("Quay về miễn phí")}</button><p role="status">{t(message)}</p></section>
    {target === next && <Modal title={t("Chuyển sang {}?", planLabels[next])} close={() => setTarget(null)}><p>{t("Không thu tiền. Chỉ lưu trên trình duyệt này.")}</p>{next === 'premium' && <label>{t("Thời hạn")} <select value={days} onChange={e => setDays(e.target.value === '365' ? 365 : 7)}><option value={7}>{t("7 ngày · 49.000 ₫")}</option><option value={365}>{t("365 ngày · 149.000 ₫")}</option></select></label>}<button className="button button-primary" onClick={confirm}>{t("Xác nhận đổi gói")}</button></Modal>}
  </article>
}