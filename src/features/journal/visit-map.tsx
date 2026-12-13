import { useEffect } from 'react'
import L from 'leaflet'
import { point } from '../../lib/coordinates'
import { useMap } from '../map/use-map'
import { MapStatus } from '../map/map-status'
import { destinations } from '../../data/destinations'
import type { Visit } from '../../lib/journal'

export default function VisitMap({ visits }: { visits: Visit[] }) {
  const { map, canvas, status, retry } = useMap()
  useEffect(() => {
    const instance = map.current!
    const group = L.layerGroup().addTo(instance)
    const points: L.LatLngTuple[] = []
    visits.forEach((v, i) => {
      const coords = point(v.lat, v.lng)
      if (!coords) return
      points.push(coords)
      const name = destinations.find(d => d.id === v.placeId)?.name ?? 'Nơi đã đến'
      L.marker(coords, { title: name, alt: name, icon: L.divIcon({ className: 'journal-pin', html: String(visits.length-i), iconSize: [28,28] }) }).bindTooltip(name).addTo(group)
    })
    if (points.length) instance.fitBounds(L.latLngBounds(points), { maxZoom: 14, padding: [24,24] })
    return () => { group.remove() }
  }, [visits, map])
  return <div className="map-stage">
    <div className="journal-map" ref={canvas} role="region" aria-label="Bản đồ nơi đã đến" />
    <MapStatus status={status} retry={retry} />
  </div>
}