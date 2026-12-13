export const interests = { bien: 'Biển & đảo', 'van-hoa': 'Văn hóa', 'thien-nhien': 'Thiên nhiên', 'am-thuc': 'Ẩm thực' }
export type Interest = keyof typeof interests
export const budgets = ['Tiết kiệm', 'Vừa phải', 'Rộng rãi'] as const
export type Level = 1 | 2 | 3
type Stop = { slot: string; route: 'diem-den' | 'an-gi'; id: string; activity: string }
type Day = { title: string; stops: Stop[] }
export type Itinerary = { id: string; name: string; tags: Interest[]; budget: [Level, Level]; days: Day[]; costs: Record<string, number> }

const coast: Day = { title: 'Đón nắng Mỹ Khê', stops: [
  { slot: 'Sáng', route: 'diem-den', id: 'my-khe', activity: 'Đi dọc bãi biển rồi nghỉ dưới hàng dương.' },
  { slot: 'Chiều', route: 'an-gi', id: 'ram-bap', activity: 'Về thành phố thưởng thức ram bắp cuốn rau.' },
] }
const mountain: Day = { title: 'Theo dấu Thiên Ấn', stops: [
  { slot: 'Sáng', route: 'diem-den', id: 'thien-an', activity: 'Thăm chùa, ngắm dòng Trà Khúc từ sườn núi.' },
  { slot: 'Trưa', route: 'an-gi', id: 'com-ga-nho', activity: 'Dừng chân ở Sơn Tịnh dùng cơm gà.' },
  { slot: 'Chiều', route: 'an-gi', id: 'don-co-luy', activity: 'Thử một tô don nóng với bánh tráng.' },
] }
const south: Day = { title: 'Ghé miền muối Sa Huỳnh', stops: [
  { slot: 'Sáng', route: 'diem-den', id: 'sa-huynh', activity: 'Đi bộ ven biển, nghe thuyết minh về đồng muối và văn hóa Sa Huỳnh.' },
  { slot: 'Chiều', route: 'an-gi', id: 'keo-guong', activity: 'Về thành phố chọn kẹo gương làm quà.' },
] }
const island: Day = { title: 'Qua biển đến Lý Sơn', stops: [
  { slot: 'Sáng', route: 'diem-den', id: 'ly-son', activity: 'Kiểm tra lịch tàu từ Sa Kỳ, ra đảo và tham quan Cổng Tò Vò.' },
  { slot: 'Trưa', route: 'an-gi', id: 'hai-san-ly-son', activity: 'Dùng bữa hải sản gần cảng.' },
] }
const garlic: Day = { title: 'Buổi chợ trên đảo', stops: [
  { slot: 'Sáng', route: 'an-gi', id: 'toi-ly-son', activity: 'Ghé chợ xem tỏi đảo, chọn quà mang về.' },
  { slot: 'Chiều', route: 'diem-den', id: 'ly-son', activity: 'Trở lại cảng theo giờ tàu về đất liền.' },
] }
export const itineraries: Itinerary[] = [
  { id: 'rung-bien-dao', name: 'Rừng – Biển – Đảo', tags: ['bien','van-hoa','thien-nhien','am-thuc'], budget: [2,3], days: [island, garlic, mountain,
    { title: 'Lên cao nguyên Măng Đen', stops: [{slot:'Sáng – chiều',route:'diem-den',id:'mang-den',activity:'Dành khoảng 5–6 giờ cho chặng đường núi, nghỉ ăn trưa dọc đường. Đến nơi đi bộ quanh hồ Đăk Ke rồi nghỉ đêm.'}] },
    { title: 'Dọc sông Đăk Bla', stops: [{slot:'Sáng',route:'diem-den',id:'kon-tum',activity:'Xuống đèo khoảng 1,5–2 giờ. Ghé khu nhà thờ gỗ, nghỉ trưa và thưởng thức gỏi lá.'}] }], costs: {'Ăn uống':750000,'Tàu khứ hồi':450000,'Xe đường bộ':800000,'Lưu trú · 4 đêm':1000000} },
  { id: 'mot-ngay-bien', name: 'Một ngày bên biển', tags: ['bien', 'thien-nhien'], budget: [1, 2], days: [coast], costs: { 'Ăn uống': 90000, 'Đi lại': 80000 } },
  { id: 'mot-ngay-van-hoa', name: 'Núi Ấn, vị don', tags: ['van-hoa', 'am-thuc'], budget: [1, 1], days: [mountain], costs: { 'Ăn uống': 85000, 'Đi lại': 70000 } },
  { id: 'hai-ngay-ly-son', name: 'Một đêm trên đảo', tags: ['bien', 'am-thuc'], budget: [2, 3], days: [island, garlic], costs: { 'Ăn uống': 260000, 'Đi lại trên bờ': 160000, 'Tàu khứ hồi': 450000, 'Lưu trú · 1 đêm': 250000 } },
  { id: 'hai-ngay-nam', name: 'Từ làng muối đến Mỹ Khê', tags: ['van-hoa', 'bien'], budget: [2, 2], days: [south, coast], costs: { 'Ăn uống': 180000, 'Đi lại': 220000, 'Lưu trú · 1 đêm': 200000 } },
  { id: 'ba-ngay-tron', name: 'Từ núi Ấn ra đảo', tags: ['bien', 'thien-nhien', 'van-hoa'], budget: [2, 3], days: [mountain, island, garlic], costs: { 'Ăn uống': 370000, 'Đi lại trên bờ': 230000, 'Tàu khứ hồi': 450000, 'Lưu trú · 2 đêm': 500000 } },
  { id: 'ba-ngay-tiet-kiem', name: 'Ba ngày dọc đất liền', tags: ['thien-nhien', 'am-thuc'], budget: [1, 1], days: [mountain, coast, south], costs: { 'Ăn uống': 240000, 'Đi lại': 200000, 'Lưu trú · 2 đêm': 300000 } },
]