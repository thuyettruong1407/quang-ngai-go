import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { navigation } from '../server/navigation-handler.ts'
import { engine } from '../src/features/map/navigation/engine.ts'
import { normalize } from '../src/features/map/navigation/route.ts'
import { session } from '../src/features/map/navigation/session.ts'

const a=[108,15], b=[108.001,15], c=[108.001,15.001]
const step=(location,type,distance)=>({distance,duration:distance/2,maneuver:{location,type,instruction:type}})
const route=normalize({distance:218,duration:109,geometry:{type:'LineString',coordinates:[a,b,c]},legs:[{steps:[
  {...step(a,'depart',107),voiceInstructions:[{announcement:'Rẽ trái',distanceAlongGeometry:45}]},step(b,'turn',111),step(c,'arrive',0)]}]})
const flush=()=>new Promise(resolve=>setImmediate(resolve))
const input={origin:a,destination:c,profile:'walking'}
async function api(body=input) {
  const res=new EventEmitter()
  res.writeHead=code=>{ res.code=code }
  res.end=value=>{ res.value=JSON.parse(value) }
  await navigation({method:'POST',headers:{'content-type':'application/json'},body,socket:{remoteAddress:'local'}},res,'test')
  return res
}
test('route API validates coordinates and profile before fetching',async()=>{
  for (const field of [{profile:'motorcycle'},{origin:[15,108]},{destination:['108',15]}]) assert.equal((await api({...input,...field})).code,400)
})
test('Directions query, route normalization and upstream errors',async t=>{
  let url, result={code:'Ok',routes:[route]}, status=200
  t.mock.method(globalThis,'fetch',async u=>{url=new URL(u);return Response.json(result,{status})})
  const r=await api()
  assert.equal(r.code,200); assert.equal(r.value.steps.length,3); assert.equal(r.value.voiceInstructions.length,1)
  assert.match(url.pathname,/walking\/108,15;108.001,15.001/)
  for (const [key,value] of Object.entries({language:'vi',steps:'true',overview:'full',geometries:'geojson',voice_instructions:'true',banner_instructions:'true'})) assert.equal(url.searchParams.get(key),value)
  result={code:'NoRoute'}; assert.equal((await api()).code,422)
  status=429; assert.equal((await api()).code,429)
  status=403; assert.equal((await api()).code,502)
})
test('upstream timeout cancels request',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(globalThis,'fetch',(_,options)=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error()))))
  const response=api(); await flush(); t.mock.timers.tick(11001)
  assert.equal((await response).code,504)
})
test('progress, junction hysteresis, ETA and confirmed arrival',()=>{
  const run=engine(route)
  let time=100000
  const move=point=>run({point,time:time+=5000,accuracy:5,speed:8})
  assert.equal(move(a).index,0)
  assert.equal(move([108.00096,15]).index,0)
  const next=move([108.001,15.0001]); assert.equal(next.index,1); assert.ok(next.duration<55)
  assert.equal(move(c).arrived,false); assert.equal(move(c).arrived,true)
})

function setup(t,provider) {
  let state,receive,fail,count=0,cleared=0,time=Date.now()-12500,offline=false
  const requests=[], spoken=[]
  const geo={watchPosition(ok,err,options){assert.deepEqual(options,{enableHighAccuracy:true,maximumAge:0,timeout:10000});receive=ok;fail=err;return ++count},clearWatch(){cleared++}}
  const synth={getVoices:()=>[{lang:'vi-VN'}],addEventListener(){},removeEventListener(){},speak(u){spoken.push(u.text)},cancel(){}}
  globalThis.window={isSecureContext:true,speechSynthesis:synth,SpeechSynthesisUtterance:class {constructor(text){this.text=text}}}
  Object.defineProperties(navigator,{geolocation:{configurable:true,value:geo},onLine:{configurable:true,get:()=>!offline}})
  t.mock.method(globalThis,'fetch',async(_,options)=>{
    requests.push(JSON.parse(options.body))
    if (provider) return provider(requests.at(-1),options.signal,requests.length)
    if (requests.length>1 && requests.at(-1).profile==='driving') throw TypeError('network')
    return Response.json(route)
  })
  const trip=session(c,s=>{state=s})
  t.after(()=>{trip.dispose();delete globalThis.window;delete navigator.geolocation;delete navigator.onLine})
  const fix=([longitude,latitude]=a,accuracy=6)=>receive({coords:{latitude,longitude,accuracy,speed:8},timestamp:time+=2000})
  return {trip,fix,requests,spoken,fail:code=>fail({code}),state:()=>state,offline:()=>{offline=true},active:()=>count-cleared}
}
test('low accuracy, GPS loss, permission denial, retry and cleanup',async t=>{
  const x=setup(t)
  x.fix(a,251);assert.equal(x.requests.length,0);assert.equal(x.state().status,'preview')
  x.fail(2);assert.equal(x.state().status,'preview')
  x.fail(1);assert.equal(x.state().status,'gps_denied');assert.equal(x.active(),0)
  x.trip.retry();x.fix();await flush();assert.equal(x.state().status,'navigating');assert.equal(x.active(),1)
  x.trip.dispose();assert.equal(x.active(),0)
})
test('weak GPS: only a selected origin can preview; guidance waits for a fresh GPS route',async t=>{
  const x=setup(t,()=>Response.json(route))
  x.fix(a,1500);assert.match(x.state().gpsNotice,/1500 m/);assert.equal(x.requests.length,0)
  x.trip.preview([NaN,15]);assert.equal(x.requests.length,0)
  x.trip.preview(b);await flush();assert.deepEqual(x.requests[0].origin,b)
  x.fix(a,151);assert.equal(x.state().started,undefined);assert.ok(x.state().route)
  x.trip.choose('walking');await flush();assert.equal(x.requests[1].profile,'walking')
  x.fix(a,150);assert.equal(x.state().route,undefined);await flush()
  assert.equal(x.state().status,'navigating');assert.deepEqual(x.requests[2].origin,a)
  assert.equal(x.state().previewFrom,undefined);assert.equal(x.active(),1)
  x.trip.start();assert.equal(x.state().status,'navigating')
  x.fail(2);x.trip.preview(b);assert.equal(x.requests.length,4)
})
test('a delayed preview cannot replace the GPS route',async t=>{
  let resolvePreview,signal
  const x=setup(t,(_,abort,n)=>{
    if(n===1){signal=abort;return new Promise(resolve=>{resolvePreview=resolve})}
    return Response.json(route)
  })
  x.fix(a,300);x.trip.preview(b);x.fix(a,5);await flush()
  assert.ok(signal.aborted);resolvePreview(Response.json({...route,distance:777}));await flush()
  assert.equal(x.state().route.distance,218);assert.equal(x.state().status,'navigating')
})
test('60 m auto starts; 61 and 250 m allow immediate manual start',async t=>{
  for(const accuracy of [60,61,250]) {
    const x=setup(t);x.fix(a,accuracy);await flush()
    assert.equal(x.state().status,accuracy===60?'navigating':'ready')
    x.trip.start();assert.equal(x.state().status,'navigating');x.trip.dispose()
  }
})
test('projection does not mask >35m deviation; reset on return and sparse readings',()=>{
  const run=engine(route)
  const move=(time,offset)=>run({point:[108.0004,15-offset/111195],time,accuracy:125})
  const p=move(1000,36);assert.ok(Math.abs(p.displayPoint[1]-15)<1e-9);assert.ok(p.gap>35)
  assert.equal(move(3000,34).reroute,false);assert.equal(move(4000,36).reroute,false)
  assert.equal(move(8000,36).reroute,false);assert.equal(move(10999,36).reroute,false)
  assert.equal(move(11000,36).reroute,true)
})
test('loss in motion pauses speech and rerouting; resumed route uses sensor origin',async t=>{
  const x=setup(t,()=>Response.json(route));x.fix(a,90);await flush();x.trip.start()
  const started=x.state().started;x.fix(b,900);assert.equal(x.state().status,'preview');assert.ok(x.state().route)
  x.fix(b,180);assert.equal(x.requests.length,1);x.fix(b,149);await flush()
  assert.equal(x.state().status,'navigating');assert.deepEqual(x.requests[1].origin,b);assert.equal(x.state().started,started)
})
test('mode changes, speech deduplication and mute',async t=>{
  const x=setup(t);x.fix();await flush();x.trip.choose('walking');await flush()
  assert.equal(x.requests.at(-1).profile,'walking');x.trip.start();x.trip.sound()
  x.fix([108.00065,15]);x.fix([108.0007,15]);assert.equal(x.spoken.filter(v=>v==='Rẽ trái').length,1)
  const count=x.spoken.length;x.trip.sound();x.fix([108.001,15.0002]);x.fix([108.001,15.00085]);assert.equal(x.spoken.length,count)
})
test('off-route confirmation, reroute failure preserves route and cooldown',async t=>{
  const x=setup(t);x.fix();await flush();x.trip.start();const old=x.state().route
  const off=()=>x.fix([108,15.0006]);off();off();assert.equal(x.requests.length,1)
  off();await flush();assert.equal(x.state().route,old);assert.match(x.state().message,/Giữ tuyến cũ/)
  off();assert.equal(x.requests.length,2)
})
test('offline retains navigation without requests',async t=>{
  const x=setup(t);x.fix();await flush();x.trip.start();x.offline()
  for(let i=0;i<4;i++) x.fix([108,15.0006])
  assert.equal(x.state().status,'navigating');assert.equal(x.requests.length,1)
})
test('new transport profile cancels the previous request and ignores late responses',async t=>{
  let previous,complete
  const x=setup(t,(_,signal,n)=>{
    if(n===1){previous=signal;return new Promise(resolve=>{complete=resolve})}
    return Response.json(route)
  })
  x.fix();x.trip.choose('cycling');await flush()
  assert.ok(previous.aborted);assert.equal(x.state().profile,'cycling')
  complete(Response.json({error:'late'},{status:502}));await flush()
  assert.equal(x.state().status,'navigating');assert.equal(x.state().route.distance,218)
  assert.equal(x.state().profile,'cycling');assert.equal(x.state().message,'')
})
test('reroute from the last fix resets progress, then arrival releases GPS',async t=>{
  const off=[108,15.0006]
  const replacement={distance:116,duration:58,geometry:{type:'LineString',coordinates:[off,c]},legs:[{steps:[step(off,'depart',116),step(c,'arrive',0)]}]}
  const x=setup(t,(_,signal,n)=>Response.json(n===1?route:replacement))
  x.fix();await flush();x.trip.start();x.fix(off);x.fix(off);x.fix(off);await flush()
  assert.deepEqual(x.requests[1].origin,off);assert.equal(x.state().route.distance,116)
  assert.equal(x.state().progress.index,0);assert.equal(x.state().progress.remaining,116)
  x.fix([108.0005,15.0008]);x.fix(c);x.fix(c)
  assert.equal(x.state().status,'arrived');assert.equal(x.active(),0)
})