import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { mapCatalog, categoryLabels } from '../../data/map-catalog'

// Regional equirectangular projection. Simplified coastline from Natural Earth 1:10m (public domain).
const coast = [[109.173,14.157],[109.205,14.186],[109.191,14.291],[109.131,14.383],[109.108,14.489],[109.061,14.564],[109.086,14.585],[109.077,14.672],[109.095,14.667],[109.037,14.784],[108.986,14.837],[108.91,15.147],[108.898,15.12],[108.876,15.14],[108.882,15.161],[108.91,15.209],[108.933,15.227],[108.932,15.254],[108.881,15.299],[108.845,15.366],[108.821,15.425],[108.743,15.407],[108.704,15.445],[108.668,15.448],[108.629,15.487]]
const x = (lng: number) => (lng - 107.89) * 360
const y = (lat: number) => (15.48 - lat) * 373
const land = `0,510 ${coast.map(([lng,lat]) => `${x(lng)},${y(lat)}`).join(' ')} 0,0`

export default function OfflineMap({ ready }: { ready: boolean }) {
  const { t } = useLocale()

  const [selected, select] = useState(mapCatalog[0].id)
  const pin = mapCatalog.find(p => p.id === selected)!
  const [lat, lng] = pin.coordinates
  return <section className="container food-panel">
    <h1>{t("Bản đồ ngoại tuyến")}</h1>
    <p role="status">{ready ? t("Bản đồ đã sẵn sàng trên thiết bị này.") : t("Để mở lại khi mất mạng, hãy đợi ứng dụng lưu xong gói ngoại tuyến trên HTTPS hoặc localhost.")}</p>
    <label className="block my-3">{t("Điểm trong sổ tay")} <select className="max-w-full" value={selected} onChange={e => select(e.target.value)}>
      {mapCatalog.map(p => <option key={p.id} value={p.id}>{t(p.name)}</option>)}
    </select></label>
    <svg viewBox="0 0 500 480" className="w-full max-h-[52vh] rounded-xl" aria-label={t("Sơ đồ Quảng Ngãi, đang chọn {}", pin.name)}>
      <rect width="500" height="480" fill="#cce8ec"/><polygon points={land} fill="#e6eed9" stroke="#709c86"/>
      <text x="405" y="225" fill="#345d67">{t("Biển Đông")}</text><text x="18" y="30">{t("↑ Bắc")}</text>
      {mapCatalog.map(p => <circle key={p.id} cx={x(p.coordinates[1])} cy={y(p.coordinates[0])} r="6" stroke="white" fill="#285f4a" onClick={() => select(p.id)}><title>{t(p.name)}</title></circle>)}
      <circle cx={x(lng)} cy={y(lat)} r="9" fill="none" stroke="#a3401b" strokeWidth="3" pointerEvents="none"/>
      <text x={Math.min(350, Math.max(12,x(lng)-30))} y={y(lat)-15} stroke="white" strokeWidth="3" paintOrder="stroke">{pin.name}</text>
    </svg>
    <h2>{t(pin.name)}</h2><p>{t(categoryLabels[pin.category])} · {pin.area}</p><p>{t(pin.ticket.label)}</p>
    <small>{t("Sơ đồ tham khảo ·")} {lat.toFixed(3)}{t("° B,")} {lng.toFixed(3)}{t("° Đ · Các ghim dùng tọa độ mẫu. Đường bờ biển: Natural Earth.")}</small>
  </section>
}