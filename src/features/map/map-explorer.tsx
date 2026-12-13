import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Compass, Layers, LocateFixed, Navigation, Search, Star, X } from 'lucide-react'
import L from 'leaflet'
import { useMap, type Style } from './use-map'
import { MapStatus } from './map-status'
import { center as reference, point, type Point } from '../../lib/coordinates'
import {usePins,usePartners,safeLink} from '../../lib/catalog'
import {CheckIn} from '../food/check-in'
import {ReviewBlock} from '../food/feedback'
import { categoryLabels as categories } from '../../data/map-catalog'
import type { MapPin } from '../../data/map-catalog'
import './map.css'
import { adminUnits } from '../../data/admin-units'
import { normalizeVietnamese } from '../../lib/search'
import { ReportWrongInfo } from '../food/feedback'

const symbols = {
  'quan-an': 'M4 3v6q3 4 6 0V3M7 3v18M19 21V3q-5 2-5 11h5',
  'ca-phe': 'M3 8h14v6q0 6-7 6t-7-6zM17 9h2a3 3 0 010 6h-2M6 3v2m4-2v2m4-2v2',
  'luu-tru': 'M3 20V5m0 11h18v4m0-4v-4q0-3-3-3h-6v7M7 9a2 2 0 100 4 2 2 0 100-4',
  'lang-cong-dong': 'M2 11l10-8 10 8M5 10v10h14V10M10 20v-6h4v6',
  'dac-san': 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  'di-tich': 'M2 9l10-6 10 6H2M6 12v6m6-6v6m6-6v6M3 21h18',
  'khu-du-lich': 'M2 20L10 4l5 10 3-5 5 11zM7 10l3 2 3-2',
  'khu-vui-choi': 'M12 21V9M6 21h12M3 9l9-6 9 6M3 9q2 6 6 0 3 6 6 0 4 6 6 0',
  sea: 'M2 10q3-3 7 0t7 0 6 0M2 15q3-3 7 0t7 0 6 0M2 20q3-3 7 0t7 0 6 0M8 6a4 4 0 018 0',
}
function symbol(place: MapPin) {
  return place.category === 'khu-du-lich' && place.region === 'bien-dao' ? 'sea' : place.category
}
function animate() { return !matchMedia('(prefers-reduced-motion: reduce)').matches }

const kinds = Object.keys(categories) as (keyof typeof categories)[]
const distanceFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function openNow(hours:string){const match=hours.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);if(!match)return hours==='Cả ngày';const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'}).format(new Date());return match[1]<=match[2]?now>=match[1]&&now<match[2]:now>=match[1]||now<match[2]}
export default function MapExplorer() {
  const destinations=usePins(),{rows:partners}=usePartners()
  const [near,setNear]=useState(false),[open,setOpen]=useState(false)
  const [position, setPosition] = useState<Point | null>(null)
  const { canvas, map, style, setStyle, status, retry } = useMap()
  const detail = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(kinds)
  const [region, setRegion] = useState(''), [query, setQuery] = useState('')
  const visible = useMemo<MapPin[]>(() => {
    const text = normalizeVietnamese(query.trim())
    return destinations.filter(d => enabled.includes(d.category)
      && (!near || !position || L.latLng(position).distanceTo(d.coordinates) <= 10000)
      && (!open || openNow(String(partners.find(p => p.id === d.id)?.hours ?? '')))
      && (!region || d.region === region)
      && normalizeVietnamese([d.name, d.area, ...d.tags].join(' ')).includes(text))
  }, [enabled, region, query,destinations,near,open,position,partners])
  const [selectedId, select] = useState<string>()
  const preview = visible.find(d => d.id === selectedId)
  const selected = preview ?? visible[0]
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')

  const partner=partners.find(p=>p.id===selected?.id)
  function choose(instance: L.Map, place: MapPin) {
    select(place.id)
    instance.flyTo(place.coordinates, Math.max(13, instance.getZoom()), { duration: .75, animate: animate() })
  }

  useEffect(() => {
    const instance = map.current!
    const group = L.layerGroup().addTo(instance)
    // Fan out coincident icons in screen pixels, keeping their geographic anchors intact.
    const stacks = new Map<string, MapPin[]>()
    for (const place of visible) {
      const key = place.coordinates.join(',')
      const stack = stacks.get(key)
      if (stack) stack.push(place)
      else stacks.set(key, [place])
    }
    for (const place of visible) {
      const key = symbol(place)
      const stack = stacks.get(place.coordinates.join(','))!
      const offset = (stack.indexOf(place) - (stack.length - 1) / 2) * 42
      const html = `<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[key]}"/></svg></span>`
      const icon = L.divIcon({ className: `atlas-pin ${key}${place === preview ? ' chosen' : ''}`, html, iconSize: [36, 36], iconAnchor: [18 - offset, 40], tooltipAnchor: [offset, -24] })
      const tooltip=document.createElement('span');tooltip.textContent=place.name
      L.marker(place.coordinates, { icon, title: place.name, alt: place.name, zIndexOffset: place === preview ? 1000 : 0 })
        .bindTooltip(tooltip).on('click', () => choose(instance, place)).addTo(group)
    }
    return () => { group.remove() }
  }, [visible, preview, map])

  useEffect(() => {
    if (!position || !map.current) return
    const marker = L.marker(position, { title: 'Vị trí của bạn', alt: 'Vị trí của bạn', zIndexOffset: 500,
      icon: L.divIcon({ className: 'atlas-user', iconSize: [18, 18] }),
    }).bindTooltip('Vị trí của bạn').addTo(map.current)
    map.current.flyTo(position, 13, { duration: .75, animate: animate() })
    return () => { marker.remove() }
  }, [position, map])

  function locate(filter = false) {
    if (!window.isSecureContext) { setMessage('Cần mở trang qua HTTPS hoặc localhost để dùng GPS.'); return }
    if (!navigator.geolocation) { setMessage('Trình duyệt không hỗ trợ định vị.'); return }
    setLocating(true); setMessage('Đang xác định vị trí…')
    try { navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!map.current) return
      setLocating(false)
      const valid = point(coords.latitude, coords.longitude)
      if (!valid) { setMessage('Tọa độ GPS không hợp lệ.'); return }
      if (filter) setNear(true)
      select(undefined)
      setPosition(valid); setMessage('Đã đánh dấu vị trí của bạn.')
    }, error => {
      if (!map.current) return
      setLocating(false); setMessage(error.code === 1 ? 'Quyền vị trí bị từ chối. Hãy cho phép trong cài đặt trình duyệt.' : error.code === 3 ? 'GPS hết thời gian chờ. Hãy thử lại.' : 'Không xác định được vị trí. Hãy kiểm tra GPS rồi thử lại.')
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
    } catch { setLocating(false); setMessage('Trình duyệt không cho phép định vị.') }
  }

  const directions = new URLSearchParams({ api: '1', destination: selected?.coordinates.join(',') ?? '' })
  if (position) directions.set('origin', position.join(','))
  const rating = [selected?.webRatingAvg, selected?.rating, selected?.googleRating, partner?.googleRating].map(Number).find(n => n > 0 && n <= 5)
  const image = selected?.coverUrl || selected?.imageUrl || partner?.imageUrl
  const route = `https://www.google.com/maps/dir/?${directions}`

  return <section className="container atlas">
    <p className="eyebrow">SỔ TAY KHÁM PHÁ · QUẢNG NGÃI</p><h1>Bản đồ điểm đến</h1>
    <div className="atlas-grid"><div>
      <div className="map-stage atlas-stage" data-style={style}>
        <div className="atlas-canvas" ref={canvas} aria-label="Bản đồ các điểm đến Quảng Ngãi. Dùng con lăn chuột để thu phóng." role="region" />
        <div className="atlas-filters">
          <div className="atlas-search glass">
            <Search size={18} />
            <input type="search" list="units" aria-label="Tìm địa điểm" placeholder="Tìm địa điểm" value={query} onChange={e => setQuery(e.target.value)} />
            <datalist id="units">{adminUnits.map(u => <option key={u.code} value={u.name} />)}</datalist>
            <select aria-label="Vùng" value={region} onChange={e => setRegion(e.target.value)}>
              <option value="">Cả tỉnh</option><option value="bien-dao">Biển đảo</option><option value="dong-bang-do-thi">Đồng bằng – đô thị</option><option value="nui-rung">Núi rừng</option>
            </select>
          </div>
          <div className="atlas-chips" role="group" aria-label="Lọc theo danh mục">
            <button className="glass" aria-pressed={near} disabled={locating} onClick={() => !position ? locate(true) : setNear(!near)}>Gần tôi · 10 km</button>
            <button className="glass" aria-pressed={open} onClick={() => setOpen(!open)}>Đang mở cửa</button>
            <button className="glass" aria-pressed={enabled.length === kinds.length} onClick={() => setEnabled(kinds)}>Tất cả</button>
            {kinds.map(kind => <button className="glass" key={kind} aria-pressed={enabled.length !== kinds.length && enabled.includes(kind)} onClick={() => setEnabled(previous => {
              if (previous.length === kinds.length) return [kind]
              if (!previous.includes(kind)) return [...previous, kind]
              return previous.length === 1 ? kinds : previous.filter(k => k !== kind)
            })}><i className={`atlas-dot ${kind}`} />{categories[kind]}</button>)}
          </div>
        </div>
        <div className="atlas-actions glass">
          <button title="Về trung tâm Quảng Ngãi" aria-label="Về trung tâm Quảng Ngãi" onClick={() => { select(undefined); map.current?.flyTo(reference, 12, { animate: animate(), duration: .8 }) }}><Compass size={20}/></button>
          <button title="Vị trí của tôi" aria-label="Vị trí của tôi" onClick={() => locate()} disabled={locating}><LocateFixed size={20}/></button>
          <label title="Đổi giao diện bản đồ"><Layers size={20}/><select aria-label="Đổi giao diện bản đồ" value={style} onChange={e => setStyle(e.target.value as Style)}>
            <option value="light">Sáng</option><option value="satellite">Vệ tinh</option>
          </select></label>
        </div>
        <MapStatus status={status} retry={retry} />
        {selected && <article className="atlas-preview glass" key={selected.id} aria-hidden={!preview} inert={!preview} aria-live="polite">
          <div className={`atlas-photo ${symbol(selected)}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d={symbols[symbol(selected)]}/></svg>
            {image && <img src={image} alt="" key={image} onError={event => { event.currentTarget.hidden = true }} />}
          </div>
          <div><small>{categories[selected.category]}</small><h2>{selected.name}</h2>
            <small><Star size={13} fill="#f8b838" stroke="#b97800"/>{rating || 'Chưa đánh giá'}{position && ` · ${distanceFormat.format(L.latLng(position).distanceTo(selected.coordinates) / 1000)} km`}</small>
          </div>
          <button className="atlas-close" aria-label="Đóng xem trước" onClick={() => select(undefined)}><X size={18}/></button>
          <footer>{selected.href ? <Link to={selected.href}>Xem chi tiết</Link> : <button onClick={() => detail.current?.scrollIntoView({ block: 'center' })}>Xem chi tiết</button>}
            <a className="atlas-directions" aria-label="Chỉ đường Google Maps" href={route} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>Chỉ đường</a>
          </footer>
        </article>}
      </div>
      <p role="status">{message}</p>
    </div><aside className="atlas-panel"><p className="eyebrow">ĐỊA ĐIỂM · {visible.length}</p>
      <div className="atlas-results">{visible.map((place, i) => <button key={place.id} className="atlas-row" aria-pressed={place === preview} onClick={() => {
        choose(map.current!, place)
        canvas.current?.parentElement?.scrollIntoView({ block: 'center', behavior: animate() ? 'smooth' : 'instant' })
      }}><span className={`atlas-number ${symbol(place)}`}>{i + 1}</span>{place.name}</button>)}</div>
      {selected ? <div className="atlas-detail" ref={detail} aria-live="polite"><small>{categories[selected.category]} · {selected.area}</small><h2>{selected.name}</h2><p>{selected.ticket?.label}</p>
        <p><strong>{distanceFormat.format(L.latLng(position ?? reference).distanceTo(selected.coordinates) / 1000)} km</strong> đường chim bay từ {position ? 'vị trí của bạn' : 'mốc trung tâm TP. Quảng Ngãi'}.</p>
        <div className="atlas-tools"><a className="atlas-directions" href={route} target="_blank" rel="noopener noreferrer"><Navigation size={16} />Chỉ đường</a>{selected.href && <Link to={selected.href}>Chi tiết</Link>}</div>
        {selected.mountainPass && <p>Đường đèo lên Măng Đen nhiều cua, tránh đi khi sương dày.</p>}<p>Ước tính {Math.ceil(L.latLng(position ?? reference).distanceTo(selected.coordinates) / 1000 * (selected.mountainPass ? 1.8 / 30 : 1.35 / 40) * 60)} phút theo địa hình, chưa gồm chờ tàu và dừng nghỉ.</p><ReportWrongInfo key={selected.id} id={selected.id} />{partner&&<section><strong>{partner.sponsored?'✦ Tài trợ · ':''}{partner.hours}</strong><p>{partner.menu.map(m=>`${m.name}: ${m.priceVnd?.toLocaleString('vi-VN')??'Hỏi quán'}${m.priceVnd===null?'':' ₫'}`).join(' · ')}</p><p>Google Maps: {partner.googleRating?`${partner.googleRating} ★ (${partner.googleReviewCount??0} đánh giá)`:'Chưa có điểm đối chiếu'} {safeLink(partner.googleMapsUrl)&&<a href={safeLink(partner.googleMapsUrl)}>Xem trên Google Maps ↗</a>}</p></section>}<CheckIn key={`check-${selected.id}`} id={selected.id} coordinates={selected.coordinates}/><ReviewBlock key={`review-${selected.id}`} id={selected.id}/><small>Tọa độ: {selected.coordinates.join(', ')}.</small>
      </div> : <p>Chưa có điểm phù hợp. Thử vùng khác hoặc xóa từ khóa.</p>}
    </aside></div>
  </section>
}