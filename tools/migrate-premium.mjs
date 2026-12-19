import { database } from '../server/membership.ts'
import { Timestamp } from 'firebase-admin/firestore'

const db = database()
const write = process.argv[2] === '--apply' && process.argv[3] === process.env.FIREBASE_PROJECT_ID
let candidates = 0, skipped = 0
for await (const row of db.collection('users').where('plan','in',['premium_trip','premium_year']).stream()) {
  const result = await db.runTransaction(async tx => {
    const u = (await tx.get(row.ref)).data()
    if (!u || !['premium_trip','premium_year'].includes(u.plan) || u.premiumStatus !== undefined) return 'done'
    if (!(u.premiumExpireAt instanceof Timestamp)) return 'skip'
    if (write) {
      const now = Timestamp.now()
      const status = u.premiumExpireAt.toMillis() > now.toMillis() ? 'active' : 'expired'
      tx.create(db.collection('userPremium').doc('legacy_'+row.id), {uid:row.id, planId:u.plan, paymentId:null,
        startedAt:null, expiresAt:u.premiumExpireAt, status, source:'legacy', createdAt:now, updatedAt:now})
      tx.update(row.ref,{premiumStatus:status})
    }
    return 'candidate'
  })
  if (result === 'candidate') candidates++
  if (result === 'skip') skipped++
}
console.log({project:process.env.FIREBASE_PROJECT_ID, write, candidates, skipped})