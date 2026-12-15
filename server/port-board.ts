import { load } from 'cheerio'
import { directions, type Direction, type PortResult, type PortBoard } from '../src/features/ferry/port-types.ts'

const origin='https://cangsaky.com.vn/'
export const browserHeaders={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Language':'vi-VN,vi;q=0.9'}
const clean=(text:string)=>text.replace(/\s+/g,' ').trim()
const unknown='Chưa công bố'
export const unavailable=(direction:Direction):PortResult=>({direction,state:'unavailable',checkedAt:null,trips:[]})

async function read(response:Response) {
  if(!response.ok || !response.body) throw Error('Port unavailable')
  const reader=response.body.getReader(), chunks:Buffer[]=[]
  let size=0
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length
    if(size>1500000){await reader.cancel();throw Error('Unexpected page size')}
    chunks.push(Buffer.from(value))}
  return Buffer.concat(chunks).toString('utf8')
}
export function parseTrips(html:string,date:string,direction:Direction) {
  const $=load(html), cards=$('.trip-card').toArray()
  if(!cards.length && !/chưa có chuyến tàu đăng ký khai thác trong ngày bạn chọn/i.test(clean($.root().text()))) throw Error('Unrecognized schedule')
  return cards.map(el=>{
    const card=$(el), ends=card.find('.route-two .route-one').map((_,e)=>clean($(e).text())).get()
    if(ends.join('|')!==directions[direction].join('|') || clean(card.find('.route-time strong div').text())!==date) throw Error('Unexpected route or date')
    const times=card.find('.trip-time .time-info').map((_,e)=>clean($(e).text())).get()
    if(times.some(t=>t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw Error('Invalid time')
    const vessel=card.find('.trip-info-logo').first().clone();vessel.children().remove()
    const label=clean(card.text())
    const status=/tạm hoãn|hủy chuyến/i.test(label)?'Tạm hoãn':/trễ giờ|chậm chuyến/i.test(label)?'Trễ giờ':unknown
    const timing=card.find('.route-time strong').first().clone()
    timing.children().remove()
    const notes=card.find('.note').map((_,e)=>clean($(e).text())).get()
    const href=card.find('a[href*="op=muavexe"]').attr('href')
    let vehicleUrl:string|undefined
    if(href?.startsWith('/index.php?')) {
      const url=new URL(href,origin)
      if(url.origin===new URL(origin).origin && url.searchParams.get('op')==='muavexe' && /^\d+$/.test(url.searchParams.get('tripid')??'')) vehicleUrl=url.href
    }
    return {departureTime:times[0]||unknown,arrivalTime:times[1]||unknown,vesselName:clean(vessel.text())||unknown,ticketPrice:clean(card.find('.price').first().text())||unknown,status,
      duration:clean(timing.text()),vehicleNote:notes.find(n=>/xe gắn máy|gửi xe/i.test(n)),seatNote:notes.find(n=>/ghế trống/i.test(n)),vehicleUrl,canBook:card.find('.div-choose [onclick^="book_other("]').length>0}
  })
}
export async function extract(day:string,signal=AbortSignal.timeout(5000)):Promise<PortBoard> {
  const date=day.split('-').reverse().join('/'), keys=Object.keys(directions) as Direction[]
  const response=await fetch(origin,{headers:browserHeaders,redirect:'error',signal})
  const cookie=response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')
  const $=load(await read(response)), scripts=$('script:not([src])').map((_,s)=>$(s).text()).get().join('\n')
  const queries=new Map<Direction,{url:string;id:string}>()
  for(const block of $('[id="Lich-chay-tau"]').toArray()) {
    const options=$(block).find('select option').toArray().filter(o=>/^\d+$/.test($(o).val()?.toString()??'') && $(o).val()!=='0')
    const ids=options.map(o=>$(o).val()).join(',')
    const suffix=scripts.match(new RegExp(`fill_lich=1&all_route=${ids}&check_security=[a-zA-Z0-9]+`))?.[0]
    if(!suffix)continue
    for(const o of options){const key=keys.find(k=>directions[k].join(' - ')===clean($(o).text()));if(key)queries.set(key,{url:`${origin}index.php?language=vi&nv=muave&op=main&${suffix}`,id:String($(o).val())})}
  }
  return {day,routes:await Promise.all(keys.map(async direction=>{
    const query=queries.get(direction);if(!query)return unavailable(direction)
    try {
      const res=await fetch(query.url,{method:'POST',redirect:'error',headers:{...browserHeaders,Cookie:cookie,Referer:origin,'X-Requested-With':'XMLHttpRequest'},body:new URLSearchParams({date,route_id:query.id}),signal})
      const json=JSON.parse(await read(res));if(json?.status!=='success'||typeof json.data!=='string')throw Error('Lookup failed')
      return {direction,state:'verified' as const,checkedAt:new Date().toISOString(),trips:parseTrips(json.data,date,direction)}
    } catch {return unavailable(direction)}
  }))}
}