import { CheckInQueue, Redeem } from './operations'
import { useEffect, useState } from 'react'
import {
  doc,
  deleteDoc,
  updateDoc,
  runTransaction,
  Timestamp,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { useRows } from '../../lib/cloud'
import { seedInitialDataToFirestore } from '../../lib/seed-firestore'
import { Editor } from './editor'
import { Account } from '../auth/account'

const tabs = [
  'Tổng quan',
  'Địa điểm & thuyết minh',
  'Quán & đối tác',
  'Lịch trình & cảnh báo',
  'Voucher',
  'Người dùng & kiểm duyệt',
]
function Overview() {
  const [now, clock] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => clock(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  const users = useRows('users'),
    places = useRows('places'),
    partners = useRows('eateries'),
    reviews = useRows('reviews'),
    redeemed = useRows('redemptions'),
    voucherUses = useRows('voucherRedemptions')
  return (
    <>
      <div className="kpi-grid">
        {[
          ['Người dùng', users.rows.length],
          [
            'Premium còn hạn',
            users.rows.filter(
              (u) => u.plan !== 'free' && u.premiumExpireAt?.toMillis() > now,
            ).length,
          ],
          ['Điểm có audio', places.rows.filter((p) => p.audioUrl).length],
          ['Đối tác tài trợ', partners.rows.filter((p) => p.sponsored).length],
          [
            'Đánh giá trong 7 ngày',
            reviews.rows.filter(
              (r) => r.updatedAt?.toMillis() > now - 7 * 86400000,
            ).length,
          ],
          ['Lượt đổi voucher', redeemed.rows.length + voucherUses.rows.length],
        ].map(([label, n]) => (
          <article key={label}>
            <strong>{n}</strong>
            <span>{label}</span>
          </article>
        ))}
      </div>
      <h3>Phân bổ điểm theo vùng</h3>
      {['bien-dao', 'dong-bang-do-thi', 'nui-rung'].map((region) => {
        const all = [...places.rows, ...partners.rows],
          n = all.filter((p) => p.region === region).length
        return (
          <p key={region}>
            {region} <meter value={n} max={all.length || 1} /> {n}
          </p>
        )
      })}
    </>
  )
}
function Moderation() {
  const places=useRows('places'),eateries=useRows('eateries'),[point,setPoint]=useState('')
  const partner=eateries.rows.find(r=>r.id===point), selected=partner??places.rows.find(r=>r.id===point)
  const users = useRows('users'),
    reviews = useRows('reviews'),
    reports = useRows('reports'),
    requests = useRows('premiumRequests'),
    [msg, status] = useState('')
  const { profile } = useSession()
  async function act(fn: () => Promise<unknown>) {
    try {
      await fn()
      status('Đã cập nhật.')
    } catch (e) {
      status((e as Error).message)
    }
  }
  return (
    <div className="cloud-form">
      <p role="status">{msg}</p>
      <h3>Yêu cầu kích hoạt</h3>
      {requests.rows
        .filter((r) => r.status === 'pending')
        .map((r) => (
          <p key={r.id}>
            {r.uid} · {r.plan}{' '}
            <button
              onClick={() =>
                act(() =>
                  runTransaction(db!, async (t) => {
                    const ref = doc(db!, 'premiumRequests', r.id),
                      v = (await t.get(ref)).data()
                    if (v?.status !== 'pending') throw Error('Đã xử lý.')
                    t.update(doc(db!, 'users', r.id), {
                      plan: v.plan,
                      premiumExpireAt: Timestamp.fromMillis(
                        Date.now() +
                          (v.plan === 'premium_year' ? 365 : 7) * 86400000,
                      ),
                    })
                    t.update(ref, { status: 'approved' })
                  }),
                )
              }
            >
              Đã đối soát · Duyệt
            </button>
          </p>
        ))}
      <h3>Tài khoản</h3>
      {users.rows.map((u) => (
        <div className="admin-row" key={u.id}>
          {u.email} · {u.plan}{' '}
          <select
            aria-label="Đổi gói"
            value={u.plan}
            onChange={(e) => {
              const plan = e.target.value
              void act(() =>
                updateDoc(doc(db!, 'users', u.id), {
                  plan,
                  premiumExpireAt:
                    plan === 'free'
                      ? null
                      : Timestamp.fromMillis(
                          Date.now() +
                            (plan === 'premium_year' ? 365 : 7) * 86400000,
                        ),
                }),
              )
            }}
          >
            {['free', 'premium_trip', 'premium_year'].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          {u.id !== profile?.uid && (
            <>
              <button
                onClick={() =>
                  act(() =>
                    updateDoc(doc(db!, 'users', u.id), { locked: !u.locked }),
                  )
                }
              >
                {u.locked ? 'Mở khóa' : 'Khóa'}
              </button>
              <button
                onClick={() => {
                  if (confirm(`Đổi vai trò ${u.email}?`))
                    void act(() =>
                      updateDoc(doc(db!, 'users', u.id), {
                        role: u.role === 'admin' ? 'user' : 'admin',
                      }),
                    )
                }}
              >
                {u.role === 'admin' ? 'Hạ quyền' : 'Cấp admin'}
              </button>
            </>
          )}
        </div>
      ))}
      <h3>Đánh giá</h3>
      {reviews.rows.map((r) => (
        <p key={r.id}>
          {r.author}: {r.comment}{' '}
          <button
            onClick={() => {
              if (confirm('Xóa đánh giá?'))
                void act(() => deleteDoc(doc(db!, 'reviews', r.id)))
            }}
          >
            Xóa
          </button>
        </p>
      ))}
      <h3>Báo thông tin sai</h3>
      {reports.rows.map((r) => (
        <p key={r.id}>
          {r.point}: {r.note} · {r.status}{' '}
          <button onClick={()=>setPoint(r.point)}>Sửa điểm này</button>
          <button
            disabled={r.status === 'resolved'}
            onClick={() =>
              act(() =>
                updateDoc(doc(db!, 'reports', r.id), { status: 'resolved' }),
              )
            }
          >
            Đã xử lý
          </button>
        </p>
      ))}
      <CheckInQueue />
      {selected&&<Editor key={selected.id} table={partner?'eateries':'places'} initial={selected}/>}
      <h3>Banner trang chủ</h3>
      <Editor table="siteConfig" />
    </div>
  )
}
export default function Dashboard() {
  const { profile, loading } = useSession(),
    [tab, set] = useState(0),
    [msg, status] = useState('')
  if (loading) return <p>Đang kiểm tra quyền…</p>
  if (!profile || profile.role !== 'admin' || profile.locked)
    return (
      <section className="container food-panel">
        <h1>Không có quyền quản trị</h1>
        <Account />
      </section>
    )
  return (
    <section className="container admin-layout">
      <nav aria-label="Quản trị">
        <small>QUẢNG NGÃI GO</small>
        <h1>Sổ điều hành</h1>
        {tabs.map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => set(i)}>
            {i + 1}. {t}
          </button>
        ))}
      </nav>
      <main>
        <h2>{tabs[tab]}</h2>
        {tab === 0 ? (
          <>
            <Overview />
            <button
              onClick={async () => {
                try {
                  status('Đang đẩy dữ liệu mẫu…')
                  await seedInitialDataToFirestore()
                  status('Đã đẩy dữ liệu mẫu lên Firebase (merge theo ID).')
                } catch (e) {
                  status((e as Error).message)
                }
              }}
            >
              Đẩy dữ liệu mẫu lên Firebase
            </button>
            <p>{msg}</p>
          </>
        ) : tab === 5 ? (
          <Moderation />
        ) : tab === 3 ? (
          <>
            <Editor table="itineraries" />
            <h2>Cảnh báo vùng</h2>
            <Editor table="alerts" />
          </>
        ) : (
          <>
            <Editor
              key={tab}
              table={tab === 1 ? 'places' : tab === 2 ? 'eateries' : 'vouchers'}
            />
            {tab === 4 && <Redeem />}
          </>
        )}
      </main>
    </section>
  )
}
