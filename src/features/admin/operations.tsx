import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import {
  arrayUnion,
  collection,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore'
import { useRows } from '../../lib/cloud'
import { db } from '../../lib/firebase'

export function CheckInQueue() {
  const { t } = useLocale()

  const { rows } = useRows('checkins'),
    [msg, status] = useState('')
  return (
    <section>
      <h3>{t("Xác nhận check-in")}</h3>
      {rows
        .filter((r) => r.status === 'pending')
        .map((r) => (
          <p key={r.id}>
            {r.uid} · {r.point} · {r.distance} m{' '}
            <button
              onClick={async () => {
                try {
                  await runTransaction(db!, async (t) => {
                    const c = doc(db!, 'checkins', r.id)
                    if ((await t.get(c)).data()?.status !== 'pending')
                      throw Error('Đã xử lý.')
                    t.update(doc(db!, 'users', r.uid), {
                      visitedPlaces: arrayUnion(r.point),
                      badges: arrayUnion('Dấu chân đầu tiên'),
                    })
                    t.update(c, { status: 'approved' })
                  })
                  status('Đã xác nhận.')
                } catch (e) {
                  status((e as Error).message)
                }
              }}
            >{t("Xác nhận")}</button>
          </p>
        ))}
      <p>{t(msg)}</p>
    </section>
  )
}
export function Redeem() {
  const { t } = useLocale()

  const { rows } = useRows('vouchers'),
    [msg, status] = useState('')
  return (
    <form
      className="cloud-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget),
          id = String(data.get('voucher'))
        try {
          await runTransaction(db!, async (t) => {
            const v = doc(db!, 'vouchers', id),
              c = doc(db!, 'voucherCodes', id),
              detail = (await t.get(v)).data(),
              code = (await t.get(c)).data()?.code,
              uid = String(data.get('uid')).trim(),
              customer = (await t.get(doc(db!, 'users', uid))).data(),
              use = doc(db!, 'users', uid, 'voucherUses', id),
              previous = await t.get(use),
              expires = Date.parse(detail?.expires + 'T23:59:59.999+07:00')
            if (
              !detail ||
              !code ||
              code !== String(data.get('code')).trim() ||
              !detail.visible ||
              !(detail.quantity > 0) ||
              !Number.isFinite(expires) || Date.now() > expires ||
              !customer || customer.locked || previous.exists() ||
              (detail.premium !== false && !(detail.premium === true && ['premium_trip', 'premium_year'].includes(customer.plan) && customer.premiumExpireAt?.toMillis() > Date.now()))
            )
              throw Error('Mã không hợp lệ, hết hạn hoặc đã hết lượt.')
            t.update(v, { quantity: increment(-1) })
            t.set(use, { voucher: id, uid, createdAt: serverTimestamp() })
            t.set(doc(collection(db!, 'redemptions')), {
              voucher: id,
              uid,
              createdAt: serverTimestamp(),
            })
            t.set(doc(collection(db!, 'voucherRedemptions')), {
              voucher: id,
              uid,
              createdAt: serverTimestamp(),
            })
          })
          status('Đã ghi nhận một lượt đổi.')
        } catch (e) {
          status((e as Error).message)
        }
      }}
    >
      <h3>{t("Đối chiếu tại quầy")}</h3>
      <select aria-label="Voucher" name="voucher">
        {rows.map((r) => (
          <option key={r.id} value={r.id}>
            {r.title}
          </option>
        ))}
      </select>
      <input required placeholder={t("Mã trên phiếu QR")} name="code" />
      <label>{t('UID tài khoản khách hàng')}<input required name="uid" pattern="[^/\s]+" maxLength={128} placeholder={t('UID khách xuất trình trong kho voucher')} /></label>
      <button>{t("Ghi nhận đổi phiếu")}</button>
      <p role="status">{t(msg)}</p>
    </form>
  )
}
