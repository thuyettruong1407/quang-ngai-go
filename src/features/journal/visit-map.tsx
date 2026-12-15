import { useLocale } from '../../lib/locale'
import { useEffect } from 'react'
import mb, { type Marker } from 'mapbox-gl'
import { point } from '../../lib/coordinates'
import { useMap, lngLat } from '../map/use-map'
import { MapStatus } from '../map/map-status'
import { destinations } from '../../data/destinations'
import type { Visit } from '../../lib/journal'

export default function VisitMap({ visits }: { visits: Visit[] }) {
  const { t } = useLocale()

  const { map, canvas, status, retry } = useMap()
  useEffect(() => {
    if (!map) return
    const markers: Marker[] = []
    const bounds = new mb.LngLatBounds()
    visits.forEach((v, i) => {
      const coords = point(v.lat, v.lng)
      if (!coords) return
      bounds.extend(lngLat(coords))
      const name = destinations.find(d => d.id === v.placeId)?.name ?? 'Nơi đã đến'
      const el = document.createElement('span')
      el.title = name; el.className = 'journal-pin'; el.textContent = String(visits.length-i)
      markers.push(new mb.Marker({ element: el }).setLngLat(lngLat(coords)).addTo(map))
    })
    if (!bounds.isEmpty()) map.fitBounds(bounds, { maxZoom: 14, padding: 24, duration: 0 })
    return () => { markers.forEach(marker => marker.remove()) }
  }, [visits, map])
  return <div className="map-stage">
    <div className="journal-map" ref={canvas} role="region" aria-label={t("Bản đồ nơi đã đến")} />
    <MapStatus status={status} retry={retry} />
  </div>
}