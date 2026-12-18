import { translate, useLocale } from '../../lib/locale'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { NavigationPanel } from './navigation/navigation'
import { partners as samplePartners } from '../../lib/catalog'
import { Map as FlatMap, Mountain, TrafficCone, Navigation, Search, X } from 'lucide-react'
import mb, { type Marker } from 'mapbox-gl'
import { useMap, lngLat } from './use-map'
import { MapStatus } from './map-status'
import { point } from '../../lib/coordinates'
import {usePins,usePartners} from '../../lib/catalog'
import { categoryLabels as categories } from '../../data/map-catalog'
import type { MapPin } from '../../data/map-catalog'
import './map.css'
import { adminUnits } from '../../data/admin-units'
import { normalizeVietnamese } from '../../lib/search'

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

const kinds = Object.keys(categories) as (keyof typeof categories)[]

function openNow(hours:string){const match=hours.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);if(!match)return hours==='Cả ngày';const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'}).format(new Date());return match[1]<=match[2]?now>=match[1]&&now<match[2]:now>=match[1]||now<match[2]}
export default function MapExplorer({online,setInTrip}:{online:boolean;setInTrip:(active:boolean)=>void}) {
  const { t } = useLocale()
  const [params]=useSearchParams()
  const [trip,setTrip]=useState<MapPin>()

  const destinations=usePins(),{rows:partners}=usePartners()
  const [near,setNear]=useState(false),[open,setOpen]=useState(false)
  const { canvas, map, mode, setMode, status, retry, locate, position, message, suspendLocation } = useMap()
  const [enabled, setEnabled] = useState(kinds)
  const [region, setRegion] = useState(''), [query, setQuery] = useState(params.get('q')??'')
  const visible = useMemo<MapPin[]>(() => {
    const text = normalizeVietnamese(query.trim())
    return destinations.filter(d => point(d.coordinates?.[0], d.coordinates?.[1]) && enabled.includes(d.category)
      && (!near || !position || mb.LngLat.convert(lngLat(position)).distanceTo(mb.LngLat.convert(lngLat(d.coordinates))) <= 10000)
      && (!open || openNow(String(partners.find(p => p.id === d.id)?.hours ?? '')))
      && (!region || d.region === region)
      && normalizeVietnamese([d.name, d.area, ...d.tags, translate('en', d.name), ...d.tags.map(tag => translate('en',tag))].join(' ')).includes(text))
  }, [enabled, region, query,destinations,near,open,position,partners])
  const [selectedId, select] = useState<string|undefined>(params.get('place')??undefined)
  const selected = visible.find(d => d.id === selectedId)
  const [focus, setFocus]=useState(!!params.get('place') || !!params.get('q'))
  useEffect(()=>{
    const match=selected ?? (!selectedId && visible.length===1 ? visible[0] : undefined)
    if (!focus || !match || !map || status!=='ready') return
    const frame=requestAnimationFrame(()=>{
      select(match.id); setFocus(false)
      map.flyTo({center:lngLat(match.coordinates),zoom:14,duration:500})
    })
    return ()=>cancelAnimationFrame(frame)
  },[focus,selected,selectedId,map,status,visible])
  const partner=partners.find(p=>p.id===selected?.id)
  useEffect(() => {
    if (!map) return
    const markers: Marker[] = []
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
      const el = document.createElement('button')
      el.type = 'button'; el.title = t(place.name); el.setAttribute('aria-label', t(place.name))
      el.className = `atlas-pin ${key}${place === selected ? ' chosen' : ''}`
      el.innerHTML = html
      el.onclick = () => {
        select(place.id)
        map.flyTo({ center: lngLat(place.coordinates), zoom: Math.max(13, map.getZoom()), duration: 750 })
      }
      markers.push(new mb.Marker({ element: el, anchor: 'bottom', offset: [offset, 0] }).setLngLat(lngLat(place.coordinates)).addTo(map))
    }
    return () => { markers.forEach(marker => marker.remove()) }
  }, [visible, selected, map, t])
  const image = selected?.coverUrl || selected?.imageUrl || partner?.imageUrl

  return <section className="container atlas">
    <header className="atlas-heading"><p className="eyebrow">{t("SỔ TAY KHÁM PHÁ · QUẢNG NGÃI")}</p><h1>{t("Bản đồ điểm đến")}</h1></header>
    <div className="atlas-grid"><div>
      <div className={`map-stage atlas-stage${trip?' on-trip':''}`} data-style={mode}>
        <div className="atlas-canvas" ref={canvas} aria-label={t("Bản đồ các điểm đến Quảng Ngãi. Dùng con lăn chuột để thu phóng.")} role="region" />
        {map && trip && <NavigationPanel map={map} online={online} place={trip} suspend={suspendLocation} locations={destinations}
          address={partners.find(p=>p.id===trip.id)?.address || trip.area}
          approximate={samplePartners.some(p=>p.id===trip.id && p.coordinates.join()===trip.coordinates.join())}
          close={review=>{select(review?trip.id:undefined);setTrip(undefined);setInTrip(false)}}/>}
        <div className="atlas-filters">
          <div className="atlas-search glass">
            <Search size={18} />
            <input type="search" name="location" list="units" aria-label={t("Tìm địa điểm")} placeholder={t("Tìm địa điểm")} value={query} onChange={e => setQuery(e.target.value)} />
            <datalist id="units">{adminUnits.map(u => <option key={u.code} value={u.name} />)}</datalist>
            <select aria-label={t("Vùng")} value={region} onChange={e => setRegion(e.target.value)}>
              <option value="">{t("Cả tỉnh")}</option><option value="bien-dao">{t("Biển đảo")}</option><option value="dong-bang-do-thi">{t("Đồng bằng – đô thị")}</option><option value="nui-rung">{t("Núi rừng")}</option>
            </select>
          </div>
          <div className="atlas-chips" role="group" aria-label={t("Lọc theo danh mục")}>
            <button className="glass" aria-pressed={near} onClick={() => { if (!near && !position) locate(); setNear(!near) }}>{t("Gần tôi · 10 km")}</button>
            <button className="glass" aria-pressed={open} onClick={() => setOpen(!open)}>{t("Đang mở cửa")}</button>
            <button className="glass" aria-pressed={enabled.length === kinds.length} onClick={() => setEnabled(kinds)}>{t("Tất cả")}</button>
            {kinds.map(kind => <button className="glass" key={kind} aria-pressed={enabled.length !== kinds.length && enabled.includes(kind)} onClick={() => setEnabled(previous => {
              if (previous.length === kinds.length) return [kind]
              if (!previous.includes(kind)) return [...previous, kind]
              return previous.length === 1 ? kinds : previous.filter(k => k !== kind)
            })}><i className={`atlas-dot ${kind}`} />{t(categories[kind])}</button>)}
          </div>
        </div>
        <div className="atlas-modes glass" role="group" aria-label={t("Chế độ bản đồ")}>
          {([{ id: 'flat', label: '2D', Icon: FlatMap }, { id: 'terrain', label: '3D', Icon: Mountain }, { id: 'traffic', label: 'Giao thông', Icon: TrafficCone }] as const).map(({id,label,Icon}) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}><Icon size={16}/>{t(label)}</button>)}
        </div>
        {mode === 'traffic' && <div className="atlas-legend glass">{['Thông thoáng','Đông','Ùn ứ','Kẹt xe'].map((label,i) => <span key={label}><i style={{background:['#12824c','#eab308','#ea7414','#ac182c'][i]}}/>{t(label)}</span>)}</div>}
        <MapStatus status={status} retry={retry} />
        {selected && !trip && <article className="atlas-preview glass" key={selected.id} aria-live="polite">
          <div className={`atlas-photo ${symbol(selected)}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d={symbols[symbol(selected)]}/></svg>
            {image && <img src={image} alt="" key={image} onError={event => { event.currentTarget.hidden = true }} />}
          </div>
          <div><small>{t(categories[selected.category])}</small><h2>{t(selected.name)}</h2>
            <small>{selected.area}{selected.ticket?.label && ` · ${t(selected.ticket.label)}`}</small>
          </div>
          <button type="button" className="atlas-close" aria-label={t("Đóng xem trước")} onClick={() => select(undefined)}><X size={18}/></button>
          <footer>{selected.href && <Link to={selected.href}>{t("Xem chi tiết")}</Link>}
            <button type="button" className="atlas-directions" disabled={status!=='ready'} onClick={()=>{setTrip(selected);setInTrip(true)}}><Navigation size={15}/>{t("Chỉ đường")}</button>
          </footer>
        </article>}
      </div>
      <p role="status">{focus && selectedId && !selected ? 'Chưa có tọa độ cho địa điểm này.' : t(message) || (!visible.length && t("Chưa có điểm phù hợp. Thử vùng khác hoặc xóa từ khóa."))}</p>
    </div></div>
  </section>
}
