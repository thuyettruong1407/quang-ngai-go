import { useEffect, useState } from 'react'
import { useRows } from '../../lib/cloud'
import { table, vnClock, type Ferry } from './schedule'
export function useFerryClock() {
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{const tick=()=>setNow(Date.now());const t=setInterval(tick,10000);document.addEventListener('visibilitychange',tick);return ()=>{clearInterval(t);document.removeEventListener('visibilitychange',tick)}},[])
  return vnClock(now)
}
export function useFerry() {
  const {day,time}=useFerryClock()
  return {day,time,...useRows<Ferry>(table,undefined,'serviceDate',day)}
}