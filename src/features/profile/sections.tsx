import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Pencil } from 'lucide-react'
import { catalogItem, favoritesKey, setFavorite, useFavorites } from '../../lib/favorites'
import { profileKey, saveName, useProfileName } from '../../lib/profile'
import { clearFoodFeedback } from '../../lib/food-feedback'
import { journalKey } from '../../lib/journal'
import { clearPhotos } from '../journal/photos'
import './profile.css'

export function ProfileName() {
  const name = useProfileName()
  const [draft, edit] = useState<string | null>(null), [message, status] = useState('')
  return <><p className="eyebrow">HỘ CHIẾU DU LỊCH · QUẢNG NGÃI GO</p><h1>{name}</h1>
    {draft === null ? <button className="food-link" onClick={() => { edit(name); status('') }}><Pencil size={15} /> Sửa tên hiển thị</button> : <form className="profile-edit" onSubmit={e => {
      e.preventDefault(); if (!draft.trim()) return
      if (!saveName(draft)) { status('Không lưu được tên trên máy này.'); return }
      edit(null); status('Đã lưu tên hiển thị.')
    }}><label>Tên hiển thị<input autoFocus required maxLength={40} value={draft} onChange={e => edit(e.target.value)} /></label>
      {!draft.trim() && <small>Hãy nhập tên từ 1 đến 40 ký tự.</small>}<div><button disabled={!draft.trim()} className="button button-primary">Lưu tên</button> <button className="food-link" type="button" onClick={() => { edit(null); status('') }}>Hủy</button></div></form>}
    <p role="status">{message}</p></>
}
export function FavoriteList() {
  const items = useFavorites(), [error, setError] = useState(false)
  return <section className="food-panel"><p className="eyebrow">ĐÃ ĐÁNH DẤU · {items.length}</p><h2>Danh sách yêu thích</h2>
    {!items.length ? <><p role="status">Chưa có địa điểm hay quán yêu thích. Bấm tim trên trang chi tiết để lưu lại ở đây.</p><div className="profile-links"><Link to="/diem-den">Khám phá địa điểm</Link><Link to="/an-gi">Khám phá món ngon</Link></div></> : <ul className="profile-list">{items.map(f => {
      const item = catalogItem(f.kind, f.id)!
      return <li key={`${f.kind}:${f.id}`}><div><small>{f.kind === 'place' ? 'Điểm đến' : 'Quán ăn & đặc sản'} · {item.area}</small><Link to={`/${f.kind === 'place' ? 'diem-den' : 'an-gi'}/${f.id}`}><Bookmark size={15} />{item.name}</Link></div><button className="food-link" aria-label={`Bỏ yêu thích: ${item.name}`} onClick={() => setError(!setFavorite(f.kind, f.id, false))}>Bỏ yêu thích</button></li>
    })}</ul>}{error && <p role="alert">Không xóa được mục này. Hãy kiểm tra quyền lưu trữ.</p>}</section>
}
export function AboutTeam() {
  return <section className="food-panel"><p className="eyebrow">VỀ DỰ ÁN</p><h2>Nhóm Quảng Ngãi GO</h2><p>Chúng mình xây dựng một cuốn sổ tay để bạn nghe chuyện điểm đến, tìm món địa phương và ghi nhớ những nơi đã ghé. Giá, ưu đãi và lịch trình mẫu giúp bạn tham khảo, không phải dịch vụ đặt chỗ.</p></section>
}
export function PrivacyNote({ onReset }: { onReset: () => void }) {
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
  return <section className="food-panel profile-privacy"><h2>Chính sách quyền riêng tư</h2><p>Biệt danh và nhật ký cá nhân của máy này tách biệt với tài khoản đăng nhập. Khi kết nối Firebase, hồ sơ và quyền Premium lưu trong Firestore. Đánh giá và ảnh bạn gửi được công khai; báo sai, yêu cầu check-in và chuyển khoản dành cho quản trị viên. Xóa dữ liệu trên máy không xóa các dữ liệu đã gửi. Bạn có thể xóa đánh giá của mình tại trang địa điểm.</p>
    <p>Ứng dụng chỉ xin GPS khi bạn bấm nút dùng vị trí. Khi xem thời tiết theo GPS, tọa độ được gửi đến Open-Meteo; bản đồ tải các ô nền của vùng đang xem từ OpenStreetMap. Liên kết chỉ đường mở Google Maps và có thể kèm vị trí xuất phát. Từ chối GPS không ảnh hưởng đến hồ sơ và yêu thích.</p>
    <button className="food-link" onClick={() => { status(''); dialog.current?.showModal() }}>Xóa dữ liệu trên máy này</button><p role="status">{message}</p>
    <dialog className="card-details" ref={dialog} aria-labelledby="profile-reset-title" onCancel={e => { if (busy) e.preventDefault() }}><h2 id="profile-reset-title">Xóa dữ liệu cá nhân?</h2><p>Tên, yêu thích, nhật ký và ảnh, đánh giá, báo sai và gói Premium demo sẽ bị xóa trên trình duyệt này. Không thể hoàn tác. Ứng dụng và gói thuyết minh ngoại tuyến được giữ lại.</p>
      <div className="food-actions"><button autoFocus disabled={busy} className="food-link" onClick={() => dialog.current?.close()}>Giữ lại</button><button disabled={busy} className="button button-primary" onClick={reset}>{busy ? 'Đang xóa…' : 'Xác nhận xóa'}</button></div></dialog></section>
}