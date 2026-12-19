import { useLocale } from '../../lib/locale'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Pencil } from 'lucide-react'
import { catalogItem, favoritesKey, setFavorite, useFavorites } from '../../lib/favorites'
import { defaultName, profileKey, saveName, useProfileName } from '../../lib/profile'
import { clearFoodFeedback } from '../../lib/food-feedback'
import { journalKey } from '../../lib/journal'
import { clearPhotos } from '../journal/photos'
import './profile.css'

export function ProfileName() {
  const { t } = useLocale()

  const name = useProfileName()
  const [draft, edit] = useState<string | null>(null), [message, status] = useState('')
  return <><p className="eyebrow">{t("HỘ CHIẾU DU LỊCH · QUẢNG NGÃI GO")}</p><h1>{name === defaultName ? t(name) : name}</h1>
    {draft === null ? <button className="food-link" onClick={() => { edit(name); status('') }}><Pencil size={15} /> {t("Sửa tên hiển thị")}</button> : <form className="profile-edit" onSubmit={e => {
      e.preventDefault(); if (!draft.trim()) return
      if (!saveName(draft)) { status('Không lưu được tên trên máy này.'); return }
      edit(null); status('Đã lưu tên hiển thị.')
    }}><label>{t("Tên hiển thị")}<input autoFocus required maxLength={40} value={draft} onChange={e => edit(e.target.value)} /></label>
      {!draft.trim() && <small>{t("Hãy nhập tên từ 1 đến 40 ký tự.")}</small>}<div><button disabled={!draft.trim()} className="button button-primary">{t("Lưu tên")}</button> <button className="food-link" type="button" onClick={() => { edit(null); status('') }}>{t("Hủy")}</button></div></form>}
    <p role="status">{t(message)}</p></>
}
export function FavoriteList() {
  const { t } = useLocale()

  const items = useFavorites(), [error, setError] = useState(false)
  return <section className="food-panel"><p className="eyebrow">{t("ĐÃ ĐÁNH DẤU ·")} {items.length}</p><h2>{t("Danh sách yêu thích")}</h2>
    {!items.length ? <><p role="status">{t("Chưa có địa điểm hay quán yêu thích. Bấm tim trên trang chi tiết để lưu lại ở đây.")}</p><div className="profile-links"><Link to="/diem-den">{t("Khám phá địa điểm")}</Link><Link to="/an-gi">{t("Khám phá món ngon")}</Link></div></> : <ul className="profile-list">{items.map(f => {
      const item = catalogItem(f.kind, f.id)!
      return <li key={`${f.kind}:${f.id}`}><div><small>{f.kind === 'place' ? t("Điểm đến") : t("Quán ăn & đặc sản")} · {item.area}</small><Link to={`/${f.kind === 'place' ? 'diem-den' : 'an-gi'}/${f.id}`}><Bookmark size={15} />{item.name}</Link></div><button className="food-link" aria-label={t("Bỏ yêu thích: {}", item.name)} onClick={() => setError(!setFavorite(f.kind, f.id, false))}>{t("Bỏ yêu thích")}</button></li>
    })}</ul>}{error && <p role="alert">{t("Không xóa được mục này. Hãy kiểm tra quyền lưu trữ.")}</p>}</section>
}
export function AboutTeam() {
  const { t } = useLocale()

  return <section className="food-panel"><p className="eyebrow">{t("VỀ DỰ ÁN")}</p><h2>{t("Nhóm Quảng Ngãi GO")}</h2><p>{t("Chúng mình xây dựng một cuốn sổ tay để bạn nghe chuyện điểm đến, tìm món địa phương và ghi nhớ những nơi đã ghé. Giá, ưu đãi và lịch trình mẫu giúp bạn tham khảo, không phải dịch vụ đặt chỗ.")}</p></section>
}
export function PrivacyNote({ onReset }: { onReset: () => void }) {
  const { t } = useLocale()

  const dialog = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(false), [message, status] = useState('')
  async function reset() {
    setBusy(true)
    try {
      await clearPhotos(); clearFoodFeedback()
      for (const key of [profileKey, favoritesKey, journalKey, 'qngo:plan:v1']) localStorage.removeItem(key)
      for (const key of Object.keys(localStorage)) if (key.startsWith('qngo:trip:')) localStorage.removeItem(key)
      status('Đã xóa dữ liệu cá nhân của Quảng Ngãi GO trên trình duyệt này.')
    } catch { status('Chưa xóa hết dữ liệu. Hãy kiểm tra quyền lưu trữ rồi thử lại.') }
    finally {
      window.dispatchEvent(new StorageEvent('storage', { key: null })); onReset(); dialog.current?.close(); setBusy(false)
    }
  }
  return <section className="food-panel profile-privacy"><h2>{t("Chính sách quyền riêng tư")}</h2><p>{t("Biệt danh và nhật ký cá nhân lưu trên thiết bị này tách biệt với tài khoản đăng nhập của bạn. Khi bạn đăng nhập, thông tin hồ sơ và gói Premium sẽ được lưu trên hệ thống của ứng dụng. Các đánh giá và hình ảnh bạn đăng sẽ hiển thị công khai; riêng báo cáo sai sót, yêu cầu check-in và thông tin chuyển khoản chỉ dành cho quản trị viên xem. Việc xóa dữ liệu trên máy không làm mất những nội dung bạn đã gửi lên trước đó, nhưng bạn có thể tự xóa đánh giá của mình ngay tại trang địa điểm.")}</p>
    <p>{t("Ứng dụng chỉ yêu cầu quyền truy cập vị trí (GPS) khi bạn sử dụng các tính năng cần vị trí. Tọa độ của bạn được dùng để lấy dự báo thời tiết và hỗ trợ tìm đường, tính toán hoặc đổi tuyến đường. Nếu bạn từ chối cấp quyền vị trí, hồ sơ cá nhân và danh sách địa điểm yêu thích của bạn vẫn hoạt động bình thường.")}</p>
    <button className="food-link" onClick={() => { status(''); dialog.current?.showModal() }}>{t("Xóa dữ liệu trên máy này")}</button><p role="status">{t(message)}</p>
    <dialog className="card-details" ref={dialog} aria-labelledby="profile-reset-title" onCancel={e => { if (busy) e.preventDefault() }}><h2 id="profile-reset-title">{t("Xóa dữ liệu cá nhân?")}</h2><p>{t("Tên, yêu thích, nhật ký và ảnh, đánh giá, báo sai và gói Premium demo sẽ bị xóa trên trình duyệt này. Không thể hoàn tác. Ứng dụng và gói thuyết minh ngoại tuyến được giữ lại.")}</p>
      <div className="food-actions"><button autoFocus disabled={busy} className="food-link" onClick={() => dialog.current?.close()}>{t("Giữ lại")}</button><button disabled={busy} className="button button-primary" onClick={reset}>{busy ? t("Đang xóa…") : t("Xác nhận xóa")}</button></div></dialog></section>
}