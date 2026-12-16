// Astronomical Vietnamese calendar, Ho Ngoc Duc's algorithm, UTC+7.
// Reference: https://www.informatik.uni-leipzig.de/~duc/amlich/calrules.html
const floor = Math.floor
const rad = Math.PI / 180
function julian(day: number, month: number, year: number) {
  const a = floor((14 - month) / 12), y = year + 4800 - a, m = month + 12 * a - 3
  return day + floor((153 * m + 2) / 5) + 365 * y + floor(y / 4) - floor(y / 100) + floor(y / 400) - 32045
}
function newMoon(k: number) {
  const t = k / 1236.85, t2 = t * t, t3 = t2 * t
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3
  jd += 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * rad)
  const m = (359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3) * rad
  const mp = (306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3) * rad
  const f = (21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3) * rad
  const c = (0.1734 - 0.000393 * t) * Math.sin(m) + 0.0021 * Math.sin(2 * m)
    - 0.4068 * Math.sin(mp) + 0.0161 * Math.sin(2 * mp) - 0.0004 * Math.sin(3 * mp)
    + 0.0104 * Math.sin(2 * f) - 0.0051 * Math.sin(m + mp) - 0.0074 * Math.sin(m - mp)
    + 0.0004 * Math.sin(2 * f + m) - 0.0004 * Math.sin(2 * f - m)
    - 0.0006 * Math.sin(2 * f + mp) + 0.001 * Math.sin(2 * f - mp) + 0.0005 * Math.sin(2 * mp + m)
  const delta = t < -11 ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3 : -0.000278 + 0.000265 * t + 0.000262 * t2
  return floor(jd + c - delta + 0.5 + 7 / 24)
}
function sunSector(jd: number) {
  const t = (jd - 2451545.5 - 7 / 24) / 36525, t2 = t * t
  const m = (357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2) * rad
  const l = (280.46645 + 36000.76983 * t + 0.0003032 * t2
    + (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(m)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * m) + 0.00029 * Math.sin(3 * m)) * rad
  return floor((l - Math.PI * 2 * floor(l / (Math.PI * 2))) / Math.PI * 6)
}
function month11(year: number) {
  const k = floor((julian(31, 12, year) - 2415021) / 29.530588853)
  const nm = newMoon(k)
  return sunSector(nm) >= 9 ? newMoon(k - 1) : nm
}
/** Regular lunar month only: annual festivals do not repeat in a leap month. */
export function lunarToSolar(day: number, month: number, year: number): string {
  const a = month < 11 ? month11(year - 1) : month11(year)
  const b = month < 11 ? month11(year) : month11(year + 1)
  const k = floor(0.5 + (a - 2415021.076998695) / 29.530588853)
  let offset = month - 11
  if (offset < 0) offset += 12
  if (b - a > 365) {
    let i = 1, previous = sunSector(newMoon(k + i))
    do {
      i++
      const next = sunSector(newMoon(k + i))
      if (next === previous) break
      previous = next
    } while (i < 14)
    if (offset >= i - 1) offset++
  }
  return new Date((newMoon(k + offset) + day - 1 - 2440588) * 86400000).toISOString().slice(0, 10)
}