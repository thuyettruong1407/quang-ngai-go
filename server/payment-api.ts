import type { IncomingMessage, ServerResponse } from 'node:http'
import { Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { database, HttpError, identity, plans } from '../server/membership.ts'
import { adjust, authenticate, createOrder, orderStatus, receive, view } from '../server/payments.ts'

async function json(req: IncomingMessage & {body?:unknown}):Promise<DocumentData> {
  if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') throw new HttpError(400)
  let raw = ''
  if (req.body !== undefined) raw = JSON.stringify(req.body)
  else {
    req.setEncoding('utf8')
    for await (const part of req) {
      raw += part
      if (raw.length > 16384) throw new HttpError(413)
    }
  }
  if (raw.length > 16384) throw new HttpError(413)
  try {
    const body = JSON.parse(raw)
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { throw new HttpError(400) }
  throw new HttpError(400)
}
async function route(req: IncomingMessage) {
  const query = new URL(req.url ?? '/', 'http://localhost').searchParams
  const action = query.get('action'), get = req.method === 'GET'
  if (get && action === 'plans') return plans
  if (action === 'webhook') {
    authenticate(req.headers.authorization)
    await receive(database(),await json(req))
    return {success:true}
  }
  const {uid,user,db} = await identity(req)
  if (action === 'create') return createOrder(db,uid,await json(req))
  if (get && action === 'status') return orderStatus(db,uid,query.get('code') ?? '')
  if (user.role !== 'admin') throw new HttpError(403)
  if (action === 'adjust') {
    await adjust(db,uid,await json(req))
    return {success:true}
  }
  if (get && action === 'detail') {
    const id = query.get('id') ?? ''
    if (!/^sepay_\d+$/.test(id)) throw new HttpError(400)
    return (await db.collection('paymentTransactions').doc(id).get()).data()?.rawPayload ?? null
  }
  if (get && action === 'report') {
    const from = Number(query.get('from')), to = Number(query.get('to'))
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to <= from || to > 253402300799999) throw new HttpError(400)
    const read = (name:string) => db.collection(name).where('createdAt','>=',Timestamp.fromMillis(from)).where('createdAt','<',Timestamp.fromMillis(to)).orderBy('createdAt','desc').select('code','uid','amount','createdAt','expiresAt','planId','reason','status','orderId','note').get()
    const [orders,payments] = await Promise.all([read('paymentOrders'),read('paymentTransactions')])
    return [...orders.docs,...payments.docs].map(doc=>{
      const row = doc.data()
      return {...row,id:doc.id,status:row.code ? view(row).status : row.status,createdAt:row.createdAt.toMillis()}
    })
  }
  throw new HttpError(404)
}
export default async function payments(req:IncomingMessage,res:ServerResponse) {
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.setHeader('Cache-Control','private, no-store')
  try { res.end(JSON.stringify(await route(req))) }
  catch (error) {
    res.statusCode = error instanceof HttpError ? error.status : 503
    res.end(JSON.stringify({success:false}))
  }
}