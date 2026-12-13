export type Point = [number, number]
export const center: Point = [15.1205, 108.7923]

function numeric(value: unknown) {
  if (typeof value === 'number') return value
  return typeof value === 'string' && value.trim() ? Number(value) : NaN
}

export function point(latitude: unknown, longitude: unknown): Point | undefined {
  const lat = numeric(latitude), lng = numeric(longitude)
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng]
}