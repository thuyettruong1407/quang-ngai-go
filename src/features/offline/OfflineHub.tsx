import { CloudDownload, Compass, Lock, WifiOff } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../../lib/session'
import { useOfflineSync } from '../../hooks/use-offline-sync'
import { useLocalValue, writeLocal } from '../../lib/profile'
import { restore, type Trip } from '../itinerary/model'
import { OfflineMap } from './OfflineMap'
import { OfflineItinerary } from './OfflineItinerary'
import { SavedPlaces } from './SavedPlaces'
import { PremiumGateModal } from './PremiumGateModal'
import './offline.css'

type Tab = 'map' | 'trips' | 'saved'
const emergency = [{ label: 'Cứu hộ', value: '112' }, { label: 'Y tế', value: '115' }, { label: 'Cảng Sa Kỳ', value: '0255 3626 431' }]
export function OfflineHub() {
  const { profile, user, loading } = useSession(); const offline = useOfflineSync(profile); const [tab, setTab] = useState<Tab>('map'); const [gate, setGate] = useState(false)
  const localTrip = useLocalValue(`qngo:trip:v2:${user?.uid ?? 'guest'}`)
  const trips = useMemo(() => { const local = (() => { try { return localTrip ? JSON.parse(localTrip) : null } catch { return null } })(); const trip = restore(local); return trip ? [trip] : (offline.package?.itineraries ?? []).map(item => restore(item)).filter((item): item is Trip => !!item) }, [localTrip, offline.package])
  const savedPlaces = offline.package?.savedPlaces ?? []
  const checkedIn = offline.package?.checkedIn ?? profile?.visitedPlaces ?? []
  const openMap = (id: string) => { setTab('map'); window.setTimeout(() => document.getElementById(`offline-place-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0) }
  const toggleActivity = (ti: number, day: number, activity: number) => { const trip = trips[ti]; if (!trip || !user) return; const next = structuredClone(trip); next.days[day].activities[activity].done = !next.days[day].activities[activity].done; writeLocal(`qngo:trip:v2:${user.uid}`, next) }
  if (loading) return <p className="container" role="status">Đang kiểm tra gói offline…</p>
  if (!offline.online && !offline.premium) return <OfflineLocked profileExists={!!profile} />
  return <article className="container offline-hub">
    <header className="offline-hero"><div><p className="offline-eyebrow"><Compass size={15} /> QUẢNG NGÃI GO · OFFLINE HUB</p><h1>Đi xa hơn, không cần sóng.</h1><p className="offline-lead">Bản đồ, lịch trình và những điểm bạn thương đều nằm gọn trong máy.</p></div><div className="offline-hero-orbit" aria-hidden="true"><span>QNG</span><i>GO</i></div></header>
    <div className={`offline-network-banner ${offline.online ? 'is-online' : ''}`} role="status">{offline.online ? <><span>●</span> Đã có mạng trở lại</> : <><WifiOff size={15} /> Đang ngoại tuyến · Đang dùng gói Premium đã lưu</>}{offline.message && <small>{offline.message}</small>}</div>
    <section className="offline-package-bar"><div><strong>{offline.package ? 'Đã sẵn sàng ngoại tuyến' : 'Chưa tải gói dữ liệu'}</strong><span>{offline.package ? `Cập nhật lúc ${new Date(offline.package.updatedAt).toLocaleString('vi-VN')}` : 'Tải dữ liệu khi có mạng để sẵn sàng cho chuyến đi.'}</span></div><button className="button button-primary" disabled={!offline.online || offline.syncing || !offline.premium} onClick={() => void offline.download(savedPlaces, checkedIn, trips)}><CloudDownload size={16} />{offline.syncing ? 'Đang tải…' : 'Tải / cập nhật gói'}</button></section>
    {!offline.premium && offline.online && <section className="offline-premium-preview"><Lock size={20} /><div><strong>Bản đồ ngoại tuyến & lịch trình offline</strong><p>Preview giới hạn. Tính năng này chỉ mở khóa cho thành viên Premium.</p></div><button className="button" onClick={() => setGate(true)}>Nâng cấp Premium để dùng khi mất mạng</button></section>}
    {offline.premium && <nav className="offline-tabs" aria-label="Trung tâm ngoại tuyến"><button className={tab === 'map' ? 'is-active' : ''} onClick={() => setTab('map')}>Bản đồ ngoại tuyến</button><button className={tab === 'trips' ? 'is-active' : ''} onClick={() => setTab('trips')}>Lịch trình đã chọn</button><button className={tab === 'saved' ? 'is-active' : ''} onClick={() => setTab('saved')}>Sổ tay lưu trữ</button></nav>}
    {offline.premium ? <section className="offline-panel">{tab === 'map' && <OfflineMap places={offline.package?.places} savedPlaces={savedPlaces} checkedIn={checkedIn} onCheckIn={offline.queueCheckIn} />}{tab === 'trips' && <OfflineItinerary trips={trips} onToggle={toggleActivity} onOpenMap={name => { setTab('map'); window.setTimeout(() => document.querySelector('.offline-place-detail h3')?.scrollIntoView({ behavior: 'smooth' }), 0); void name }} />}{tab === 'saved' && <SavedPlaces places={offline.package?.places ?? []} savedPlaces={savedPlaces} onOpenMap={openMap} />}</section> : <section className="offline-preview-grid"><div><Compass size={28} /><h2>Trọn vẹn chuyến đi</h2><p>Khám phá bản đồ mẫu, xem quyền lợi Premium và chuẩn bị dữ liệu cho chuyến đi tiếp theo.</p></div><button className="offline-preview-map" onClick={() => setGate(true)}><Lock size={19} /><span>Bản đồ offline<br /><small>Mở khóa với Premium</small></span></button></section>}
    <footer className="offline-emergency"><strong>Thông tin khẩn cấp, luôn có sẵn</strong>{emergency.map(item => <a href={`tel:${item.value.replaceAll(' ', '')}`} key={item.label}><span>{item.label}</span><b>{item.value}</b></a>)}</footer>
    <PremiumGateModal open={gate} onClose={() => setGate(false)} />
  </article>
}

function OfflineLocked({ profileExists }: { profileExists: boolean }) { return <article className="container offline-locked"><span className="offline-locked-icon"><WifiOff size={27} /></span><p className="offline-eyebrow">CHẾ ĐỘ NGOẠI TUYẾN</p><h1>Bạn đang ngoại tuyến</h1><p>Gói offline chỉ khả dụng cho thành viên Premium đã tải dữ liệu trước chuyến đi.</p><div className="offline-emergency">{emergency.map(item => <a href={`tel:${item.value.replaceAll(' ', '')}`} key={item.label}><span>{item.label}</span><b>{item.value}</b></a>)}</div>{profileExists ? <p className="offline-hint">Kết nối mạng để kiểm tra hoặc nâng cấp gói Premium.</p> : <Link className="button button-primary" to="/uu-dai">Kết nối mạng để bắt đầu</Link>}</article> }
