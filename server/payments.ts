import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Timestamp, type DocumentData, type Firestore, type Transaction, type DocumentReference } from 'firebase-admin/firestore'
import { entitlement, HttpError, plans } from './membership.ts'

const codePattern = /^QNG[A-F0-9]{16}$/
function bankConfig() {
  const { PAYMENT_ACCOUNT: account, PAYMENT_BANK: bank, PAYMENT_HOLDER: holder, SEPAY_WEBHOOK_KEY: key, PAYMENT_MODE: mode } = process.env
  if (!account || !/^\d{5,24}$/.test(account) || !bank || !/^[a-z0-9]{2,40}$/i.test(bank) || !holder?.trim() || !key || key.trim().length < 16) throw new HttpError(503)
  return { account, bank, holder, mode }
}
export function authenticate(value?: string) {
  bankConfig()
  const expected = Buffer.from(`Apikey ${process.env.SEPAY_WEBHOOK_KEY}`)
  const actual = Buffer.from(value ?? '')
  if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) throw new HttpError(401)
}
export function view(o: DocumentData) {
  const status = o.status === 'PENDING' && o.expiresAt.toMillis() <= Date.now() ? 'EXPIRED' : o.status
  const qr = new URL('https://vietqr.app/img')
  qr.search = new URLSearchParams({acc:o.account, bank:o.bank, amount:String(o.amount), des:o.memo, template:'compact'}).toString()
  return { ...o, status, qr: status === 'PENDING' && o.mode === 'live' ? qr.href : null,
    expiresAt:o.expiresAt.toMillis(), startedAt:o.startedAt?.toMillis(), premiumUntil:o.premiumUntil?.toMillis() }
}
export async function createOrder(db: Firestore, uid: string, input: DocumentData) {
  const plan = plans.find(p => p.id === input.planId)
  if (!plan || Object.keys(input).length !== 1) throw new HttpError(400)
  const bank = bankConfig()
  const code = 'QNG'+randomBytes(8).toString('hex').toUpperCase()
  const rate = db.collection('paymentLimits').doc(uid)
  return db.runTransaction(async tx => {
    const [limit, user] = await tx.getAll(rate,db.collection('users').doc(uid))
    if (user.get('locked') !== false) throw new HttpError(403)
    const now = Timestamp.now(), ms = now.toMillis()
    const recent = (limit.data()?.times ?? []).filter((time:number) => time > ms-60000)
    if (recent.length >= 5) throw new HttpError(429)
    const memo = (bank.bank.toLowerCase() === 'vietinbank' ? 'SEVQR ' : '') + code
    const order = { ...bank, code, memo, uid, planId:plan.id, amount:plan.amount, name:plan.name, days:plan.days,
      createdAt:now, updatedAt:now, expiresAt:Timestamp.fromMillis(ms+900000), paidAt:null, status:'PENDING' }
    tx.set(rate,{times:[...recent,ms]})
    tx.create(db.collection('paymentOrders').doc(code),order)
    return view(order)
  })
}
export async function orderStatus(db:Firestore, uid:string, code:string) {
  if (!codePattern.test(code)) throw new HttpError(400)
  const order = (await db.collection('paymentOrders').doc(code).get()).data()
  if (!order || order.uid !== uid) throw new HttpError(404)
  return view(order)
}

// The user document serializes concurrent renewals, including manual adjustments.
function extend(tx:Transaction, user:DocumentReference, profile:DocumentData, plan:typeof plans[number], now:Timestamp, paymentId:string|null, grant:DocumentReference) {
  const prior = entitlement(profile,now.toMillis())
  const startedAt = Timestamp.fromMillis(prior || now.toMillis())
  const expiresAt = Timestamp.fromMillis(startedAt.toMillis()+plan.days*86400000)
  tx.create(grant,{uid:user.id, planId:plan.id, startedAt, expiresAt, paymentId, status:'active', createdAt:now, updatedAt:now, source:paymentId?'sepay':'admin'})
  tx.update(user,{plan:plan.id,premiumStatus:'active',premiumExpireAt:expiresAt,
    premiumStartedAt:prior ? profile.premiumStartedAt ?? null : now})
  return {startedAt,premiumUntil:expiresAt}
}
export async function receive(db:Firestore, body:DocumentData) {
  const bank = bankConfig()
  const {id,transferAmount:amount,transferType,accountNumber,gateway,content,transactionDate,code} = body
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(amount) || amount <= 0 ||
    !['in','out'].includes(transferType) || ![accountNumber,gateway,content,transactionDate].every(v=>typeof v === 'string' && v.trim()) ||
    !(code === null || typeof code === 'string')) throw new HttpError(400)
  const date = new Date(transactionDate.replace(' ','T')+'+07:00')
  if (!Number.isFinite(+date) || new Date(+date+25200000).toISOString().slice(0,19).replace('T',' ') !== transactionDate) throw new HttpError(400)
  const matches = content.toUpperCase().match(/\bQNG[A-F0-9]{16}\b/g)
  const validCode = code && codePattern.test(code) && matches?.length === 1 && matches[0] === code && content.toUpperCase().split('QNG').length === 2
  const payment = db.collection('paymentTransactions').doc(`sepay_${id}`)
  const ref = validCode ? db.collection('paymentOrders').doc(code) : null
  await db.runTransaction(async tx => {
    if ((await tx.get(payment)).exists) return
    const order = ref && (await tx.get(ref)).data()
    const user = order && db.collection('users').doc(order.uid)
    const profile = user && (await tx.get(user)).data()
    const now = Timestamp.now()
    const plan = plans.find(p=>p.id === order?.planId)
    let reason = ''
    if (transferType !== 'in') reason = 'direction'
    else if (!order || !ref) reason = 'unknown_code'
    else if (bank.account !== accountNumber || bank.bank !== gateway || order.account !== accountNumber || order.bank !== gateway || order.mode !== bank.mode || body.subAccount) reason = 'recipient'
    else if (order.status !== 'PENDING') reason = 'closed'
    else if (now.toMillis() >= order.expiresAt.toMillis() || +date >= order.expiresAt.toMillis()) reason = 'expired'
    else if (+date < Math.floor(order.createdAt.toMillis()/1000)*1000 || +date > now.toMillis()+30000) reason = 'time'
    else if (!plan || order.amount !== amount || amount !== plan.amount || plan.days !== order.days) reason = 'amount'
    else if (!user || !profile || profile.locked !== false) reason = 'account'
    else {
      const period = extend(tx,user,profile,plan,now,payment.id,db.collection('userPremium').doc(order.code))
      tx.update(ref,{...period,status:'PAID',paidAt:now,updatedAt:now,paymentId:payment.id})
    }
    tx.create(payment,{provider:'sepay',providerTransactionId:id,orderId:order?.code ?? null,uid:order?.uid ?? null,
      planId:order?.planId ?? null,amount,content,status:reason?'REVIEW':'APPLIED',reason,rawPayload:body,createdAt:now})
  })
}

export async function adjust(db:Firestore, actor:string, data:DocumentData) {
  const {target,action,note,requestId} = data
  if (typeof target !== 'string' || !/^[^/\s]{1,128}$/.test(target) || typeof note !== 'string' || note.trim().length < 5 || note.length > 500 ||
    typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(requestId)) throw new HttpError(400)
  const audit = db.collection('auditLogs').doc(requestId)
  await db.runTransaction(async tx => {
    const admin = (await tx.get(db.collection('users').doc(actor))).data()
    if (admin?.role !== 'admin' || admin.locked !== false) throw new HttpError(403)
    if ((await tx.get(audit)).exists) throw new HttpError(409)
    const review = action === 'resolve'
    const ref = db.collection(review?'paymentTransactions':'users').doc(target)
    const row = (await tx.get(ref)).data()
    if (!row) throw new HttpError(404)
    const now = Timestamp.now()
    if (review) {
      if (row.status !== 'REVIEW') throw new HttpError(409)
      tx.update(ref,{status:'RESOLVED',note,resolvedBy:actor,resolvedAt:now})
    } else if (action === 'revoke') {
      if (!['premium_week','premium_month','premium_trip','premium_year'].includes(row.plan) || !row.premiumExpireAt) throw new HttpError(400)
      tx.update(ref,{plan:'free',premiumStatus:'expired'})
    } else {
      const plan = plans.find(p=>p.id === action)
      if (!plan || row.locked !== false) throw new HttpError(400)
      extend(tx,ref,row,plan,now,null,db.collection('userPremium').doc(requestId))
    }
    tx.create(audit,{actor,target,action,note,createdAt:now,previousExpiry:row.premiumExpireAt ?? null})
  })
}