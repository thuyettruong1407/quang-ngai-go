import { useLayoutEffect, useRef, useState } from 'react'
import { Bike, Car, Footprints, LocateFixed, Navigation, Volume2, VolumeX, X } from 'lucide-react'
import { Marker, type Map as GLMap, type MapMouseEvent } from 'mapbox-gl'
import type { MapPin } from '../../../data/map-catalog'
import { mapService } from './map-service'
import { session, initial } from './session'
import { meters, signal } from './gps'
import { normalizeVietnamese } from '../../../lib/search'
import './navigation.css'

const modes=[['driving','Ô tô',Car],['walking','Đi bộ',Footprints],['cycling','Xe đạp',Bike]] as const
const distance=(m:number)=>m>=1000?`${(m/1000).toFixed(1)} km`:`${Math.round(m)} m`
const minutes=(s:number)=>`${Math.ceil(s/60)} phút`
const clock=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit'})

export function NavigationPanel({map,place,address,approximate,online,suspend,close,locations}:{
  locations:MapPin[]
  map:GLMap; place:MapPin; address:string; approximate:boolean; online:boolean
  suspend:()=>void|(()=>void); close:(review:boolean)=>void
}) {
  const [s,set]=useState(initial)
  const [following,setFollowing]=useState(false)
  const [query,setQuery]=useState('')
  const [showModes,toggleModes]=useState(false)
  const [lat,lng]=place.coordinates
  const trip=useRef<ReturnType<typeof session>|null>(null)
  const view=useRef<ReturnType<typeof mapService>|null>(null)
  useLayoutEffect(()=>{
    const resume=suspend()
    const layer=view.current=mapService(map,[lng,lat],setFollowing)
    const journey=trip.current=session([lng,lat],set)
    return ()=>{ journey.dispose(); layer.dispose(); resume?.() }
  },[map,lng,lat,suspend])
  const p=s.progress, arrived=s.status==='arrived'
  const moving=s.status==='navigating' || s.status==='rerouting'
  const canPreview=!s.fix && (s.status==='preview' || s.status==='gps_denied' || !!s.previewFrom)
  const reading=s.fix??s.estimate
  useLayoutEffect(()=>{ if (!moving) view.current?.pause() },[moving])
  useLayoutEffect(()=>{ view.current?.position(reading,p?.displayPoint) },[reading,p?.displayPoint])
  useLayoutEffect(()=>{ view.current?.line(s.route,!moving && !arrived) },[s.route,moving,arrived])
  useLayoutEffect(()=>{ if (moving) view.current?.follow() },[moving])
  useLayoutEffect(()=>{
    if (!canPreview) return
    function pick({lngLat}:MapMouseEvent) { setQuery(''); trip.current?.preview(lngLat.wrap().toArray()) }
    map.on('click',pick)
    return ()=>{ map.off('click',pick) }
  },[map,canPreview])
  useLayoutEffect(()=>{
    if (!s.previewFrom) return
    const marker=new Marker({color:'#075cc7'}).setLngLat(s.previewFrom).addTo(map)
    return ()=>{ marker.remove() }
  },[map,s.previewFrom])
  const term=canPreview && normalizeVietnamese(query.trim())
  const matches=term ? locations.filter(d=>normalizeVietnamese(`${d.name} ${d.area} ${'address' in d?d.address:''}`).includes(term)).slice(0,5) : []
  const notice=s.gpsNotice || (s.fix && s.fix.accuracy>signal.good ? `Tín hiệu GPS yếu (~${Math.ceil(s.fix.accuracy)}m)${moving?' - Đang hiệu chỉnh theo tuyến đường':''}` : '')
  const modeButtons=<div className="journey-row" role="group" aria-label="Phương tiện">{modes.map(([key,label,Icon])=><button key={key} aria-pressed={key===s.profile} onClick={()=>{toggleModes(false);trip.current?.choose(key)}}><Icon size={18}/>{label}</button>)}</div>
  const busy=s.status==='requesting_permission'?'Đang định vị…':s.status==='loading_route'?'Đang tìm đường…':s.status==='rerouting'?'Đang tính lại tuyến…':''
  const gap=s.route ? meters(s.route.geometry.coordinates.at(-1)!,[lng,lat]) : 0
  function exit(){ if (!s.started || arrived || window.confirm('Kết thúc dẫn đường?')) close(false) }
  return <>
    {!arrived && notice && <div className="journey-signal" role="status">{notice}</div>}
    {moving && !following && <button className="journey-recenter" onClick={()=>view.current?.follow()}><LocateFixed size={18}/>Về vị trí của tôi</button>}
    <div className="journey-head" aria-live="polite">
      {moving && p && <>
        {s.fix && !p.off ? <>
          <div>{p.current.maneuver.instruction}</div>
          <strong>{distance(p.toTurn)} · {p.next.maneuver.instruction}</strong>
          {p.after && <small>Sau đó: {p.after.maneuver.instruction}</small>}
        </> : <strong>{p.off?'Bạn đang lệch tuyến':'Đang chờ tín hiệu GPS'}</strong>}
      </>}
    </div>
    <section className="journey-sheet" aria-label="Dẫn đường">
      {arrived ? <>
        <strong>{gap>30?'Đã tới cuối tuyến':'Đã đến đích'} · {place.name}</strong>
        <div>Đã đi khoảng {distance(s.traveled)} · {Math.floor(s.elapsed/60)} phút {s.elapsed%60} giây</div>
        <div className="journey-row"><button onClick={exit}>Đóng</button><button className="go" onClick={()=>close(true)}>Xem lại địa điểm</button></div>
      </> : !moving ? <>
        <div className="journey-row"><div><small>{canPreview?'Xem trước tuyến đường':'Từ vị trí GPS của bạn'}</small>
          <strong>{place.name}</strong><div>{address || place.area}</div></div>
          <button aria-label="Đóng chỉ đường" onClick={exit}><X/></button></div>
        {approximate && <small>Tọa độ đại diện khu vực. Hãy xác nhận địa chỉ trước khi đi.</small>}
        {modeButtons}
        {canPreview && <>
          <label>Chạm trên bản đồ hoặc tìm điểm xuất phát
            <input type="search" className="journey-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên địa điểm, địa chỉ trong danh mục"/>
          </label>
          {term && <div className="journey-matches">{matches.map(d=><button key={d.id} onClick={()=>{setQuery('');trip.current?.preview([d.coordinates[1],d.coordinates[0]])}}>{d.name} · {d.area}</button>)}{!matches.length && 'Không tìm thấy trong danh mục.'}</div>}
        </>}
        {s.route && <div className="journey-row"><strong>{distance(s.route.distance)} · {minutes(s.route.duration)}</strong>
          </div>}
        {(s.status==='ready' || (s.estimate && s.estimate.accuracy<=signal.usable)) && <button className="go" onClick={()=>trip.current?.start()}><Navigation size={16}/>Bắt đầu{s.estimate?' từ GPS':''}</button>}
      </> : <>
        {p && <div className="journey-row"><strong>{distance(p.remaining)} · {minutes(p.duration)}</strong>
          {!p.off && s.fix && <span>Đến {clock.format(s.fix.time+p.duration*1000)}</span>}
          {s.fix?.speed!=null && <span>{Math.round(s.fix.speed*3.6)} km/h</span>}</div>}
        <div className="journey-row">
          <button disabled={!s.available} aria-label={s.muted?'Bật âm thanh':'Tắt âm thanh'} aria-pressed={!s.muted} onClick={()=>trip.current?.sound()}>{s.muted?<VolumeX/>:<Volume2/>}</button>
          <button aria-expanded={showModes} onClick={()=>toggleModes(!showModes)}>{modes.find(([key])=>key===s.profile)?.[1]}</button>
          <button className="finish" onClick={exit}>Kết thúc</button>
        </div>
        {showModes && modeButtons}
        {!s.available && <small>Chưa có giọng đọc tiếng Việt trên thiết bị.</small>}
      </>}
      {gap>30 && <small>Cuối tuyến cách điểm đã chọn {distance(gap)}.</small>}
      {!online && !arrived && <small>Mất mạng. Không thể tải thêm bản đồ hoặc tính tuyến mới.</small>}
      <div role="status">{busy || s.message}</div>
      {s.status==='error' && <button onClick={()=>trip.current?.retry()}>Thử lại</button>}
      {canPreview && <button onClick={()=>trip.current?.retryGPS()}>Thử lại GPS</button>}
    </section>
  </>
}