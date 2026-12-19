import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import type { IncomingMessage } from 'node:http'

export const plans = [
  { id: 'premium_week', name: 'Premium 7 ngày', amount: 39000, days: 7 },
  { id: 'premium_month', name: 'Premium 1 tháng', amount: 119000, days: 30 },
]
export class HttpError extends Error {
  status: number
  constructor(status: number) { super(String(status)); this.status = status }
}
export function database() {
  const { FIREBASE_PROJECT_ID: projectId, PAYMENT_LIVE_PROJECT: live, PAYMENT_MODE: mode,
    FIREBASE_SERVICE_ACCOUNT_JSON: json, FIRESTORE_EMULATOR_HOST: store, FIREBASE_AUTH_EMULATOR_HOST: auth, VERCEL_ENV } = process.env
  const local = store === '127.0.0.1:8080' && auth === '127.0.0.1:9099' && projectId === 'demo-quangngai' && !VERCEL_ENV
  if (!projectId || !live || (mode !== 'live' && mode !== 'test') || (mode === 'live') !== (projectId === live)
    || (VERCEL_ENV && (VERCEL_ENV === 'production') !== (mode === 'live'))
    || ((store || auth) && (!local || mode !== 'test'))) throw new HttpError(503)
  let app = getApps().find(a => a.name === 'payments')
  if (!app) {
    const service = !local && json ? JSON.parse(json) : null
    if (!local && service?.project_id !== projectId) throw new HttpError(503)
    app = initializeApp({ projectId, ...(service && {credential: cert(service)}) }, 'payments')
  }
  if (app.options.projectId !== projectId) throw new HttpError(503)
  return getFirestore(app)
}
export async function identity(req: IncomingMessage) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
  if (!token) throw new HttpError(401)
  const db = database()
  const { uid } = await getAuth(getApp('payments')).verifyIdToken(token, true).catch(() => { throw new HttpError(401) })
  const ref = db.collection('users').doc(uid)
  const user = (await ref.get()).data()
  if (!user || user.locked !== false) throw new HttpError(403)
  return { uid, ref, user, db }
}
export function entitlement(u: FirebaseFirestore.DocumentData, now: number) {
  const legacy = ['premium_trip','premium_year'].includes(u.plan)
  const allowed = legacy || plans.some(p => p.id === u.plan)
  const end = u.premiumExpireAt?.toMillis?.() ?? 0
  return allowed && (u.premiumStatus === 'active' || (legacy && u.premiumStatus === undefined)) && end > now ? end : 0
}
export async function premiumAccess(req: IncomingMessage) {
  try { return !!entitlement((await identity(req)).user, Date.now()) }
  catch (error) { if (error instanceof HttpError) return false; throw error }
}