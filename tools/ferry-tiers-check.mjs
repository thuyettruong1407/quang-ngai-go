import assert from 'node:assert/strict'
import { fetchTiers } from '../server/ferry-tiers.ts'

const day='2026-12-14',date='14/12/2026'
const evidence='Sa Kỳ → Lý Sơn 08:00 08:45 Tàu A 180.000đ'
const payload={date,schedules:[{direction:'saky-lyson',departureTime:'08:00',arrivalTime:'08:45',vesselName:'Tàu A',ticketPrice:'180.000đ',status:'scheduled',evidence}]}
const original=globalThis.fetch
try {
  for(const [scenario,expected] of [['text','live-port'],['image','live-port'],['agency','live-agency'],['old','standard'],['quota','standard'],['timeout','standard']]) {
    globalThis.fetch=async(input,options)=>{
      const url=String(input)
      assert.ok(options.signal);assert.equal(options.headers['Accept-Language'],'vi-VN,vi;q=0.9')
      if(scenario==='timeout') throw new DOMException('timeout','TimeoutError')
      if(url==='https://cangsaky.com.vn/')return new Response('<main/>')
      if(url.includes('groq.com'))return scenario==='quota'?new Response(null,{status:429}):Response.json({choices:[{message:{content:JSON.stringify(payload)}}]})
      if(url.includes('googleapis.com'))return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(payload)}]}}]})
      if(url.endsWith('/schedule.png'))return new Response('fixture',{headers:{'content-type':'image/png'}})
      if(scenario==='image')return new Response('<main><img src="/schedule.png" alt="Lịch tàu"></main>')
      if(scenario==='agency' && url.includes('cangsaky'))return new Response('<main/>')
      return new Response(`<main>Lịch ngày ${scenario==='old'?'13/12/2026':date} ${evidence}</main>`)
    }
    const data=await fetchTiers(day,{groq:'fixture',gemini:'fixture'})
    assert.equal(data.sourceType,expected,scenario);assert.equal(data.date,date)
    assert.ok(Number.isFinite(Date.parse(data.updatedAt)))
    if(expected==='standard'){
      assert.equal(data.schedules.length,11);assert.match(data.schedules.at(-1).note,/Khung hoạt động/)
    }else{assert.equal(data.schedules.length,1);assert.equal(data.schedules[0].vesselName,'Tàu A')}
  }
  console.log('PASS: port text, port image, agency, wrong date, quota, timeout and standard contract')
}finally{globalThis.fetch=original}