import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Clock, Headphones, Ticket } from 'lucide-react'
import { usePlaces } from '../../lib/catalog'
import type { Destination } from '../../types/destination'
import { pickCueIndex } from '../../lib/cues'
import { NotFoundPage } from '../../pages/not-found'
import './guide.css'
import { ReportWrongInfo } from '../food/feedback'
import { FavoriteButton } from '../profile/favorite-button'

const categories = {all:'Tất cả',nature:'Thiên nhiên',culture:'Văn hóa',island:'Đảo',urban:'Đô thị'}

function Picture({src,alt}:{src:string|null;alt:string}) {
  const [broken,setBroken] = useState(false)
  return src && !broken ? <img src={src} alt={alt} onError={() => setBroken(true)} /> : <span>Chưa có ảnh</span>
}

export function DestinationListPage() {
  const {rows:destinations}=usePlaces()
  const [params,setParams] = useSearchParams()
  const kind = params.get('loai') || 'all'
  const [region, setRegion] = useState('')
  const places = destinations.filter(p => (!region || p.region === region) && (kind==='all' || p.kind===kind))
  return <section className="guide container">
    <p className="eyebrow">QUẢNG NGÃI GO</p><h1>Địa điểm & thuyết minh</h1>
    <label>Vùng khám phá <select value={region} onChange={e => setRegion(e.target.value)}><option value="">Cả tỉnh</option><option value="bien-dao">Biển đảo</option><option value="dong-bang-do-thi">Đồng bằng – đô thị</option><option value="nui-rung">Núi rừng</option></select></label>
    <div className="guide-filters" role="group" aria-label="Danh mục">
      {Object.entries(categories).map(([key,label]) => <button key={key} aria-pressed={kind===key}
        onClick={() => setParams(key==='all'? {} : {loai:key})}>{label}</button>)}
    </div>
    {!places.length && <p role="status">Chưa có địa điểm trong danh mục này. <Link to="/diem-den">Xem tất cả</Link></p>}
    <div className="guide-list">{places.map(p => <Link key={p.id} to={`/diem-den/${p.id}`} state={{kind}}>
      <div className="guide-frame"><Picture src={p.coverUrl} alt={p.cues[0]?.caption || p.name}/></div>
      <h2>{p.name}</h2><p>{p.area} · {p.ticket.label}</p>
    </Link>)}</div>
  </section>
}

function AudioGuide({place}:{place:Destination}) {
  const ref = useRef<HTMLAudioElement>(null)
  const [index,setIndex] = useState(() => pickCueIndex(0,place.cues))
  const [failed,setFailed] = useState(false)
  const [playing, setPlaying] = useState(false), [elapsed,setElapsed] = useState(0), [duration,setDuration] = useState(0)
  const cue = place.cues[index]
  useEffect(() => {
    const audio = ref.current
    return () => audio?.pause()
  },[])
  function sync() {
    if (ref.current) { setElapsed(ref.current.currentTime); setIndex(pickCueIndex(ref.current.currentTime,place.cues)) }
  }
  return <section>
    <figure>
      <div className="guide-frame"><Picture key={index} src={cue?.imageUrl || place.coverUrl} alt={cue?.caption || place.name}/></div>
      <figcaption>{cue?.caption || place.name} · Tranh minh họa</figcaption>
    </figure>
    <h2><Headphones size={20}/> Thuyết minh tiếng Việt</h2>
    {place.audioUrl && !failed ? <div className="guide-player"><audio crossOrigin="anonymous" preload="metadata" ref={ref} src={place.audioUrl}
      aria-label={`Thuyết minh ${place.name}`} onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onTimeUpdate={sync} onSeeking={sync} onSeeked={sync} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)}
      onError={() => setFailed(true)} /><button onClick={() => { const a=ref.current; if (a?.paused) void a.play().catch(() => setFailed(true)); else a?.pause() }}>{playing ? 'Tạm dừng' : 'Phát thuyết minh'}</button><input type="range" aria-label="Tua thuyết minh" min={0} max={duration || 1} disabled={!duration} step="0.1" value={elapsed} onChange={e => { if (ref.current) ref.current.currentTime=Number(e.target.value) }} /><small>{Math.floor(elapsed)} / {Math.ceil(duration)} giây</small></div> : <p role="status">Không có bản nghe. Mời bạn đọc bản chữ bên dưới.</p>}
    {place.audioUrl && !failed && <label>Tốc độ đọc <select defaultValue="1" onChange={e => { if (ref.current) ref.current.playbackRate = Number(e.target.value) }}>{[0.75,1,1.25,1.5,2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}</select></label>}
    <div className="guide-filters">{place.cues.map((c,i) => <button key={c.atSec} aria-pressed={index===i}
      onClick={() => {
        if (ref.current) ref.current.currentTime = c.atSec
        setIndex(i)
      }}>{c.atSec.toFixed(1)}s · {c.caption}</button>)}</div>
  </section>
}

export function DestinationDetailPage() {
  const {rows:destinations,loading,error}=usePlaces()
  const {id} = useParams()
  const place = destinations.find(p => p.id===id)
  useEffect(() => {
    window.scrollTo({top:0,behavior:'instant'})
  },[id])
  if(loading||error)return <p role="status">{error||'Đang tải…'}</p>
  if (!place) return <NotFoundPage/>
  return <article className="guide container">
    <Link to="/diem-den"><ArrowLeft size={18}/> Tất cả địa điểm</Link>
    <h1>{place.name}</h1>
    <FavoriteButton key={place.id} kind="place" id={place.id} />
    <div className="guide-meta"><span><Ticket size={18}/> Giá vé: {place.ticket.label}</span>
      <span><Clock size={18}/> Giờ mở cửa: {place.hours.label}</span></div>
    <small>Giá vé và giờ mở cửa là dữ liệu mẫu, chưa xác minh.</small>
    <AudioGuide key={place.id} place={place}/>
    <details open={!place.audioUrl}><summary>Bản chữ đầy đủ</summary><p className="guide-text">{place.transcript}</p></details><p>{place.area}, tỉnh Quảng Ngãi</p><ReportWrongInfo key={place.id} id={place.id} />
    <h2>Nguồn thông tin</h2>
    <p>Bài mẫu do Quảng Ngãi GO biên soạn, giọng đọc tổng hợp.</p>
    {place.sources.map(s => <p key={s.kind}><b>{s.kind==='official'?'Chính thống':'Người dân địa phương'}: </b>
      {s.url ? <a href={s.url}>{s.label}</a> : s.label} {s.note}</p>)}
  </article>
}