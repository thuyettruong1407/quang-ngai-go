import { useLocale } from '../../lib/locale'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import type { useMap } from './use-map'

export function MapStatus({ status, retry }: Pick<ReturnType<typeof useMap>, 'status' | 'retry'>) {
  const { t } = useLocale()

  if (status === 'ready') return null
  return <div className={`tile-status ${status}`} role="status">
    {status === 'loading' ? <><LoaderCircle size={16} /> {t("Đang tải bản đồ…")}</> :
      status === 'token' || status === 'auth' ? <span>{status === 'token' ? t("Chưa cấu hình token công khai Mapbox.") : t("Mapbox từ chối xác thực. Hãy kiểm tra token và tên miền được phép.")} {t("Đặt VITE_MAPBOX_ACCESS_TOKEN trong .env.local hoặc Vercel, rồi khởi động lại hoặc triển khai lại ứng dụng.")}</span> : <>
        {navigator.onLine ? t("Không mở được bản đồ. Hãy kiểm tra kết nối và hỗ trợ WebGL của trình duyệt.") : t("Mất kết nối mạng")}
        <button type="button" onClick={retry}><RefreshCw size={16} /> {t("Thử tải lại bản đồ")}</button>
      </>}
  </div>
}