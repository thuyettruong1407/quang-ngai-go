import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { plannerResponse as planner } from '../server/planner-api.ts'

const vite=await createServer({server:{middlewareMode:true},appType:'custom'})
const original=globalThis.fetch
try {
  const {makePlan}=await vite.ssrLoadModule('/src/features/itinerary/weather-plan.ts')
  const {forecastDays,regions,outlook}=await vite.ssrLoadModule('/src/lib/planner-weather.ts')
  const date='2026-12-15'
  globalThis.fetch=async url=>{
    assert.equal(new URL(url).searchParams.get('forecast_days'),'7')
    return Response.json({daily:{time:[date],weather_code:[61],temperature_2m_min:[21],temperature_2m_max:[26],precipitation_probability_max:[60],wind_speed_10m_max:[30]}})
  }
  const weather=await forecastDays(regions[1],date,1)
  assert.equal(outlook(weather[0]).windy,true);assert.equal(outlook(weather[0]).wet,true)
  const mainland={id:'/an-gi/don',zone:0,category:'quan-an',name:'Quán Don',area:'TP. Quảng Ngãi',hours:'',description:'Don nóng',dishes:['Don nóng']}
  const catalog=[mainland,{...mainland,id:'/an-gi/island',zone:1}]
  for(const scenario of ['success','quota','bad-id','bad-dish','missing','missing-model']) {
    globalThis.fetch=async (_,opts)=>{
      const input=JSON.parse(opts.body)
      assert.deepEqual(input.days[0].allowed,[mainland.id])
      const upstream=globalThis.fetch
      globalThis.fetch=async (url,options)=>{
        assert.equal(url,'https://api.groq.com/openai/v1/chat/completions')
        assert.equal(JSON.parse(options.body).model,scenario==='missing-model'?'unavailable':'openai/gpt-oss-120b')
        if(scenario==='missing-model')return Response.json({error:{code:'model_not_found'}},{status:404})
        if(scenario==='quota')return new Response(null,{status:429})
        const content=JSON.stringify({summary:'Món ngoài danh mục',days:[{stops:Array.from({length:4},()=>({id:scenario==='bad-id'?'invalid':mainland.id,dishIndex:scenario==='bad-dish'?3:0,reason:'Món ngoài danh mục'}))}]})
        return Response.json({choices:[{message:{content}}]})
      }
      let response
      const res={statusCode:0,setHeader(){},end(body){response=new Response(body,{status:this.statusCode})}}
      try{await planner({method:'POST',headers:{'content-type':'application/json'},body:input},res,scenario==='missing'?'':'test',scenario==='missing-model'?'unavailable':undefined)}finally{globalThis.fetch=upstream}
      return response
    }
    const {trip,note}=await makePlan(1,weather,catalog,'ẩm thực',{days:1,budget:1,tags:[]},0)
    assert.equal(trip.days[0].title,'15/12/2026')
    if(scenario!=='success'){assert.match(note,/gợi ý theo thời tiết/);assert.doesNotMatch(note,/groq|gemini|HTTP/i)}
    assert.equal(trip.source,scenario==='success'?'groq':'weather');assert.equal(trip.days[0].activities.length,4)
    assert.ok(trip.days[0].activities.every(a=>a.href===mainland.id));assert.match(trip.days[0].weather,/đất liền/)
    for(const a of trip.days[0].activities){assert.match(a.description,/Món gợi ý: Don nóng/);assert.doesNotMatch(a.description,/ngoài danh mục/)}
  }
  await assert.rejects(makePlan(1,weather,[],'',{days:1,budget:1,tags:[]},0),/Chưa có địa điểm/)
  console.log('PASS: daily weather, safety thresholds, Groq JSON, quota, missing key and invalid place ID')
}finally{globalThis.fetch=original;await vite.close()}