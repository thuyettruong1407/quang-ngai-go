// Disposable emulator data only. Never run against production.
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, createUserWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDocFromServer, getDocsFromServer, collection, query, where, updateDoc, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore'

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')
const apps = []
const denied = action => assert.rejects(action, { code: 'permission-denied' })
async function seed(path, fields) {
  const response = await fetch(`http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents/${path}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }),
  })
  assert.ok(response.ok, await response.text())
}
async function client(name, plan = 'free', role = 'user') {
  const app = initializeApp({ projectId: 'demo-quangngai', apiKey: 'demo-only' }, name)
  apps.push(app)
  const auth = getAuth(app), db = getFirestore(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  if (name === 'voucher-guest') return { db }
  const email = `${name}-${Date.now()}@example.test`
  const { user } = await createUserWithEmailAndPassword(auth, email, 'emulator-only-123')
  const uid = user.uid
  await setDoc(doc(db, 'users', uid), { uid, email, displayName: name, avatar: '', role: 'user', plan: 'free', locked: false, premiumExpireAt: null, visitedPlaces: [], badges: [], savedItineraries: [] })
  return { db, uid, plan, role }
}
async function redeem(admin, customer, id) {
  return runTransaction(admin.db, async tx => {
    const ref = doc(admin.db, 'vouchers', id)
    const v = await tx.get(ref)
    tx.update(ref, { quantity: v.data().quantity - 1 })
    tx.set(doc(admin.db, 'users', customer.uid, 'voucherUses', id), { voucher: id, uid: customer.uid, createdAt: serverTimestamp() })
  })
}
try {
  const [free, premium, admin, guest] = await Promise.all([client('voucher-free'), client('voucher-premium'), client('voucher-admin'), client('voucher-guest')])
  await updateDoc(doc(free.db, 'users', free.uid), { displayName: 'Free' })
  await seed(`users/${admin.uid}`, { uid: { stringValue: admin.uid }, role: { stringValue: 'admin' }, locked: { booleanValue: false } })
  await denied(updateDoc(doc(admin.db, 'users', premium.uid), { plan: 'premium_week', premiumExpireAt: Timestamp.fromMillis(Date.now()+86400000) }))
  const member = (ms,locked=false) => seed(`users/${premium.uid}`, {uid:{stringValue:premium.uid},role:{stringValue:'user'},locked:{booleanValue:locked},plan:{stringValue:'premium_week'},premiumStatus:{stringValue:'active'},premiumExpireAt:{timestampValue:new Date(ms).toISOString()}})
  await member(Date.now()+86400000)
  const prefix = `voucher-check-${Date.now()}`
  for (const [suffix, isPremium, expires, visible, quantity] of [
    ['free', false, '2099-12-31', true, 5], ['premium', true, '2099-12-31', true, 5],
    ['expired', false, '2020-01-01', true, 5], ['hidden', false, '2099-12-31', false, 5],
    ['empty', true, '2099-12-31', true, 0], ['expired-premium', true, '2020-01-01', true, 5],
    ['concurrent', false, '2099-12-31', true, 1],
  ]) {
    const id = `${prefix}-${suffix}`
    await setDoc(doc(admin.db, 'vouchers', id), { title: 'Emulator only', area: '', premium: isPremium, visible, expires, quantity })
    await setDoc(doc(admin.db, 'voucherCodes', id), { code: `emulator-${suffix}` })
  }
  const id = suffix => `${prefix}-${suffix}`
  const listing = (c, constraints) => getDocsFromServer(query(collection(c.db, 'vouchers'), ...constraints))
  const freeQuery = [where('visible', '==', true), where('premium', '==', false)]
  const premiumQuery = [where('visible', '==', true), where('premium', 'in', [false, true])]
  const freeRows = await listing(free, freeQuery)
  assert.ok(freeRows.docs.length > 0 && freeRows.docs.every(d => d.data().premium === false))
  const premiumRows = await listing(premium, premiumQuery)
  assert.ok(premiumRows.docs.some(d => d.id === id('free')) && premiumRows.docs.some(d => d.id === id('premium')))
  console.log('PASS Free list only Free; Premium list Free + Premium')
  await denied(listing(free, premiumQuery))
  await denied(listing(free, []))
  for (const c of [free, guest]) {
    await denied(getDocFromServer(doc(c.db, 'vouchers', id('premium'))))
    await denied(getDocFromServer(doc(c.db, 'voucherCodes', id('premium'))))
  }
  await denied(getDocFromServer(doc(free.db, 'vouchers', id('hidden'))))
  await denied(updateDoc(doc(free.db, 'users', free.uid), { plan: 'premium_year' }))
  console.log('PASS direct detail/code reads, tampered query, hidden voucher, self-upgrade denied')
  for (const suffix of ['free', 'premium']) assert.ok((await getDocFromServer(doc(premium.db, 'voucherCodes', id(suffix)))).exists())
  await denied(getDocFromServer(doc(premium.db, 'voucherCodes', id('empty'))))
  await denied(getDocFromServer(doc(premium.db, 'voucherCodes', id('expired'))))
  await denied(getDocFromServer(doc(premium.db, 'voucherCodes', id('expired-premium'))))
  await denied(redeem(admin, free, id('premium')))
  await denied(redeem(free, free, id('free')))
  await redeem(admin, premium, id('free'))
  await redeem(admin, premium, id('premium'))
  await redeem(admin, free, id('free'))
  assert.ok((await getDocFromServer(doc(premium.db, 'users', premium.uid, 'voucherUses', id('premium')))).exists())
  await denied(redeem(admin, premium, id('premium')))
  await denied(getDocFromServer(doc(premium.db, 'voucherCodes', id('premium'))))
  for (const suffix of ['expired', 'expired-premium', 'empty']) await denied(redeem(admin, premium, id(suffix)))
  console.log('PASS Premium uses both types; Free uses Free; expired, empty, duplicate, unauthorized redemption denied')
  const concurrent = await Promise.allSettled([redeem(admin, free, id('concurrent')), redeem(admin, premium, id('concurrent'))])
  assert.equal(concurrent.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal((await getDocFromServer(doc(admin.db, 'vouchers', id('concurrent')))).data().quantity, 0)
  console.log('PASS concurrent redemption cannot exceed remaining quantity')
  await member(0)
  await denied(listing(premium, premiumQuery))
  await denied(getDocFromServer(doc(premium.db, 'vouchers', id('premium'))))
  await denied(redeem(admin, premium, id('premium')))
  await member(Date.now()+86400000,true)
  await denied(listing(premium, premiumQuery))
  await denied(getDocFromServer(doc(premium.db, 'voucherCodes', id('free'))))
  console.log('PASS expired Premium and locked accounts cannot obtain Premium data/codes')
} finally { await Promise.all(apps.map(app => deleteApp(app))) }