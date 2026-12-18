import { useLocale } from '../../lib/locale'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { Ticket } from 'lucide-react'
import { voucherStatus, type Voucher } from '../../data/vouchers'
import { useVouchers } from '../../lib/catalog'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { doc, getDocFromServer } from 'firebase/firestore'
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

export function VoucherShelf({ tier }: { tier: Tier }) {
  const { t } = useLocale()

  const { rows: vouchers, used, loading, error: loadError } = useVouchers()
  const { user } = useSession()
  const [error, status] = useState('')
  const [filter, setFilter] = useState<'all' | 'free' | 'premium'>('all')
  const [busy, setBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  async function reveal(v: Voucher) {
    if (!db || !user || busy) { status('Đăng nhập để lấy mã voucher.'); return }
    setBusy(true)
    status('')
    try {
      const snap = await getDocFromServer(doc(db, 'voucherCodes', v.id))
      if (!snap.exists() || typeof snap.data().code !== 'string' || !snap.data().code) throw Error('Chưa cấp mã phiếu.')
      if (mounted.current) select({ ...v, code: snap.data().code })
    } catch { if (mounted.current) status('Không lấy được mã. Kiểm tra kết nối, thời hạn và quyền của gói.') }
    finally { if (mounted.current) setBusy(false) }
  }
  const [selected, select] = useState<Voucher | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = window.setInterval(refresh, 1000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  return <section><h2>{t('Kho voucher')}</h2><p>{t("Chọn một phiếu còn hạn để xem mã QR hoặc sao chép mã chữ.")}</p>
    {user && <p className="voucher-account">{t('UID xuất trình tại quầy:')} <code>{user.uid}</code></p>}
    {tier === 'premium' ? <div className="voucher-filters" role="group" aria-label={t('Lọc voucher')}>
      {(['all', 'free', 'premium'] as const).map(value => <button key={value} className="offer-secondary" aria-pressed={filter === value} onClick={() => setFilter(value)}>{t(value === 'all' ? 'Tất cả' : value === 'free' ? 'Voucher thường' : 'Voucher Premium')}</button>)}
    </div> : <aside className="offer-box voucher-promo"><strong>Premium · Quảng Ngãi GO</strong><p>{t('Mở thêm quyền lợi voucher độc quyền khi nâng cấp tài khoản.')}</p><Link to="/uu-dai/mua-goi">{t('Tìm hiểu gói Premium')} →</Link></aside>}
    <p role="status" aria-live="polite">{t(error || loadError || (loading ? 'Đang tải kho voucher…' : ''))}</p>
    {!loading && !loadError && !vouchers.filter(v => filter === 'all' || (filter === 'premium') === v.premium).length && <p>{t('Chưa có voucher trong mục này.')}</p>}
    <div className="offer-grid" aria-busy={loading}>{vouchers.filter(v => filter === 'all' || (filter === 'premium') === v.premium).map(v => {
      const state = voucherStatus(v, tier, now)
      const redeemed = used.includes(v.id)
      return <article className={`offer-ticket${v.premium ? ' offer-ticket-premium' : ''}`} key={v.id}><small><Ticket size={16} /> {v.premium ? 'Premium' : t('Voucher thường')}</small><h3>{t(v.title)}</h3><p>{t(v.area)}</p>
        <p className="voucher-state">{t(redeemed ? 'Đã sử dụng' : state === 'expired' ? 'Hết hạn' : 'Chưa sử dụng')}</p>
        <div><time dateTime={v.expires}>{t("Hạn:")} {v.expires.split('-').reverse().join('/')}</time><button disabled={busy || redeemed || state !== 'available' || v.quantity === 0} className="offer-secondary" onClick={() => { setNow(new Date()); void reveal(v) }}>{t(redeemed ? 'Đã sử dụng' : state === 'expired' ? 'Hết hạn' : v.quantity === 0 ? 'Hết lượt' : busy ? 'Đang lấy mã…' : 'Xem QR')}</button></div>
      </article>
    })}</div>{selected && !loading && !loadError && vouchers.some(v => v.id === selected.id && v.quantity !== 0) && !used.includes(selected.id) && voucherStatus(selected, tier, now) === 'available' && <QrDialog voucher={selected} close={() => select(null)} />}
  </section>
}

function CompareTable() {
  const { t } = useLocale()

  return <section className="offer-box offer-comparison" id="compare"><h2>{t("So sánh hai gói")}</h2><table><caption className="sr-only">{t("Quyền lợi của gói Miễn phí và Premium giả lập")}</caption><thead><tr><th scope="col">{t("Quyền lợi")}</th><th scope="col">{t("Miễn phí")}</th><th scope="col">Premium</th></tr></thead><tbody>
    {[
      ['Thuyết minh audio', 'Không', 'Có'], ['Bản đồ, ăn gì, thời tiết', 'Có', 'Có'], ['Lịch trình', 'Thủ công', 'Thủ công và gợi ý với AI'],
      ['Voucher', 'Voucher Basic', 'Voucher Basic và Voucher Premium'], ['Quản lý chi phí, Recap, tải lịch', 'Không', 'Có'], ['Quảng cáo', 'Có', 'Không'],
    ].map(([label, free, premium]) => <tr key={label}><th scope="row">{t(label)}</th><td data-plan={t("Miễn phí")}>{t(free)}</td><td data-plan="Premium">{t(premium)}</td></tr>)}
    <tr className="offer-price-row"><th scope="row">{t('Giá gói')}</th><td data-plan={t("Miễn phí")}>{t('0 ₫')}</td><td data-plan="Premium"><strong>{t('39.000 ₫/7 ngày')}</strong><span>{t(' hoặc ')}</span><strong>{t('119.000 ₫/1 tháng')}</strong></td></tr>
  </tbody></table></section>
}
export function OffersPage() {
  const { t } = useLocale()
  const { user } = useSession()
  const tier = usePlan()
  return <article className="container offers"><header className="offer-heading"><p className="eyebrow">{t("SỔ PHIẾU QUẢNG NGÃI GO")}</p><h1>{t("Ưu đãi & Premium")}</h1><p>{db?t("Gói tài khoản:"):t("Gói trên máy này:")} <strong>{t(planLabels[tier])}</strong></p><Link className="button button-primary" to="/uu-dai/mua-goi">{tier === 'free' ? t("Tìm hiểu gói Premium") : t("Quản lý gói")}</Link> <a href="#compare" className="button">{t("So sánh hai gói")}</a></header>
    <VoucherShelf key={`${user?.uid ?? 'guest'}:${tier}`} tier={tier} /><CompareTable /></article>
}
export function CheckoutPage() {
  const { t } = useLocale()

  const tier = usePlan(), [target, setTarget] = useState<Tier | null>(null), [message, status] = useState('')
  const next = tier === 'free' ? 'premium' : 'free'
  const [days, setDays] = useState<7 | 30>(7)
  function confirm() {
    if (target !== next) return
    const ok = savePlan(next, days)
    status(ok ? t("Đã chuyển sang {} trên máy này.", planLabels[next]) : 'Không lưu được gói trên máy này. Trạng thái gói chưa thay đổi.')
    setTarget(null)
  }
  return <article className="container offers checkout"><Link className="food-link" to="/uu-dai">{t("← Kho voucher")}</Link><header className="offer-heading"><p className="eyebrow">{t("QUẦY ĐỔI GÓI · GIẢ LẬP")}</p><h1>{t("Premium Quảng Ngãi GO")}</h1><p>{t("Giá minh họa:")} <strong>{t("39.000 ₫/7 ngày hoặc 119.000 ₫/1 tháng")}</strong>{t(". Không thu tiền, không tự động gia hạn và không yêu cầu thông tin thẻ.")}</p></header>
    <section className="offer-box"><h2>{t("Gói hiện tại:")} {t(planLabels[tier])}</h2><p>{t("Premium mở thêm lịch trình và mã QR của các phiếu Premium còn hạn. Đổi gói không ảnh hưởng nhật ký hoặc nhận xét của bạn.")}</p><button className="button button-primary" onClick={() => { status(''); setTarget(next) }}>{next === 'premium' ? t("Kích hoạt Premium (demo)") : t("Quay về miễn phí")}</button><p role="status">{t(message)}</p></section>
    {target === next && <Modal title={t("Chuyển sang {}?", planLabels[next])} close={() => setTarget(null)}><p>{t("Không thu tiền. Chỉ lưu trên trình duyệt này.")}</p>{next === 'premium' && <label>{t("Thời hạn")} <select value={days} onChange={e => setDays(e.target.value === '30' ? 30 : 7)}><option value={7}>{t("7 ngày · 39.000 ₫")}</option><option value={30}>{t("1 tháng · 119.000 ₫")}</option></select></label>}<button className="button button-primary" onClick={confirm}>{t("Xác nhận đổi gói")}</button></Modal>}
  </article>
}