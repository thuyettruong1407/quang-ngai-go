import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { Timestamp } from 'firebase-admin/firestore'
import { database } from '../server/membership.ts'
import { view } from '../server/payments.ts'
import payments from '../server/payment-api.ts'
import planner from '../server/planner-api.ts'

assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080')
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099')
Object.assign(process.env,{FIREBASE_PROJECT_ID:'demo-quangngai',PAYMENT_MODE:'test',PAYMENT_LIVE_PROJECT:'not-demo',
  PAYMENT_BANK:'TestBank',PAYMENT_ACCOUNT:'000000',PAYMENT_HOLDER:'Test',SEPAY_WEBHOOK_KEY:randomUUID()})
const db = database(), day = 86400000
const server = createServer((req,res)=>req.url.startsWith('/planner')?planner(req,res):payments(req,res))
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
async function account() {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:randomUUID()+'@example.test',password:randomUUID(),returnSecureToken:true})})
  const {localId,idToken} = await r.json()
  assert.ok(localId && idToken)
  const ref = db.collection('users').doc(localId)
  await ref.create({uid:localId,locked:false,plan:'free',role:'user'})
  return {ref,token:'Bearer '+idToken}
}
try {
  const {ref,token} = await account(), other = await account()
  const call = async (action,body,expected=200,authorization=token)=>{
    const response = await fetch(`http://127.0.0.1:${server.address().port}/${action==='planner'?'planner':''}?action=${action}`,{
      headers:{authorization,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)})
    assert.equal(response.status,expected,action+' '+response.status)
    return response.json()
  }
  const order = (planId='premium_week')=>call('create',{planId})
  const status = o=>call('status&code='+o.code)
  const key = 'Apikey '+process.env.SEPAY_WEBHOOK_KEY
  let id = Date.now()
  const payload = o=>({id:++id,gateway:'TestBank',accountNumber:'000000',code:o.code,content:o.code,transferAmount:o.amount,transferType:'in',transactionDate:new Date(Date.now()+7*3600000).toISOString().slice(0,19).replace('T',' ')})
  const hook = async b=>assert.deepEqual(await call('webhook',b,200,key),{success:true})
  const expiry = async ()=>(await ref.get()).get('premiumExpireAt').toMillis()
  await call('create',{planId:'premium_week',amount:1,status:'PAID'},400)
  await call('create',{planId:'premium_year'},400)
  const week = await order()
  assert.equal(week.amount,39000)
  assert.equal(week.qr,null)
  const qr = new URL(view({...week,mode:'live',expiresAt:Timestamp.fromMillis(week.expiresAt)}).qr)
  assert.equal(qr.origin,'https://vietqr.app')
  assert.equal(qr.searchParams.get('amount'),'39000')
  assert.equal(qr.searchParams.get('des'),week.code)
  assert.equal(qr.searchParams.get('acc'),'000000')
  await call('status&code='+week.code,undefined,404,other.token)
  const event = payload(week)
  await call('webhook',event,401)
  await call('webhook',{...event,id:null},400,key)
  await call('report&from=0&to='+Date.now(),undefined,403)
  await call('adjust',{target:ref.id},403)
  for (const fields of [{transferAmount:1},{transferAmount:40000},{accountNumber:'000001'},{transferType:'out'},{content:week.code+' '+week.code},{code:'QNG0000000000000000',content:'QNG0000000000000000'}]) {
    const b = {...payload(week),...fields}
    await hook(b)
    assert.equal((await db.doc('paymentTransactions/sepay_'+b.id).get()).get('status'),'REVIEW')
    assert.equal((await ref.get()).get('plan'),'free')
  }
  await Promise.all([hook(event),hook(event)])
  await hook(event)
  await hook(payload(week))
  const first = await status(week)
  assert.equal(first.status,'PAID')
  assert.equal(await expiry(),first.startedAt+7*day)
  const month = await order('premium_month')
  assert.equal(month.amount,119000)
  await hook({...payload(month),id:event.id})
  assert.equal((await status(month)).status,'PENDING')
  const second = await order()
  await Promise.all([hook(payload(month)),hook(payload(second))])
  assert.equal(await expiry(),first.premiumUntil+37*day)
  assert.equal((await status(month)).premiumUntil-(await status(month)).startedAt,30*day)
  for (const change of [{expiresAt:Timestamp.fromMillis(0)},{status:'CANCELLED'}]) {
    const o = await order()
    await db.doc('paymentOrders/'+o.code).update(change)
    await hook(payload(o))
    assert.equal((await status(o)).status,change.status || 'EXPIRED')
    assert.equal(await expiry(),first.premiumUntil+37*day)
  }
  await call('create',{planId:'premium_week'},429)
  await db.doc('paymentLimits/'+ref.id).delete()
  await ref.update({premiumExpireAt:Timestamp.now()})
  await call('planner',{},403)
  const again = await order(), before = Date.now()
  await hook(payload(again))
  assert.ok((await status(again)).startedAt>=before)
  assert.equal(await expiry(),(await status(again)).startedAt+7*day)
  const legacy = Timestamp.fromMillis(Date.now()+100*day)
  await other.ref.update({role:'admin',plan:'premium_year',premiumExpireAt:legacy})
  const migrate = (...args)=>execFileSync(process.execPath,['tools/migrate-premium.mjs',...args],{timeout:30000})
  migrate()
  assert.equal((await other.ref.get()).get('premiumStatus'),undefined)
  for (let i=0;i<2;i++) migrate('--apply','demo-quangngai')
  assert.equal((await other.ref.get()).get('premiumStatus'),'active')
  const adjustment = {target:other.ref.id,action:'premium_week',requestId:randomUUID(),note:'test adjustment'}
  await call('adjust',adjustment,200,other.token)
  await call('adjust',adjustment,409,other.token)
  assert.equal((await other.ref.get()).get('premiumExpireAt').toMillis(),legacy.toMillis()+7*day)
  assert.ok((await db.doc('auditLogs/'+adjustment.requestId).get()).exists)
  const review = (await db.collection('paymentTransactions').where('status','==','REVIEW').limit(1).get()).docs[0]
  const resolve = {...adjustment,requestId:randomUUID(),action:'resolve',target:review.id}
  await call('adjust',resolve,200,other.token)
  assert.equal((await review.ref.get()).get('status'),'RESOLVED')
  assert.equal((await call('detail&id='+review.id,undefined,200,other.token)).id,review.get('providerTransactionId'))
  assert.ok((await call('report&from=0&to='+Date.now(),undefined,200,other.token)).length>=6)
  console.log('PASS payment API: prices, renewals, mismatches, auth, owner, duplicates, concurrency, expiry, rate, migration, audit')
} finally {server.close();await db.terminate()}