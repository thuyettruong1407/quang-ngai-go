import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { destinations } from '../../data/destinations'
import type { Visit } from '../../lib/journal'

export default function VisitMap({ visits }: { visits: Visit[] }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = container.current!, map = L.map(el, { scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).on('tileerror', () => setFailed(true)).addTo(map)
    const points: L.LatLngTuple[] = visits.map(v => [v.lat, v.lng])
    visits.forEach((v, i) => {
      const name = destinations.find(d => d.id === v.placeId)!.name
      L.marker(points[i], { title: name, alt: name, icon: L.divIcon({ className: 'journal-pin', html: String(visits.length-i), iconSize: [28,28] }) }).bindTooltip(name).addTo(map)
    })
    map.fitBounds(L.latLngBounds(points), { maxZoom: 14, padding: [24,24] })
    const observer = new ResizeObserver(() => map.invalidateSize()); observer.observe(el)
    return () => { observer.disconnect(); map.remove() }
  }, [visits])
  return <><div className="journal-map" ref={container} role="region" aria-label="Bản đồ nơi đã đến" />{failed && <small>Không tải đủ nền bản đồ. Các điểm vẫn có trong danh sách kỷ niệm.</small>}</>
}