import type { IncomingMessage, ServerResponse } from 'node:http'
import { getCache } from '@vercel/functions'
import { fetchTiers, standardBoard } from '../server/ferry-tiers.ts'
import type { Keys } from '../server/ferry-notice.ts'
import type { FerryResponse, PortBoard } from '../src/features/ferry/port-types.ts'
import { vnClock } from '../src/features/ferry/schedule.ts'

const pending=new Map<string,Promise<FerryResponse>>()
let memory:{board:FerryResponse;expires:number}|undefined

export function mergeVerified(board:PortBoard,previous?:PortBoard):PortBoard {
  return {...board,routes:board.routes.map(row=>{
    if(row.state!=='unavailable'||previous?.day!==board.day)return row
    const last=previous.routes.find(r=>r.direction===row.direction&&r.checkedAt)
    return last?{...last,state:'cached'}:row
  })}
}
async function lookup(day:string,refresh:boolean,keys:Keys) {
  const cache=process.env.VERCEL?getCache():undefined, key=`ferry-tiers-v1:${day}`
  const saved=await cache?.get(key).catch(()=>undefined) as typeof memory
  const prior=saved?.board.day===day?saved:memory?.board.day===day?memory:undefined
  if(!refresh && prior && prior.expires>Date.now())return prior.board
  const board=await fetchTiers(day,keys)
  memory={board,expires:Date.now()+(board.sourceType==='standard'?60000:3600000)}
  await cache?.set(key,memory,{ttl:86400}).catch(()=>undefined)
  return board
}
export async function serveFerry(req:IncomingMessage,res:ServerResponse,settings:Keys & {secret?:string}) {
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store')
  if(req.method!=='GET'){res.setHeader('Allow','GET');res.statusCode=405;res.end('{}');return}
  const refresh=new URL(req.url??'/', 'http://localhost').searchParams.get('refresh')==='1'
  if(refresh&&(!settings.secret||req.headers.authorization!==`Bearer ${settings.secret}`)){res.statusCode=401;res.end('{}');return}
  const day=vnClock(Date.now()).day
  let job=pending.get(day)
  if(!job){job=lookup(day,refresh,settings).catch(()=>standardBoard(day)).finally(()=>pending.delete(day));pending.set(day,job)}
  const board=await job
  if(!refresh)res.setHeader('Cache-Control',board.sourceType!=='standard'?'public, s-maxage=3600, stale-while-revalidate=7200':'public, s-maxage=60')
  res.end(JSON.stringify(board))
}
export default function handler(req:IncomingMessage,res:ServerResponse){return serveFerry(req,res,{secret:process.env.CRON_SECRET,groq:process.env.GROQ_API_KEY||process.env.VITE_GROQ_API_KEY,model:process.env.GROQ_MODEL,gemini:process.env.GEMINI_API_KEY||process.env.VITE_GEMINI_API_KEY})}