import { PaymentsAdmin } from './payments'
import { activePlan } from '../../lib/plan'
import { useLocale } from '../../lib/locale'
import { CheckInQueue, Redeem } from './operations'
import { useEffect, useState } from 'react'
import {
  doc,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { useRows } from '../../lib/cloud'
import { seedInitialDataToFirestore } from '../../lib/seed-firestore'
import { Editor } from './editor'
import { FerryAdmin } from '../ferry/ferry-admin'
import { AdsAdmin } from '../ads/AdsAdmin'
import { BlogAdmin } from '../blog/BlogAdmin'
import { Account } from '../auth/account'
import { payment, vietnam } from '../../lib/payments'

const tabs = [
  'Tổng quan',
  'Địa điểm & thuyết minh',
  'Quán & đối tác',
  'Lịch trình & cảnh báo',
  'Voucher',
  'Người dùng & kiểm duyệt',
  'Quản lý Lịch tàu',
  'Quản lý Quảng cáo',
  'Duyệt Blog Du lịch',
  'Quản lý Lễ hội',
  'Thanh toán & Premium',
]
function Overview() {
  const { t } = useLocale()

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
              (u) => activePlan(u,now),
            ).length,
          ],
            ['Điểm có audio', places.rows.filter((p) => p.audioUrl || p.audioUrlEn).length],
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
            <span>{t(String(label))}</span>
          </article>
        ))}
      </div>
      <h3>{t("Phân bổ điểm theo vùng")}</h3>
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
  const { t } = useLocale()

  const places=useRows('places'),eateries=useRows('eateries'),[point,setPoint]=useState('')
  const partner=eateries.rows.find(r=>r.id===point), selected=partner??places.rows.find(r=>r.id===point)
  const users = useRows('users'),
    reviews = useRows('reviews'),
    reports = useRows('reports'),
    [msg, status] = useState('')
  const [now, clock] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => clock(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const { profile } = useSession()
  async function act(fn: () => Promise<unknown>) {
    try {
      await fn()
      status('Đã cập nhật.')
    } catch (e) {
      status((e as Error).message)
    }
  }
  async function grantPremium(uid: string, email: string, planId: 'premium_week' | 'premium_month') {
    const days = planId === 'premium_week' ? 7 : 30
    const reason = prompt(`Cấp Premium ${days} ngày cho ${email}. Nhập lý do (ít nhất 5 ký tự):`)
    if (!reason?.trim() || reason.trim().length < 5) {
      status('Cần nhập lý do dài ít nhất 5 ký tự.')
      return
    }
    try {
      await payment('adjust', {
        target: uid,
        action: planId,
        note: reason.trim(),
        requestId: crypto.randomUUID(),
      })
      status(`Đã cấp thêm ${days} ngày cho ${email}.`)
    } catch {
      status('Không cấp được Premium. Hãy kiểm tra cấu hình backend và thử lại.')
    }
  }
  return (
    <div className="cloud-form">
      <p role="status">{t(msg)}</p>
      <h3>{t("Tài khoản")}</h3>
      {users.rows.map((u) => (
        <div className="admin-row" key={u.id}>
          <span>
            {u.email} · {u.plan}
            {u.premiumExpireAt && ` · Hết hạn ${vietnam(u.premiumExpireAt.toMillis())}`}
          </span>{' '}
          {u.id !== profile?.uid && (
            <>
              <button
                onClick={() => void grantPremium(u.id, u.email, 'premium_week')}
                disabled={u.locked}
              >
                Cấp Premium 7 ngày
              </button>
              <button
                onClick={() => void grantPremium(u.id, u.email, 'premium_month')}
                disabled={u.locked}
              >
                Cấp Premium 30 ngày
              </button>
              <button
                onClick={() => {
                  const reason = prompt(`Xóa Premium của ${u.email}. Nhập lý do (ít nhất 5 ký tự):`)
                  if (!reason?.trim() || reason.trim().length < 5) {
                    status('Cần nhập lý do dài ít nhất 5 ký tự.')
                    return
                  }
                  void payment('adjust', {
                    target: u.id,
                    action: 'revoke',
                    note: reason.trim(),
                    requestId: crypto.randomUUID(),
                  }).then(
                    () => status(`Đã xóa Premium của ${u.email}. Lịch sử thanh toán vẫn được giữ.`),
                    () => status('Không xóa được Premium. Hãy kiểm tra cấu hình backend và thử lại.'),
                  )
                }}
                disabled={u.locked || !activePlan(u, now)}
              >
                Xóa Premium
              </button>
              <button
                onClick={() =>
                  act(() =>
                    updateDoc(doc(db!, 'users', u.id), { locked: !u.locked }),
                  )
                }
              >
                {u.locked ? t("Mở khóa") : t("Khóa")}
              </button>
              <button
                onClick={() => {
                  if (confirm(t("Đổi vai trò {}?", u.email)))
                    void act(() =>
                      updateDoc(doc(db!, 'users', u.id), {
                        role: u.role === 'admin' ? 'user' : 'admin',
                      }),
                    )
                }}
              >
                {u.role === 'admin' ? t("Hạ quyền") : t("Cấp admin")}
              </button>
            </>
          )}
        </div>
      ))}
      <h3>{t("Đánh giá")}</h3>
      {reviews.rows.map((r) => (
        <p key={r.id}>
          {r.author}: {r.comment}{' '}
          <button
            onClick={() => {
              if (confirm(t("Xóa đánh giá?")))
                void act(() => deleteDoc(doc(db!, 'reviews', r.id)))
            }}
          >{t("Xóa")}</button>
        </p>
      ))}
      <h3>{t("Báo thông tin sai")}</h3>
      {reports.rows.map((r) => (
        <p key={r.id}>
          {r.point}: {r.note} · {r.status}{' '}
          <button onClick={()=>setPoint(r.point)}>{t("Sửa điểm này")}</button>
          <button
            disabled={r.status === 'resolved'}
            onClick={() =>
              act(() =>
                updateDoc(doc(db!, 'reports', r.id), { status: 'resolved' }),
              )
            }
          >{t("Đã xử lý")}</button>
        </p>
      ))}
      <CheckInQueue />
      {selected&&<Editor key={selected.id} table={partner?'eateries':'places'} initial={selected}/>}
      <h3>{t("Banner trang chủ")}</h3>
      <Editor table="siteConfig" />
    </div>
  )
}
export default function Dashboard() {
  const { t } = useLocale()

  const { profile, loading } = useSession(),
    [tab, set] = useState(0),
    [msg, status] = useState('')
  if (loading) return <p>{t("Đang kiểm tra quyền…")}</p>
  if (!profile || profile.role !== 'admin' || profile.locked)
    return (
      <section className="container food-panel">
        <h1>{t("Không có quyền quản trị")}</h1>
        <Account />
      </section>
    )
  return (
    <section className="container admin-layout">
      <nav aria-label={t("Quản trị")}>
        <small>QUẢNG NGÃI GO</small>
        <h1>{t("Sổ điều hành")}</h1>
        <select aria-label={t("Quản trị")} value={tab} onChange={event => set(Number(event.target.value))}>
          {tabs.map((name, i) => <option key={name} value={i}>{t(name)}</option>)}
        </select>
        {tabs.map((tabName, i) => (
          <button key={tabName} aria-pressed={tab === i} onClick={() => set(i)}>
            {i + 1}. {t(tabName)}
          </button>
        ))}
      </nav>
      <section className="admin-content" aria-labelledby="admin-tab-title">
        <h2 id="admin-tab-title">{t(tabs[tab])}</h2>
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
            >{t("Đẩy dữ liệu mẫu lên Firebase")}</button>
            <p>{t(msg)}</p>
          </>
        ) : tab === 10 ? <PaymentsAdmin/> : tab === 9 ? <Editor table="festivals" /> : tab === 8 ? <BlogAdmin/> : tab === 7 ? <AdsAdmin/> : tab === 6 ? <FerryAdmin/> : tab === 5 ? (
          <Moderation />
        ) : tab === 3 ? (
          <>
            <Editor table="itineraries" />
            <h2>{t("Cảnh báo vùng")}</h2>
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
      </section>
    </section>
  )
}
