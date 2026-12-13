import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LocateFixed, Navigation } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {usePins,usePartners,safeLink} from '../../lib/catalog'
import {CheckIn} from '../food/check-in'
import {ReviewBlock} from '../food/feedback'
import { categoryLabels as categories } from '../../data/map-catalog'
import type { Destination } from '../../types/destination'
import './map.css'
import { adminUnits } from '../../data/admin-units'
import { normalizeVietnamese } from '../../lib/search'
import { ReportWrongInfo } from '../food/feedback'

type Point = Destination['coordinates']
const reference: Point = [15.12, 108.8]

const kinds = Object.keys(categories) as (keyof typeof categories)[]
const distanceFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function openNow(hours:string){const match=hours.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);if(!match)return hours==='Cả ngày';const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'}).format(new Date());return match[1]<=match[2]?now>=match[1]&&now<match[2]:now>=match[1]||now<match[2]}
export default function MapExplorer() {
  const destinations=usePins(),{rows:partners}=usePartners()
  const [near,setNear]=useState(false),[open,setOpen]=useState(false)
  const [position, setPosition] = useState<Point | null>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const [enabled, setEnabled] = useState(kinds)
  const [region, setRegion] = useState(''), [query, setQuery] = useState('')
  const visible = useMemo(() => destinations.filter(d => enabled.includes(d.category) && (!near || (position && L.latLng(position).distanceTo(d.coordinates)<=10000)) && (!open || openNow(partners.find(p=>p.id===d.id)?.hours??'')) && (!region || d.region === region) && normalizeVietnamese([d.name, d.area, ...d.tags].join(' ')).includes(normalizeVietnamese(query))), [enabled, region, query,destinations,near,open,position,partners])
  const [selectedId, select] = useState(destinations[0]?.id)
  const selected = visible.find(d => d.id === selectedId) ?? visible[0]
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  const [tileError, setTileError] = useState(false)

  const partner=partners.find(p=>p.id===selected?.id)
  function resetView() { if(destinations.length) map.current?.fitBounds(L.latLngBounds(destinations.map(d=>d.coordinates)), { padding: [30, 30] }) }

  useEffect(() => {
    const element = canvas.current!
    const instance = L.map(element, { scrollWheelZoom: false })
    map.current = instance
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setTileError(true)).addTo(instance)
    instance.setView(reference,8)
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(element)
    return () => { observer.disconnect(); map.current = null; instance.remove() }
  }, [])

  useEffect(() => {
    if (!map.current) return
    const group = L.layerGroup().addTo(map.current)
    for (const place of visible) {
      const index = ({'quan-an':'🍲','ca-phe':'☕','luu-tru':'⌂','lang-cong-dong':'♧','dac-san':'✦','di-tich':'♜','khu-du-lich':'⚑','khu-vui-choi':'☀'})[place.category]
      const icon = L.divIcon({ className: `atlas-pin ${place.kind}${place === selected ? ' chosen' : ''}`, html: String(index), iconSize: [32, 32], iconAnchor: [16, 16] })
      const tooltip=document.createElement('span');tooltip.textContent=place.name
      L.marker(place.coordinates, { icon, title: place.name, alt: place.name, zIndexOffset: place === selected ? 200 : 0 })
        .bindTooltip(tooltip).on('click', () => select(place.id)).addTo(group)
    }
    return () => { group.remove() }
  }, [visible, selected,destinations])

  useEffect(() => {
    if (!position || !map.current) return
    const marker = L.marker(position, { title: 'Vị trí của bạn', alt: 'Vị trí của bạn', zIndexOffset: 500,
      icon: L.divIcon({ className: 'atlas-user', iconSize: [18, 18] }),
    }).bindTooltip('Vị trí của bạn').addTo(map.current)
    map.current.setView(position, 13)
    return () => { marker.remove() }
  }, [position])

  function locate() {
    if (!window.isSecureContext) { setMessage('Cần mở trang qua HTTPS hoặc localhost để dùng GPS.'); return }
    if (!navigator.geolocation) { setMessage('Trình duyệt không hỗ trợ định vị.'); return }
    setLocating(true); setMessage('Đang xác định vị trí…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!map.current) return
      setLocating(false)
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) { setMessage('Tọa độ GPS không hợp lệ.'); return }
      setPosition([coords.latitude, coords.longitude]); setMessage('Đã đánh dấu vị trí của bạn.')
    }, error => {
      if (!map.current) return
      setLocating(false); setMessage(error.code === 1 ? 'Quyền vị trí bị từ chối. Hãy cho phép trong cài đặt trình duyệt.' : error.code === 3 ? 'GPS hết thời gian chờ. Hãy thử lại.' : 'Không xác định được vị trí. Hãy kiểm tra GPS rồi thử lại.')
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
  }

  const directions = new URLSearchParams({ api: '1', destination: selected?.coordinates.join(',') ?? '' })
  if (position) directions.set('origin', position.join(','))

  return <section className="container atlas">
    <p className="eyebrow">SỔ TAY KHÁM PHÁ · QUẢNG NGÃI</p><h1>Bản đồ điểm đến</h1>
    <div className="atlas-tools"><label>Vùng <select value={region} onChange={e => setRegion(e.target.value)}><option value="">Cả tỉnh</option><option value="bien-dao">Biển đảo</option><option value="dong-bang-do-thi">Đồng bằng – đô thị</option><option value="nui-rung">Núi rừng</option></select></label><label>Địa danh <input list="units" placeholder="Tên mới hoặc tên cũ" value={query} onChange={e => setQuery(e.target.value)} /></label><datalist id="units">{adminUnits.map(u => <option key={u.code} value={u.name} />)}</datalist></div>
    <div className="atlas-tools" role="group" aria-label="Lọc theo danh mục">{kinds.map(kind => <button key={kind} aria-pressed={enabled.includes(kind)} onClick={() => setEnabled(previous => previous.includes(kind) ? previous.filter(k => k !== kind) : [...previous, kind])}><i className={`atlas-dot ${kind}`} />{categories[kind]}</button>)}</div>
    <div className="atlas-tools"><button aria-pressed={open} onClick={()=>setOpen(!open)}>Đang mở cửa</button><button aria-pressed={near} onClick={()=>{setNear(!near);if(!near&&!position)locate()}}>Gần tôi · 10 km</button></div><div className="atlas-grid"><div>
      <div className="atlas-canvas" ref={canvas} aria-label="Bản đồ các điểm đến Quảng Ngãi" role="region" />
      {tileError && <p role="status">Một số ô bản đồ nền không tải được. Bạn vẫn có thể chọn điểm từ danh sách.</p>}
      <div className="atlas-tools"><button onClick={locate} disabled={locating}><LocateFixed size={17} />Vị trí của tôi</button><button onClick={resetView}>Về Quảng Ngãi</button></div>
      <p role="status">{message}</p>
    </div><aside className="atlas-panel"><p className="eyebrow">ĐIỂM MẪU TRÊN BẢN ĐỒ · {visible.length}</p>
      {visible.map(place => <button key={place.id} className="atlas-row" aria-pressed={place === selected} onClick={() => { select(place.id); map.current?.setView(place.coordinates, 12) }}><span className={`atlas-number ${place.kind}`}>{destinations.indexOf(place) + 1}</span>{place.name}</button>)}
      {selected ? <div className="atlas-detail" aria-live="polite"><small>{categories[selected.category]} · {selected.area}</small><h2>{selected.name}</h2><p>{selected.ticket.label}</p>
        <p><strong>{distanceFormat.format(L.latLng(position ?? reference).distanceTo(selected.coordinates) / 1000)} km</strong> đường chim bay từ {position ? 'vị trí của bạn' : 'mốc trung tâm TP. Quảng Ngãi'}.</p>
        <div className="atlas-tools"><a className="atlas-directions" href={`https://www.google.com/maps/dir/?${directions}`} target="_blank" rel="noopener noreferrer"><Navigation size={16} />Chỉ đường</a>{selected.href && <Link to={selected.href}>Chi tiết</Link>}</div>
        {selected.mountainPass && <p>Đường đèo lên Măng Đen nhiều cua, tránh đi khi sương dày.</p>}<p>Ước tính {Math.ceil(L.latLng(position ?? reference).distanceTo(selected.coordinates) / 1000 * (selected.mountainPass ? 1.8 / 30 : 1.35 / 40) * 60)} phút theo địa hình, chưa gồm chờ tàu và dừng nghỉ.</p><ReportWrongInfo key={selected.id} id={selected.id} />{partner&&<section><strong>{partner.sponsored?'✦ Tài trợ · ':''}{partner.hours}</strong><p>{partner.menu.map(m=>`${m.name}: ${m.priceVnd?.toLocaleString('vi-VN')??'Hỏi quán'}${m.priceVnd===null?'':' ₫'}`).join(' · ')}</p><p>Google Maps: {partner.googleRating?`${partner.googleRating} ★ (${partner.googleReviewCount??0} đánh giá)`:'Chưa có điểm đối chiếu'} {safeLink(partner.googleMapsUrl)&&<a href={safeLink(partner.googleMapsUrl)}>Xem trên Google Maps ↗</a>}</p></section>}<CheckIn key={`check-${selected.id}`} id={selected.id} coordinates={selected.coordinates}/><ReviewBlock key={`review-${selected.id}`} id={selected.id}/><small>Tọa độ: {selected.coordinates.join(', ')}.</small>
      </div> : <p>Chưa có điểm mẫu phù hợp. Thử vùng khác hoặc xóa từ khóa.</p>}
    </aside></div>
  </section>
}