import { Search, Bookmark } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { OfflinePlace } from '../../lib/offline-db'

export function SavedPlaces({ places, savedPlaces, onOpenMap }: { places: OfflinePlace[]; savedPlaces: string[]; onOpenMap: (id: string) => void }) {
  const [query, setQuery] = useState(''); const [region, setRegion] = useState('all')
  const regions = [...new Set(places.map(p => p.area))]
  const filtered = useMemo(() => places.filter(p => savedPlaces.includes(p.id) && (region === 'all' || p.area === region) && `${p.name} ${p.area} ${p.category}`.toLowerCase().includes(query.toLowerCase())), [places, savedPlaces, region, query])
  return <div className="offline-saved"><div className="offline-search"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm trong sổ tay…" aria-label="Tìm trong sổ tay" /></div><select value={region} onChange={e => setRegion(e.target.value)} aria-label="Lọc theo khu vực"><option value="all">Tất cả khu vực</option>{regions.map(area => <option key={area} value={area}>{area}</option>)}</select>{filtered.length ? <div className="offline-saved-grid">{filtered.map(place => <button key={place.id} className="offline-saved-card" onClick={() => onOpenMap(place.id)}><Bookmark size={17} fill="currentColor" /><span><strong>{place.name}</strong><small>{place.area} · {place.category}</small></span></button>)}</div> : <div className="offline-empty"><Bookmark size={28} /><p>Không có địa điểm phù hợp trong sổ tay offline.</p></div>}</div>
}
