export const dishKinds = {
  'hai-san': 'Hải sản',
  'mon-ca': 'Món cá',
  'mon-ga': 'Món gà',
  'dac-san-dia-phuong': 'Đặc sản địa phương',
  'bun-pho': 'Bún & phở',
  lau: 'Lẩu',
  'do-nuong': 'Đồ nướng',
  'com-xoi': 'Cơm & xôi',
} as const
export const tiers = { 1: 'Bình dân', 2: 'Vừa túi', 3: 'Cao hơn' } as const
export type MenuItem = { id: string; name: string; priceVnd: number | null }
export type Eatery = {
  id: string; name: string; area: string; dish: string; sponsored: boolean; imageUrl: string | null
  kind: keyof typeof dishKinds; priceTier: keyof typeof tiers; hours: string; address: string; menu: MenuItem[]
}

// Demonstration catalog: these are not verified listings or current prices.
export const eateries: Eatery[] = [
  { id: 'don-co-luy', name: 'Don Cô Lũy', area: 'Xã Tịnh Khê', dish: 'Don nóng & bánh tráng', sponsored: true, imageUrl: null, kind: 'dac-san-dia-phuong', priceTier: 1, address: 'Khu vực Cô Lũy', hours: '15:00 – 20:00', menu: [
    { id: 'don', name: 'Don nóng · tô', priceVnd: 20000 }, { id: 'banh', name: 'Bánh tráng nướng · cái', priceVnd: 5000 }] },
  { id: 'com-ga-nho', name: 'Bếp Quảng', area: 'Xã Sơn Tịnh', dish: 'Cơm gà đồi quê', sponsored: true, imageUrl: null, kind: 'mon-ga', priceTier: 2, address: 'Khu vực Sơn Tịnh', hours: '10:00 – 14:00', menu: [
    { id: 'com', name: 'Cơm gà xé · phần', priceVnd: 45000 }, { id: 'goi', name: 'Gỏi gà · đĩa', priceVnd: 65000 }] },
  { id: 'hai-san-ly-son', name: 'Gió Biển Lý Sơn', area: 'Đặc khu Lý Sơn', dish: 'Hải sản tươi trong ngày', sponsored: true, imageUrl: null, kind: 'hai-san', priceTier: 3, address: 'Khu vực cảng Lý Sơn', hours: '11:00 – 21:00', menu: [
    { id: 'muc', name: 'Mực hấp · đĩa', priceVnd: 140000 }, { id: 'cua', name: 'Cua theo ngày · kg', priceVnd: null }] },
  { id: 'keo-guong', name: 'Kẹo gương Quảng Ngãi', area: 'Phường Cẩm Thành', dish: 'Kẹo mạch nha giòn, rắc mè và đậu phộng', sponsored: false, imageUrl: null, kind: 'dac-san-dia-phuong', priceTier: 1, address: 'Khu vực chợ Quảng Ngãi', hours: '07:00 – 17:00', menu: [
    { id: 'goi', name: 'Kẹo gương · gói 150 g', priceVnd: 25000 }] },
  { id: 'toi-ly-son', name: 'Tỏi Lý Sơn', area: 'Đặc khu Lý Sơn', dish: 'Tỏi đảo phơi khô', sponsored: false, imageUrl: null, kind: 'dac-san-dia-phuong', priceTier: 2, address: 'Khu vực chợ Lý Sơn', hours: '06:00 – 16:00', menu: [
    { id: 'tui', name: 'Tỏi khô · túi 500 g', priceVnd: 60000 }] },
  { id: 'ram-bap', name: 'Ram bắp xứ Quảng', area: 'Phường Cẩm Thành', dish: 'Ram bắp cuốn rau sống', sponsored: false, imageUrl: null, kind: 'do-nuong', priceTier: 1, address: 'Khu vực trung tâm thành phố', hours: '14:00 – 19:00', menu: [
    { id: 'ram', name: 'Ram bắp · phần 5 cuốn', priceVnd: 25000 }] },
]