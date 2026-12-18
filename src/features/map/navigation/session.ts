import { requestRoute, validCoord, type Coord, type Profile, type Route } from './route.ts'
import { watchGPS, meters, signal, type Fix } from './gps.ts'
import { engine, type Progress } from './engine.ts'
import { voice } from './voice.ts'

type Status = 'idle'|'requesting_permission'|'loading_route'|'ready'|'navigating'|'rerouting'|'preview'|'gps_denied'|'arrived'|'error'
export type State = {
  status:Status; profile:Profile; message:string; route?:Route; fix?:Fix; progress?:Progress
  started?:number; elapsed:number; traveled:number; muted:boolean; available:boolean; previewFrom?:Coord
  estimate?:Fix; gpsNotice?:string
}
export const initial:State = {status:'idle',profile:'driving',message:'',elapsed:0,traveled:0,muted:true,available:false}

export function session(destination:Coord, publish:(s:State)=>void) {
  let s=initial, closed=false, cooldown=0, recovering=false
  let pending:AbortController|undefined, advance:ReturnType<typeof engine>|undefined
  let stop: (()=>void)|undefined, origin:Coord|undefined
  function set(patch:Partial<State>) {
    if (!closed) { s={...s,...patch}; publish(s) }
  }
  const audio=voice(available=>set({available}))
  function abort() { pending?.abort(); pending=undefined }
  function begin() {
    if (!s.fix || !s.route || !advance || !origin || s.previewFrom || closed) return
    if (Date.now()-s.fix.time>15000) return locate()
    if (meters(s.fix.point,origin)>Math.max(50,s.fix.accuracy)) return void load(true)
    set({started:s.started??Date.now(),status:'navigating',message:''})
    tick(s.fix)
  }
  async function load(auto=false,reroute=false) {
    const from=s.fix?.point ?? s.previewFrom
    if (!from || closed) return
    abort()
    const task = pending = new AbortController()
    set({status:reroute?'rerouting':'loading_route',message:''})
    try {
      const route=await requestRoute(from,destination,s.profile,task.signal)
      if (task.signal.aborted) return
      pending=undefined
      // Manual routes never become live guidance or supply a GPS fix.
      if (s.previewFrom) {
        set({route,status:'preview',message:''})
        return
      }
      if (!s.fix) return
      origin=from
      audio.reset()
      advance=engine(route)
      set({route,progress:undefined,status:'ready'})
      if (auto || s.started || s.fix.accuracy<=signal.good) begin()
    } catch (e) {
      if (task.signal.aborted) return
      pending=undefined
      const error=e instanceof Error ? e.message : 'Lỗi kết nối.'
      set({status:reroute?'navigating':'error',message:reroute?`Chưa thể đổi tuyến. Giữ tuyến cũ. ${error}`:error})
    }
  }
  function tick(fix:Fix) {
    if (!advance || !s.started) return
    const progress=advance(fix)
    const traveled=s.traveled+Math.max(0,progress.progress-(s.progress?.progress??0))
    set({progress,fix,traveled,elapsed:Math.floor((Date.now()-s.started)/1000),message:progress.off?s.message:''})
    if (progress.arrived) {
      abort(); stop?.(); audio.dispose()
      set({status:'arrived',message:''})
      return
    }
    if (progress.gap<=35 && pending) { abort(); set({status:'navigating'}) }
    audio.tick(progress,fix.speed)
    if (progress.reroute && !pending && fix.time>=cooldown && navigator.onLine) {
      cooldown=fix.time+25000
      void load(true,true)
    }
  }
  function pause(gpsNotice:string,estimate?:Fix,denied=false) {
    if (closed || s.status==='arrived') return
    recovering=true
    if (s.previewFrom) return set({estimate,gpsNotice})
    abort(); audio.cancel()
    set({status:denied?'gps_denied':'preview',message:'',gpsNotice,estimate,fix:undefined,progress:undefined})
  }
  function resume(fix:Fix) {
    abort()
    recovering=false
    set({previewFrom:undefined,estimate:undefined,fix,gpsNotice:undefined,route:s.previewFrom?undefined:s.route,progress:undefined})
    void load(true)
  }
  function receive(fix:Fix) {
    if (closed || s.status==='arrived') return
    if (fix.accuracy>signal.usable || (recovering && fix.accuracy>signal.recover)) {
      return pause(`GPS ±${Math.ceil(fix.accuracy)} m · Xem trước tuyến đường`,fix)
    }
    if (recovering) return resume(fix)
    if (s.status==='navigating' || s.status==='rerouting') return tick(fix)
    set({fix,gpsNotice:undefined})
    if (s.status==='requesting_permission') void load()
    else if (s.status==='ready' && fix.accuracy<=signal.good) begin()
  }
  function locate() {
    stop?.(); abort(); audio.cancel()
    set({status:'requesting_permission',message:'',fix:undefined,estimate:undefined,gpsNotice:undefined,previewFrom:undefined,route:undefined,progress:undefined})
    stop=watchGPS(receive,(message,denied)=>pause(denied?message:'Mất GPS · Xem trước tuyến đường',undefined,denied))
  }
  locate()
  return {
    preview(point:Coord){
      if (closed || !recovering || s.fix || !validCoord(point)) return
      set({previewFrom:point,route:undefined})
      void load()
    },
    retry(){ if (!s.fix && !s.previewFrom) locate(); else void load() },
    retryGPS:locate,
    choose(profile:Profile) {
      if (s.status==='arrived' || s.profile===profile) return
      audio.cancel()
      set({profile,route:undefined,progress:undefined})
      if (s.fix || s.previewFrom) void load()
    },
    start(){
      if (s.estimate && s.estimate.accuracy<=signal.usable) return resume(s.estimate)
      if (s.status==='ready') begin()
    },
    sound(){ audio.mute(!s.muted); set({muted:!s.muted}) },
    dispose(){ closed=true; stop?.(); abort(); audio.dispose() },
  }
}