import { meters, signal, type Fix } from './gps.ts'
import type { Coord, Route } from './route.ts'

function segment(a:Coord,b:Coord,p:Coord) {
  const k = Math.cos(p[1]*Math.PI/180)
  const dx = (b[0]-a[0])*k, dy = b[1]-a[1]
  const x = (p[0]-a[0])*k, y = p[1]-a[1]
  const fraction = Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy || 1)))
  return { fraction, gap:111195*Math.hypot(x-dx*fraction,y-dy*fraction) }
}

// Work in cumulative geometry metres. Mapbox step distances are road metres, not vertex indices.
export function engine(route: Route) {
  const line = route.geometry.coordinates, steps = route.steps
  const lengths = [0], starts = [0], seconds = [0]
  for (let i=1;i<line.length;i++) lengths.push(lengths[i-1]+meters(line[i-1],line[i]))
  for (const s of steps) {
    starts.push(starts.at(-1)!+s.distance)
    seconds.push(seconds.at(-1)!+s.duration)
  }
  const scale = starts.at(-1)!/(lengths.at(-1)! || 1) || 1
  let progress=0, index=0, cursor=0, last=0, near=0
  let since:number|undefined, previousTime=0
  return (fix: Fix) => {
    const {time,point,accuracy,speed=0} = fix
    const elapsed = last ? Math.max(0,(time-last)/1000) : 1
    const advance = Math.max(65,accuracy*2+(speed+12)*elapsed*1.7)
    const target = progress+speed*Math.min(5,elapsed)
    let best=Infinity, gap=Infinity, along=progress, projection=point
    function consider(i:number,local:boolean) {
      const a=line[i], b=line[i+1]
      const {gap:d,fraction}=segment(a,b,point)
      const at=(lengths[i]+fraction*(lengths[i+1]-lengths[i]))*scale
      if (local && (at>progress+advance || at<progress-85)) return
      if (d<gap) {
        gap=d
        projection=[a[0]+fraction*(b[0]-a[0]),a[1]+fraction*(b[1]-a[1])]
      }
      // Prefer continuity at self-intersections without biasing cross-track distance.
      const score=d+Math.min(6,Math.abs(at-target)*0.075)
      if (score<best) { best=score; along=at }
    }
    while (cursor+1<line.length && lengths[cursor+1]*scale<progress-90) cursor++
    for (let i=cursor;i+1<line.length && lengths[i]*scale<=progress+advance;i++) {
      consider(i,true)
    }
    // Reacquire after sparse updates before treating a missed window as a deviation.
    if (gap>35) for (let i=0;i+1<line.length;i++) consider(i,false)
    if (time-previousTime>3000 || time<=previousTime || gap<=35) since=undefined
    if (gap>35) since??=time
    previousTime=time
    const off=since!==undefined && time-since>=3000
    const displayPoint=accuracy>signal.good && gap<=accuracy ? projection : point
    if (gap<=35) {
      last=time
      progress=Math.max(progress,along)
      // Wait until the fix is past the junction. Advance at most one instruction per fix.
      if (index<steps.length-2 && progress>=starts[index+1]+Math.min(5,accuracy/3,steps[index+1].distance/3)) index++
    }
    const toTurn=Math.max(0,starts[index+1]-progress)
    const remaining=Math.max(0,route.distance-progress)
    const duration=Math.max(0,route.duration-seconds[index+1]+steps[index].duration*toTurn/(steps[index].distance||1))
    const radius=Math.min(24,Math.max(10,accuracy+speed/2))
    near = gap<=35 && accuracy<=25 && remaining<=radius && meters(point,line.at(-1)!)<=radius ? near+1 : 0
    return {index,progress,remaining,duration,toTurn,off,reroute:off,displayPoint,gap,
      arrived:near>=2, current:steps[index],next:steps[index+1],after:steps[index+2]}
  }
}
export type Progress = ReturnType<ReturnType<typeof engine>>