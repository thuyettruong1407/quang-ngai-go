import { lazy, Suspense } from 'react'

const MapExplorer = lazy(() => import('../features/map/map-explorer'))

export function MapPage() {
  return <Suspense fallback={<p className="container" role="status">Đang mở bản đồ…</p>}><MapExplorer /></Suspense>
}