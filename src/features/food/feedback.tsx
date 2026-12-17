import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { Account } from '../auth/account'
import { db } from '../../lib/firebase'
import { useRows, upload } from '../../lib/cloud'
import { useSession } from '../../lib/session'

async function refreshWebRating(point: string) {
  if (!db) return
  const snap = await getDocs(query(collection(db, 'reviews'), where('point', '==', point)))
  const stars = snap.docs.map((d) => Number(d.data().stars)).filter((n) => n >= 1 && n <= 5)
  const webReviewCount = stars.length
  const webRatingAvg = webReviewCount
    ? Math.round((stars.reduce((a, b) => a + b, 0) / webReviewCount) * 10) / 10
    : 0
  await runTransaction(db, async (tx) => {
    const place = doc(db!, 'places', point)
    const eatery = doc(db!, 'eateries', point)
    const [p, e] = await Promise.all([tx.get(place), tx.get(eatery)])
    if (p.exists()) tx.update(place, { webRatingAvg, webReviewCount })
    else if (e.exists()) tx.update(eatery, { webRatingAvg, webReviewCount })
  })
}

export function ReviewBlock({ id }: { id: string }) {
  const { t } = useLocale()

  const { profile } = useSession(),
    { rows, loading, error } = useRows<
      import('firebase/firestore').DocumentData & { id: string }
    >('reviews', [], 'point', id)
  const mine = rows.find((r) => r.uid === profile?.uid),
    [edit, setEdit] = useState(false),
    [msg, status] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <section className="food-panel cloud-form">
      <h3>{t("Đánh giá Quảng Ngãi GO")}</h3>
      <p>
        {error
          ? t("Không tải được đánh giá.")
          : loading
            ? t("Đang tải…")
            : rows.length
              ? t("{} ★ · {} đánh giá", (rows.reduce((n, r) => n + r.stars, 0) / rows.length).toFixed(1), rows.length)
              : t("Chưa có đánh giá cộng đồng.")}
      </p>
      {rows.map((r) => (
        <article key={r.id}>
          <b>
            {r.author} · {r.stars} ★
          </b>{' '}
          {r.checkedIn && t("✓ Đã check-in")}
          <p>{r.comment}</p>
          {profile && !profile.locked && profile.uid !== r.uid && <ReportReview point={id} reviewId={r.id} uid={profile.uid} />}
          {r.photo && (
            <img
              width="120"
              loading="lazy"
              src={r.photo}
              alt={t("Ảnh trải nghiệm")}
            />
          )}
        </article>
      ))}
      {!profile ? (
        <>
          <p>{t("Đăng nhập để viết đánh giá và chia sẻ ảnh trải nghiệm thực tế")}</p>
          <Account label={t("Đăng nhập ngay")} />
        </>
      ) : profile.locked ? (
        <p>{t("Tài khoản đã khóa.")}</p>
      ) : mine && !edit ? (
        <>
          <button disabled={busy} onClick={() => setEdit(true)}>{t("Sửa đánh giá")}</button>
          <button
            disabled={busy}
            onClick={async () => {
              if (!confirm(t("Xóa đánh giá của bạn?"))) return
              try {
                await deleteDoc(doc(db!, 'reviews', mine.id))
                await refreshWebRating(id)
              } catch {
                status('Không xóa được đánh giá.')
              }
            }}
          >{t("Xóa đánh giá")}</button>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            setBusy(true)
            try {
              const file = f.get('photo') as File
              const photo = file?.size
                ? await upload(file, `reviews/${profile.uid}`)
                : (mine?.photo ?? '')
              await setDoc(doc(db!, 'reviews', `${id}_${profile.uid}`), {
                uid: profile.uid,
                point: id,
                author: profile.displayName || 'Du khách',
                stars: Number(f.get('stars')),
                comment: String(f.get('comment')).trim(),
                photo,
                checkedIn: profile.visitedPlaces.includes(id),
                updatedAt: serverTimestamp(),
              })
              await refreshWebRating(id)
              setEdit(false)
              status('Đã lưu đánh giá.')
            } catch (e) {
              status((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          <label>{t("Điểm sao")}<select name="stars" defaultValue={mine?.stars ?? 5}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>{t("Nhận xét")}<textarea
              name="comment"
              maxLength={1000}
              defaultValue={mine?.comment}
            />
          </label>
          <label>{t("Ảnh trải nghiệm")}<input
              type="file"
              name="photo"
              accept="image/png,image/webp,image/jpeg"
            />
          </label>
          <button disabled={busy}>{busy ? t("Đang lưu…") : t("Lưu đánh giá")}</button>
        </form>
      )}
      <p role="status">{t(msg)}</p>
    </section>
  )
}
function ReportReview({ point, reviewId, uid }: { point: string; reviewId: string; uid: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  return <details><summary>Báo cáo đánh giá</summary><form onSubmit={async event => {
    event.preventDefault()
    const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
    if (!note || busy) return
    setBusy(true)
    try {
      await setDoc(doc(db!, 'reviewReports', `${reviewId}_${uid}`), { uid, reviewId, point, note, createdAt: serverTimestamp() })
      setMessage('Đã gửi báo cáo để quản trị viên xem xét.')
    } catch { setMessage('Không gửi được hoặc đánh giá này đã được bạn báo cáo.') }
    finally { setBusy(false) }
  }}><label>Lý do báo cáo<textarea name="note" required maxLength={500} /></label><button disabled={busy}>Gửi báo cáo</button></form><p role="status">{message}</p></details>
}
export function ReportWrongInfo({ id }: { id: string }) {
  const { t } = useLocale()

  const { profile } = useSession(),
    [msg, status] = useState('')
  return (
    <details className="cloud-form">
      <summary>{t("Báo thông tin sai")}</summary>
      {profile && !profile.locked ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const note = String(
              new FormData(e.currentTarget).get('note'),
            ).trim()
            if (!note) return
            try {
              await addDoc(collection(db!, 'reports'), {
                uid: profile.uid,
                point: id,
                note,
                status: 'pending',
                createdAt: serverTimestamp(),
              })
              status('Đã gửi quản trị viên.')
            } catch {
              status('Không gửi được báo cáo.')
            }
          }}
        >
          <textarea
            aria-label={t("Thông tin cần sửa")}
            required
            maxLength={500}
            name="note"
          />
          <button>{t("Gửi báo cáo")}</button>
        </form>
      ) : (
        <Account label={t("Đăng nhập để báo sai")} />
      )}
      <p role="status">{t(msg)}</p>
    </details>
  )
}
