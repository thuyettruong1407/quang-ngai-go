import { adminUnits } from './admin-units'
import guides from './guides.json'
import times from './cue-times.json'
import type { Destination } from '../types/destination'
import { orderedCues } from '../lib/cues'

const meta = [
  ['ly-son','Đảo Lý Sơn','Lý Sơn','island',['biển','đảo','check-in'],'Miễn phí · chưa gồm vé tàu','Theo lịch tàu','bien-dao','khu-du-lich','21548'],
  ['thien-an','Núi Thiên Ấn','Sơn Tịnh','nature',['thiên nhiên','văn hóa'],'Miễn phí','06:00 – 18:00','dong-bang-do-thi','di-tich','21172'],
  ['my-khe','Biển Mỹ Khê','Tịnh Khê','nature',['biển','thư giãn'],'Miễn phí','Cả ngày','bien-dao','khu-du-lich','21211'],
  ['sa-huynh','Sa Huỳnh','Đức Phổ','culture',['lịch sử','biển'],'Tùy điểm tham quan','08:00 – 17:00','bien-dao','di-tich','21478'],
  ['mang-den','Măng Đen','Xã Măng Đen','nature',['rừng','sương mù','cao nguyên','thị trấn Măng Đen'],'Miễn phí','Cả ngày','nui-rung','khu-du-lich','23473'],
  ['kon-tum','Phường Kon Tum','Kon Tum','urban',['văn hóa','đô thị'],'Miễn phí','Cả ngày','nui-rung','di-tich','23293'],
] as const

// Representative sample pins, not surveyed entrances.
const sampleCoordinates: Record<typeof meta[number][0], Destination['coordinates']> = {
  'ly-son': [15.38, 109.117], 'thien-an': [15.149, 108.829],
  'my-khe': [15.187, 108.914], 'sa-huynh': [14.675, 109.055], 'mang-den': [14.585, 108.278], 'kon-tum': [14.3545, 108.0076],
}

export const destinations: Destination[] = meta.map(([id,name,area,kind,tags,price,hours,region,category,adminUnitId]) => {
  const base = `${import.meta.env.BASE_URL}guides/${id}`
  const mediaId = id in guides ? id as keyof typeof guides : null
  const lines = mediaId ? guides[mediaId] : []
  const cueTimes = mediaId ? times[mediaId] : []
  const blurb = lines[0]?.[1] ?? (id === 'mang-den' ? 'Sáng sớm ở Măng Đen, sương còn đọng trên những tán thông. Hãy mang áo khoác nhẹ và dành thời gian đi bộ quanh hồ Đăk Ke.' : 'Dọc dòng Đăk Bla, du khách có thể tìm hiểu kiến trúc nhà gỗ và văn hóa Ba Na. Hãy xin phép trước khi chụp ảnh sinh hoạt của người dân.')
  const address = adminUnits.find(u => String(u.code) === adminUnitId)!.name
  const aliases: Partial<Record<typeof id,string[]>> = {'ly-son':['huyện Lý Sơn'],'mang-den':['thị trấn Măng Đen'],'kon-tum':['TP Kon Tum','thành phố Kon Tum']}
  const formerNames = aliases[id] ?? [area]
  return {
    id,name,area:address,kind,coordinates:sampleCoordinates[id],tags:[...tags,...formerNames],blurb,coverUrl:mediaId ? `${base}-0.webp` : null,
    ticket:{label:price},hours:{label:hours},audioUrl:mediaId ? `${base}.mp3` : null,audioUrlEn:null,
    transcript:lines.length ? lines.map(line => line[1]).join('\n\n') : blurb,
    cues:orderedCues(lines.map(([caption],i) => ({caption,atSec:cueTimes[i],imageUrl:`${base}-${i}.webp`}))),
    region, category, adminUnitId, formerNames, mountainPass: id === 'mang-den',
    sources:[
      {kind:'official',label:'Cổng thông tin tỉnh Quảng Ngãi',url:'https://quangngai.gov.vn/',note:'Địa chỉ tra cứu, chưa đối chiếu bài mẫu.'},
      {kind:'local',label:'Chưa thu thập lời kể tại địa phương.'},
    ],
  }
})