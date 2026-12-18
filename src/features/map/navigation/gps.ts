import { validCoord, type Coord } from './route.ts'

export type Fix = { point: Coord; time: number; accuracy: number; speed?: number; heading?: number }
export const signal = { good:60, recover:150, usable:250 } as const
export const gpsOptions = {enableHighAccuracy:true, maximumAge:0, timeout:10000}
export function meters(a: Coord,b: Coord) {
  return 111195 * Math.hypot((a[0]-b[0])*Math.cos((a[1]+b[1])*Math.PI/360),a[1]-b[1])
}

export function watchGPS(update: (fix: Fix) => void, problem: (message:string, denied:boolean) => void) {
  let active = true, id: number | undefined, previous: Fix | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  function stop() {
    active = false
    clearTimeout(deadline)
    if (id !== undefined) navigator.geolocation.clearWatch(id)
    id = undefined
  }
  function lost() {
    clearTimeout(deadline)
    previous=undefined
    if (active) problem('Mất tín hiệu GPS. Hãy di chuyển đến nơi thoáng.',false)
  }
  function receive({coords:c,timestamp:time}: GeolocationPosition) {
    if (!active || !Number.isFinite(time) || Math.abs(Date.now()-time)>15000 || (previous && time<=previous.time)) return
    const point: Coord = [c.longitude,c.latitude]
    if (!validCoord(point) || !Number.isFinite(c.accuracy) || c.accuracy<=0) return
    const motion = c.speed != null && c.speed>=0 && c.speed<70 ? c.speed : undefined
    const speed = c.accuracy<=30 ? motion : undefined
    const heading = (motion==null || motion>0.5) && c.heading!=null && c.heading>=0 && c.heading<360 ? c.heading : undefined
    // A more accurate fix must be able to replace an IP/Wi-Fi estimate immediately.
    if (previous && previous.accuracy<=signal.usable && c.accuracy<=signal.usable && c.accuracy>=previous.accuracy*0.6) {
      const delta = meters(previous.point,point)
      if (delta>70*(time-previous.time)/1000+previous.accuracy+c.accuracy) return
      if (delta<Math.min(6,c.accuracy*0.3) && (motion??0)<0.7) point.splice(0,2,...previous.point)
    }
    clearTimeout(deadline)
    deadline = setTimeout(lost,15000)
    previous = {point,time,accuracy:c.accuracy,speed,heading}
    update(previous)
  }
  if (!window.isSecureContext || !navigator.geolocation) {
    problem(!window.isSecureContext ? 'Cần HTTPS để dùng GPS.' : 'Thiết bị không hỗ trợ định vị.',true)
    return stop
  }
  try {
    deadline = setTimeout(lost,gpsOptions.timeout)
    id = navigator.geolocation.watchPosition(receive,error => {
      if (!active) return
      if (error.code !== 1) return lost()
      stop()
      problem('Quyền vị trí bị từ chối. Cho phép truy cập vị trí rồi thử lại.',true)
    },gpsOptions)
  } catch {
    stop()
    problem('Trình duyệt không cho phép định vị.',true)
  }
  return stop
}