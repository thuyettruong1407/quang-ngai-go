import { useState } from 'react'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import { useRows } from '../../lib/cloud'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { Account } from '../auth/account'
import { usePlan } from '../../lib/plan'

export function PremiumBanner() {
  const { rows } = useRows<
      import('firebase/firestore').DocumentData & { id: string }
    >('siteConfig'),
    config = rows.find((r) => r.id === 'premiumBanner'),
    tier = usePlan()
  if (tier === 'premium' || config?.enabled === false) return null
  return (
    <aside
      className="container premium-strip"
      style={{ borderColor: config?.color || '#F59E0B' }}
    >
      <div className="premium-copy">
        {config?.imageUrl && <img width="120" src={config.imageUrl} alt="" />}
        <small>QUẢNG NGÃI GO · PREMIUM</small>
        <h2>{config?.title || 'Đi trọn rừng – biển – đảo, không quảng cáo'}</h2>
        <p>
          {config?.body ||
            'Lịch trình không giới hạn và tự chỉnh sửa, quản lý chi phí, cảnh báo thời tiết theo lịch, voucher độc quyền, recap chuyến đi, tải dùng ngoại tuyến. 49.000đ / chuyến 7 ngày hoặc 149.000đ / năm.'}
        </p>
      </div>
      <Link className="cloud-action" to="/uu-dai">
        Nâng cấp Premium →
      </Link>
    </aside>
  )
}
export function Alerts() {
  const { rows } = useRows<
    import('firebase/firestore').DocumentData & { id: string }
  >('alerts', [], 'visible')
  return (
    <>
      {rows.map((r) => (
        <aside className="container wx-alert" key={r.id}>
          <strong>{r.title}</strong>
          <p>{r.body}</p>
        </aside>
      ))}
    </>
  )
}
export function Transfer() {
  const { profile } = useSession(),
    [annual, set] = useState(false),
    [msg, status] = useState('')
  const bin = import.meta.env.VITE_BANK_BIN,
    acct = import.meta.env.VITE_BANK_ACCOUNT,
    amount = annual ? 149000 : 49000
  const memo = `QNGO ${profile?.uid ?? ''} ${annual ? 'Y' : 'T'}`
  return (
    <article className="container food-page cloud-form">
      <h1>Nâng cấp Premium</h1>
      {!profile ? (
        <Account label="Đăng nhập để nâng cấp" />
      ) : (
        <>
          <label>
            Gói
            <select onChange={(e) => set(e.target.value === 'year')}>
              <option value="trip">7 ngày · 49.000đ</option>
              <option value="year">1 năm · 149.000đ</option>
            </select>
          </label>
          {/^\d{6}$/.test(bin) && /^\d{5,24}$/.test(acct) ? (
            <>
              <img
                width="280"
                src={`https://img.vietqr.io/image/${bin}-${acct}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(memo)}`}
                alt="QR chuyển khoản ngân hàng"
              />
              <p>
                STK {acct} · {amount.toLocaleString('vi-VN')} ₫ · Nội dung:{' '}
                {memo}
              </p>
              <button
                disabled={profile.locked}
                onClick={async () => {
                  try {
                    await setDoc(doc(db!, 'premiumRequests', profile.uid), {
                      uid: profile.uid,
                      plan: annual ? 'premium_year' : 'premium_trip',
                      status: 'pending',
                      createdAt: serverTimestamp(),
                    })
                    status(
                      'Đã gửi yêu cầu. Quản trị viên sẽ đối chiếu giao dịch trước khi kích hoạt.',
                    )
                  } catch {
                    status('Không gửi được yêu cầu.')
                  }
                }}
              >
                Đã chuyển khoản · Gửi yêu cầu
              </button>
            </>
          ) : (
            <p>
              Chưa cấu hình tài khoản nhận tiền. Vui lòng không chuyển khoản.
            </p>
          )}
        </>
      )}
      <p role="status">{msg}</p>
    </article>
  )
}
