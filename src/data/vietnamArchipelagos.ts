export type ArchipelagoId = 'hoang-sa' | 'truong-sa'
export type ArchipelagoFeatureKind = 'island' | 'label'

export type ArchipelagoProperties = {
  kind: ArchipelagoFeatureKind
  archipelago: ArchipelagoId
  name: string
  cluster: string
}

type ArchipelagoFeature = {
  type: 'Feature'
  properties: ArchipelagoProperties
  geometry: { type: 'Point'; coordinates: [number, number] }
}

type ArchipelagoFeatureCollection = {
  type: 'FeatureCollection'
  features: ArchipelagoFeature[]
}

const island = (archipelago: ArchipelagoId, name: string, coordinates: [number, number], cluster: string): ArchipelagoFeature => ({
  type: 'Feature',
  properties: { kind: 'island', archipelago, name, cluster },
  geometry: { type: 'Point', coordinates },
})

const label = (archipelago: ArchipelagoId, name: string, coordinates: [number, number], cluster: string): ArchipelagoFeature => ({
  type: 'Feature',
  properties: { kind: 'label', archipelago, name, cluster },
  geometry: { type: 'Point', coordinates },
})

export const vietnamArchipelagos: ArchipelagoFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    island('hoang-sa', 'Đảo Hoàng Sa', [112.3333, 16.5333], 'Nhóm phía đông Hoàng Sa'),
    island('hoang-sa', 'Đảo Phú Lâm', [112.3333, 16.8333], 'Nhóm phía đông Hoàng Sa'),
    island('hoang-sa', 'Đảo Cây', [112.2667, 16.9667], 'Nhóm phía đông Hoàng Sa'),
    island('hoang-sa', 'Đảo Linh Côn', [112.7333, 16.6667], 'Nhóm phía đông Hoàng Sa'),
    island('hoang-sa', 'Đảo Tri Tôn', [111.1167, 15.7833], 'Nhóm phía tây Hoàng Sa'),
    island('hoang-sa', 'Đảo Quang Ảnh', [111.5, 16.45], 'Nhóm phía tây Hoàng Sa'),
    island('hoang-sa', 'Đảo Hữu Nhật', [111.6, 16.5167], 'Nhóm phía tây Hoàng Sa'),
    island('hoang-sa', 'Đảo Duy Mộng', [111.6167, 16.5], 'Nhóm phía tây Hoàng Sa'),
    label('hoang-sa', 'Quần đảo Hoàng Sa', [112.0, 16.55], 'Hoàng Sa'),
    island('truong-sa', 'Đảo Trường Sa', [111.8833, 8.6333], 'Nhóm phía tây Trường Sa'),
    island('truong-sa', 'Đảo Sinh Tồn', [114.3333, 9.8833], 'Nhóm phía đông Trường Sa'),
    island('truong-sa', 'Đảo Song Tử Tây', [114.3333, 11.4333], 'Nhóm phía bắc Trường Sa'),
    island('truong-sa', 'Đảo Sơn Ca', [114.4833, 10.3833], 'Nhóm phía đông Trường Sa'),
    island('truong-sa', 'Đảo Nam Yết', [114.3667, 10.1833], 'Nhóm phía đông Trường Sa'),
    island('truong-sa', 'Đảo Phan Vinh', [114.0667, 8.9667], 'Nhóm phía tây Trường Sa'),
    island('truong-sa', 'Đảo An Bang', [112.9, 7.8833], 'Nhóm phía nam Trường Sa'),
    island('truong-sa', 'Đảo Thị Tứ', [114.2667, 11.05], 'Nhóm phía bắc Trường Sa'),
    island('truong-sa', 'Đảo Loại Ta', [114.3667, 10.6833], 'Nhóm phía đông Trường Sa'),
    island('truong-sa', 'Đảo Bến Lạc', [114.4667, 10.7333], 'Nhóm phía đông Trường Sa'),
    label('truong-sa', 'Quần đảo Trường Sa', [114.1, 9.85], 'Trường Sa'),
  ],
}