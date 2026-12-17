import { ChevronLeft, ChevronRight, Clipboard, Compass, MapPin, CheckCircle2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { mapCatalog } from '../../data/map-catalog'
import type { OfflinePlace } from '../../lib/offline-db'

const coast = [[109.173,14.157],[109.205,14.186],[109.191,14.291],[109.131,14.383],[109.108,14.489],[109.061,14.564],[109.086,14.585],[109.077,14.672],[109.095,14.667],[109.037,14.784],[108.986,14.837],[108.91,15.147],[108.898,15.12],[108.876,15.14],[108.882,15.161],[108.91,15.209],[108.933,15.227],[108.932,15.254],[108.881,15.299],[108.845,15.366],[108.821,15.425],[108.743,15.407],[108.704,15.445],[108.668,15.448],[108.629,15.487]]
const x = (lng: number) => (lng - 107.89) * 360
const y = (lat: number) => (15.48 - lat) * 373
const land = `0,510 ${coast.map(([lng,lat]) => `${x(lng)},${y(lat)}`).join(' ')} 0,0`
function displayLabel(value: unknown, fallback: string) {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'label' in value) return String(value.label)
  return fallback
}

export function OfflineMap({ places = mapCatalog, savedPlaces, checkedIn, onCheckIn }: { places?: OfflinePlace[]; savedPlaces: string[]; checkedIn: string[]; onCheckIn: (id: string) => void }) {
  const [selected, setSelected] = useState(places[0]?.id ?? '')
  const [scope, setScope] = useState<'saved' | 'all'>('all')
  const [zoom, setZoom] = useState(1)
  const visible = useMemo(() => scope === 'saved' ? places.filter(p => savedPlaces.includes(p.id)) : places, [places, savedPlaces, scope])
  const pin = visible.find(p => p.id === selected) ?? visible[0] ?? places[0]
  if (!pin) return <p className="offline-empty">Chưa có địa điểm nào trong gói offline.</p>
  const index = Math.max(0, visible.findIndex(p => p.id === pin.id))
  const move = (step: number) => setSelected(visible[(index + step + visible.length) % visible.length]?.id ?? pin.id)
  const copy = () => void navigator.clipboard?.writeText(`${pin.coordinates[0].toFixed(6)}, ${pin.coordinates[1].toFixed(6)}`)
  const ticket = displayLabel(pin.ticket?.label, 'Tham khảo tại điểm')
  const hours = displayLabel(pin.hours, 'Tùy mùa / địa điểm')
  return <div className="offline-map-layout">
    <div className="offline-map-toolbar"><label>Hiển thị <select value={scope} onChange={e => setScope(e.target.value as 'saved' | 'all')}><option value="saved">Điểm trong sổ tay</option><option value="all">Toàn bộ Quảng Ngãi</option></select></label><div className="offline-stepper"><button onClick={() => move(-1)} aria-label="Điểm trước"><ChevronLeft size={18} /></button><span>{index + 1} / {visible.length}</span><button onClick={() => move(1)} aria-label="Điểm tiếp theo"><ChevronRight size={18} /></button></div></div>
    <div className="offline-map-stage"><div className="offline-map-zoom"><button onClick={() => setZoom(Math.min(2, zoom + .2))}>+</button><button onClick={() => setZoom(Math.max(.8, zoom - .2))}>−</button></div><svg viewBox="0 0 500 480" role="img" aria-label={`Bản đồ ngoại tuyến, ${pin.name}`} style={{ transform: `scale(${zoom})` }}><rect width="500" height="480" fill="#cce8ec"/><polygon points={land} fill="#e6eed9" stroke="#709c86"/><path d="M355 310 C390 280 404 250 420 230" fill="none" stroke="#f2c879" strokeWidth="2" strokeDasharray="5 5"/><text x="405" y="225" fill="#345d67">Biển Đông</text><text x="18" y="30" fill="#173a30">↑ Bắc</text><text x="365" y="340" fill="#173a30">Đặc khu Lý Sơn</text>{visible.map(p => <g key={p.id} onClick={() => setSelected(p.id)} className="offline-map-marker"><circle cx={x(p.coordinates[1])} cy={y(p.coordinates[0])} r={p.id === pin.id ? 9 : 6} stroke="white" strokeWidth="2" fill={p.id === pin.id ? '#a3401b' : '#285f4a'} /><title>{p.name}</title></g>)}<text x={Math.min(350, Math.max(12,x(pin.coordinates[1])-30))} y={y(pin.coordinates[0])-16} stroke="white" strokeWidth="3" paintOrder="stroke" fill="#173a30">{pin.name}</text></svg></div>
    <article id={`offline-place-${pin.id}`} className="offline-place-detail"><div className="offline-place-heading"><span className="offline-place-icon"><MapPin size={20} /></span><div><p className="offline-eyebrow">{pin.category} · {pin.area}</p><h3>{pin.name}</h3></div></div><div className="offline-facts"><span><strong>Chi phí</strong>{ticket}</span><span><strong>Giờ mở cửa</strong>{hours}</span><span><strong>Mẹo di chuyển</strong>{pin.tip ?? 'Kiểm tra thời tiết và lịch tàu trước khi đi.'}</span></div><p className="offline-coordinates"><Compass size={16} /> {pin.coordinates[0].toFixed(6)}, {pin.coordinates[1].toFixed(6)} <button onClick={copy}><Clipboard size={14} /> Copy tọa độ</button></p><button className="button button-primary" onClick={() => onCheckIn(pin.id)} disabled={checkedIn.includes(pin.id)}>{checkedIn.includes(pin.id) ? <><CheckCircle2 size={16} /> Đã check-in</> : 'Đánh dấu đã check-in'}</button></article>
  </div>
}
