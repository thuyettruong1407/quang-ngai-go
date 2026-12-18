import { destinations } from './destinations'
import { eateries } from './eateries'
import type { PoiCategory, TravelRegion } from '../types/place'

export const categoryLabels: Record<PoiCategory,string> = {'khu-du-lich':'Khu du lịch','di-tich':'Di tích','lang-cong-dong':'Làng du lịch cộng đồng','quan-an':'Quán ăn','ca-phe':'Cà phê','khu-vui-choi':'Khu vui chơi','dac-san':'Đặc sản','luu-tru':'Lưu trú'}
type Pin = {id:string; name:string; area:string; tags:string[]; coordinates:[number,number]; category:PoiCategory; region:TravelRegion; kind:string; ticket:{label:string}; href?:string; mountainPass?:boolean}
export type MapPin = Pin & {
  coverUrl?: string | null
  imageUrl?: string | null
  rating?: number
  googleRating?: number
  webRatingAvg?: number
}
// Các cơ sở mẫu dùng mốc khu vực thay vì giả lập vị trí cửa hàng chính xác.
export const mapCatalog: Pin[] = [
  ...destinations.map(d => ({...d,category:d.category!,region:d.region!,href:`/diem-den/${d.id}`})),
  ...eateries.map((e):Pin => { const island = e.area.includes('Lý Sơn'); return {id:e.id,name:e.name,area:e.area,tags:[e.dish],coordinates:island ? [15.38,109.117] : e.area.includes('Tịnh Khê') ? [15.185,108.909] : e.area.includes('Sơn Tịnh') ? [15.185,108.752] : [15.125,108.804],region:island ? 'bien-dao':'dong-bang-do-thi',category:e.kind==='dac-san-dia-phuong'?'dac-san':'quan-an',kind:'urban',ticket:{label:e.dish},href:`/an-gi/${e.id}`} }),
  ...([
    ['kon-bring','Làng Kon Pring','Xã Măng Đen',14.61,108.30,'lang-cong-dong','Tìm hiểu văn hóa Mơ Nâm; liên hệ làng trước khi đến.'],
    ['ca-phe-mang-den','Cà phê dưới tán thông','Xã Măng Đen',14.586,108.277,'ca-phe','Gợi ý mẫu: cà phê nóng 30.000–45.000 ₫.'],
    ['luu-tru-mang-den','Nghỉ đêm gần hồ Đăk Ke','Xã Măng Đen',14.578,108.281,'luu-tru','Lưu trú mẫu: dự trù 300.000–500.000 ₫/đêm.'],
    ['cong-vien','Dạo công viên ven sông','Phường Kon Tum',14.347,108.001,'khu-vui-choi','Tản bộ, nghỉ chân bên sông Đăk Bla.'],
  ] as const).map(([id,name,area,lat,lon,category,label]):Pin => ({id,name,area,tags:[],coordinates:[lat,lon],category,region:'nui-rung',kind:'nature',ticket:{label},mountainPass:area.includes('Măng Đen')})),
]