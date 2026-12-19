import { auth } from './firebase'

export type Plan = {id:string; name:string; days:number; amount:number}
export const money = (n:number) => n.toLocaleString('vi-VN')+' ₫'
export const vietnam = (ms:number) => new Date(ms).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
export async function payment<T>(action:string, body?:Record<string,string>):Promise<T> {
  const token = action === 'plans' ? null : await auth?.currentUser?.getIdToken()
  const response = await fetch('/api/payments?action='+action,{
    method:body?'POST':'GET',cache:'no-store',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',...(token && {Authorization:`Bearer ${token}`})},
    body:body && JSON.stringify(body),
  })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error(String(response.status))
  return response.json()
}