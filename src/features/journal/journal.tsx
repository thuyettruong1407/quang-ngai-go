import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Award, LocateFixed, LockKeyhole, Share2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { destinations } from '../../data/destinations'
import { appendVisit, badges, journalKey, kmFrom, nearby, readVisits, validPoint, type Visit } from '../../lib/journal'
import { compress, fileIssue, getPhoto, putPhoto, removePhoto } from './photos'
import './journal.css'
import { useFavorites } from '../../lib/favorites'

const VisitMap = lazy(() => import('./visit-map'))
function position() {
  if (!window.isSecureContext || !navigator.geolocation) throw new Error('Cần HTTPS hoặc localhost và trình duyệt hỗ trợ GPS.')
  return new Promise<GeolocationCoordinates>((resolve, reject) => navigator.geolocation.getCurrentPosition(
    p => resolve(p.coords), e => reject(new Error(e.code === 1 ? 'Quyền GPS bị từ chối. Hãy cho phép vị trí trong cài đặt trình duyệt.' : e.code === 3 ? 'GPS hết thời gian chờ. Hãy thử lại.' : 'Không xác định được vị trí. Hãy kiểm tra GPS.')),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }))
}
function CheckInForm({ saved }: { saved: (visits: Visit[]) => void }) {
  const [placeId, select] = useState(''), [note, setNote] = useState(''), [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false), [message, status] = useState('')
  const input = useRef<HTMLInputElement>(null), mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const issue = file ? fileIssue(file) : ''
  async function checkIn() {
    if (busy || issue) return
    setBusy(true); status('Đang xác định vị trí…')
    try {
      const { latitude: lat, longitude: lng } = await position()
      if (!mounted.current) return
      if (!validPoint(lat, lng)) throw new Error('Tọa độ GPS không hợp lệ.')
      const place = nearby(lat, lng)
      if (!place) throw new Error('Bạn đang cách các điểm trong sổ tay quá xa để check-in (trên 8 km).')
      if (placeId && placeId !== place.id) throw new Error(`Điểm gần nhất là ${place.name}. Hãy đổi điểm đã chọn hoặc chọn tự động.`)
      const id = crypto.randomUUID(), photoId = file ? id : null
      if (file) {
        status('Đang nén và lưu ảnh…'); const blob = await compress(file)
        if (!mounted.current) return
        try { await putPhoto(id, blob) } catch { throw new Error('Không lưu được ảnh trên máy này. Hãy kiểm tra dung lượng hoặc bỏ ảnh.') }
      }
      if (!mounted.current) { if (photoId) await removePhoto(photoId); return }
      let next: Visit[]
      try { next = appendVisit({ id, placeId: place.id, lat, lng, note: note.trim(), createdAt: new Date().toISOString(), photoId }) }
      catch { if (photoId) await removePhoto(photoId); throw new Error('Không lưu được nhật ký. Hãy kiểm tra dung lượng và quyền lưu trữ.') }
      saved(next); setNote(''); setFile(null); if (input.current) input.current.value = ''
      status(`Đã check-in tại ${place.name}.`)
    } catch (e) { if (mounted.current) status(e instanceof Error ? e.message : 'Không thể lưu check-in. Hãy thử lại.') }
    finally { if (mounted.current) setBusy(false) }
  }
  return <section className="food-panel"><p className="eyebrow">ĐÓNG DẤU HÀNH TRÌNH</p><h2>Ghi một kỷ niệm</h2><p>Chỉ xin GPS khi bạn bấm check-in. Nhật ký và ảnh lưu trên trình duyệt này, không đồng bộ giữa các máy.</p>
    <form onSubmit={e => { e.preventDefault(); void checkIn() }}><fieldset disabled={busy} className="journal-fields"><label>Điểm đến<select value={placeId} onChange={e => select(e.target.value)}><option value="">Tự nhận điểm gần nhất (trong 8 km)</option>{destinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label>Ghi chú (không bắt buộc)<textarea maxLength={140} value={note} onChange={e => setNote(e.target.value)} /></label><label>Ảnh kỷ niệm · tối đa 8 MB<input ref={input} type="file" accept="image/*" onChange={e => { setFile(e.target.files?.[0] ?? null); status('') }} /></label>
      {file && <button type="button" className="food-link" onClick={() => { setFile(null); if (input.current) input.current.value = '' }}>Bỏ ảnh</button>}
      <button className="button button-primary" disabled={!!issue || busy}><LocateFixed size={17} />Check-in GPS</button></fieldset></form><p role="status">{issue || message}</p></section>
}
export function Thumbnail({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let active = true, url = ''
    getPhoto(id).then(blob => { if (active && blob instanceof Blob) { url = URL.createObjectURL(blob); setSrc(url) } }).catch(() => { /* A missing local photo must not hide the visit. */ })
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [id])
  return src ? <img className="journal-photo" src={src} alt="Ảnh kỷ niệm của chuyến đi" loading="lazy" /> : <small>Ảnh chưa hiển thị được.</small>
}
function ShareButton({ name }: { name: string }) {
  const [message, setMessage] = useState('')
  async function share() {
    const text = `Mình vừa ghé ${name} với Quảng Ngãi GO.`, url = new URL(import.meta.env.BASE_URL, location.origin).href
    if (navigator.share) {
      try { await navigator.share({ title: 'Kỷ niệm Quảng Ngãi', text, url }); setMessage('Đã chia sẻ kỷ niệm.'); return }
      catch (e) { if (e instanceof DOMException && e.name === 'AbortError') { setMessage(''); return } }
    }
    try { await navigator.clipboard.writeText(`${text} ${url}`); setMessage('Đã sao chép lời chia sẻ.') } catch { setMessage(`Bạn có thể sao chép: ${text} ${url}`) }
  }
  return <div><button className="food-link" onClick={share}><Share2 size={15} /> Chia sẻ kỷ niệm</button><small role="status">{message}</small></div>
}
export function Journal() {
  const [visits, setVisits] = useState(readVisits)
  useEffect(() => {
    function refresh(e: StorageEvent) { if (!e.key || e.key === journalKey) setVisits(readVisits()) }
    window.addEventListener('storage', refresh); return () => window.removeEventListener('storage', refresh)
  }, [])
  const favorites = useFavorites()
  const stamps = [...badges(visits), {name:'Thực khách đất Quảng',open:favorites.some(f => f.kind === 'eatery')}]
  return <div className="journal"><CheckInForm saved={setVisits} /><section className="food-panel journal-stamps"><p className="eyebrow">BỘ SƯU TẬP · {stamps.filter(s => s.open).length}/{stamps.length}</p><h2>Huy hiệu của bạn</h2><ul className="journal-badges">{stamps.map(s => <li key={s.name} data-open={s.open}>{s.open ? <Award size={18} /> : <LockKeyhole size={16} />}<span>{s.name}</span><small>{s.open ? 'Đã mở' : 'Còn khóa'}</small></li>)}</ul></section>
    <Link className="food-link" to="/toi/recap">Xem Recap chuyến đi · Premium →</Link><section className="food-panel"><h2>Bản đồ nơi đã đến</h2>{visits.length ? <Suspense fallback={<p>Đang mở bản đồ…</p>}><VisitMap visits={visits} /></Suspense> : <p>Điểm đầu tiên sẽ xuất hiện sau khi bạn check-in.</p>}</section>
    <section className="food-panel"><p className="eyebrow">{visits.length} KỶ NIỆM · {new Set(visits.map(v => v.placeId)).size} ĐIỂM ĐẾN</p><h2>Những lần ghé thăm</h2>{!visits.length && <p>Chưa có kỷ niệm nào trên máy này.</p>}<ol>{visits.map(v => {
      const place = destinations.find(d => d.id === v.placeId)!
      return <li key={v.id} className="journal-entry"><time dateTime={v.createdAt}>{new Date(v.createdAt).toLocaleString('vi-VN')}</time><h3><Link to={`/diem-den/${v.placeId}`}>{place.name}</Link></h3><small>Cách mốc sổ tay {kmFrom(v.lat, v.lng, place.coordinates).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km</small>{v.note && <p>{v.note}</p>}{v.photoId && <Thumbnail id={v.photoId} />}<ShareButton name={place.name} /></li>
    })}</ol></section></div>
}