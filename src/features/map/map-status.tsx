import { LoaderCircle, RefreshCw } from 'lucide-react'
import type { useMap } from './use-map'

export function MapStatus({ status, retry }: Pick<ReturnType<typeof useMap>, 'status' | 'retry'>) {
  if (status === 'ready') return null
  return <div className={`tile-status ${status}`} role="status">
    {status === 'loading' ? <><LoaderCircle size={16} /> Đang tải bản đồ…</> :
      status === 'fallback' ? 'Đang dùng nền dự phòng' : <>
        {navigator.onLine ? 'Không tải được nền bản đồ' : 'Mất kết nối mạng'}
        <button type="button" onClick={retry}><RefreshCw size={16} /> Thử tải lại bản đồ</button>
      </>}
  </div>
}