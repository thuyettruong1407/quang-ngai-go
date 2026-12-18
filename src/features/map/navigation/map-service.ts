import mb, { type Map as GLMap, type GeoJSONSource } from 'mapbox-gl'
import type { Coord, Route } from './route'
import type { Fix } from './gps'

// Geodesic vertices keep the radius in metres at every zoom, pitch and bearing.
export function accuracyRing({point:[lng,lat],accuracy}:Fix) {
  const rad=Math.PI/180, phi=lat*rad, angle=Math.min(Math.PI,accuracy/6371008.8)
  const ring:Coord[]=[]
  for (let i=0;i<48;i++) {
    const theta=i*Math.PI/24
    const y=Math.asin(Math.max(-1,Math.min(1,Math.sin(phi)*Math.cos(angle)+Math.cos(phi)*Math.sin(angle)*Math.cos(theta))))
    const x=Math.atan2(Math.sin(theta)*Math.sin(angle)*Math.cos(phi),Math.cos(angle)-Math.sin(phi)*Math.sin(y))
    ring.push([lng+x/rad,y/rad])
  }
  ring.push(ring[0])
  return {type:'Feature' as const,properties:{},geometry:{type:'Polygon' as const,coordinates:[ring]}}
}

export function mapService(map:GLMap, destination:Coord, onFollow:(active:boolean)=>void) {
  const saved = {center:map.getCenter(),bearing:map.getBearing(),pitch:map.getPitch(),zoom:map.getZoom()}
  const id='journey-line'
  const circle='journey-accuracy'
  const empty={type:'FeatureCollection' as const,features:[]}
  map.addSource(circle,{type:'geojson',data:empty})
  map.addLayer({id:circle,type:'fill',source:circle,paint:{'fill-color':'rgba(0,112,255,0.13)','fill-outline-color':'rgba(0,90,210,0.48)'}})
  const area=map.getSource<GeoJSONSource>(circle)!
  const target=new mb.Marker({color:'#c13e21'}).setLngLat(destination).addTo(map)
  const element=document.createElement('div')
  element.className='journey-position'
  const gps=new mb.Marker({element,rotationAlignment:'map'})
  let following=false, placed=false, last:Fix|undefined
  function pause() { if (following) { following=false; onFollow(false) } }
  function release(event:{originalEvent?:unknown}) { if (event.originalEvent) pause() }
  map.on('movestart',release)
  map.on('zoomstart',release)
  map.on('dragstart',pause)
  map.on('wheel',pause)
  map.on('rotatestart',release)
  function follow() {
    following=true
    onFollow(true)
    if (last) map.easeTo({center:last.point,zoom:16.5,pitch:35,bearing:last.heading??0,duration:500})
  }
  return {
    follow,pause,
    position(reading?:Fix,displayPoint?:Coord) {
      if (!reading) {
        if (placed) { gps.remove(); area.setData(empty); placed=false; last=undefined }
        return
      }
      area.setData(accuracyRing(reading))
      const f=displayPoint ? {...reading,point:displayPoint} : reading
      gps.setLngLat(f.point).setRotation(f.heading??0)
      element.classList.toggle('oriented',f.heading!==undefined)
      if (!placed) { gps.addTo(map); placed=true }
      if (following && (f.point[0]!==last?.point[0] || f.point[1]!==last?.point[1] || f.heading!==last?.heading)) {
        map.easeTo({center:f.point,bearing:f.heading??map.getBearing(),duration:450})
      }
      last=f
    },
    line(route:Route|undefined,preview:boolean) {
      const source=map.getSource<GeoJSONSource>(id)
      if (!route) {
        source?.setData({type:'FeatureCollection',features:[]})
        return
      }
      const data={type:'Feature' as const,properties:{},geometry:route.geometry}
      if (source) source.setData(data)
      else {
        map.addSource(id,{type:'geojson',data})
        for (const [suffix,color,width] of [['-edge','#fff',10],['','#075cc7',6]] as const) {
          map.addLayer({id:id+suffix,type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}})
        }
      }
      if (preview) {
        const bounds=new mb.LngLatBounds().extend(destination)
        for (const p of route.geometry.coordinates) bounds.extend(p)
        if (last) bounds.extend(last.point)
        map.resize().fitBounds(bounds,{padding:Math.min(54,map.getContainer().clientHeight/5),maxZoom:16,duration:450})
      }
    },
    dispose() {
      map.off('movestart',release); map.off('zoomstart',release); map.off('dragstart',pause); map.off('wheel',pause); map.off('rotatestart',release)
      if (map.getLayer(circle)) map.removeLayer(circle)
      if (map.getSource(circle)) map.removeSource(circle)
      gps.remove(); target.remove()
      if (map.getLayer(id)) map.removeLayer(id)
      if (map.getLayer(id+'-edge')) map.removeLayer(id+'-edge')
      if (map.getSource(id)) map.removeSource(id)
      map.stop().jumpTo(saved)
    },
  }
}