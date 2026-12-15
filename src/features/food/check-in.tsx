import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { kmFrom } from '../../lib/journal'

export function CheckIn({
  id,
  coordinates,
}: {
  id: string
  coordinates: [number, number]
}) {
  const { t } = useLocale()

  const { profile } = useSession(),
    [msg, status] = useState('')
  if (!profile || profile.locked) return null
  return (
    <div>
      <button
        className="cloud-action"
        onClick={() => {
          if (!navigator.geolocation) {
            status('GPS không khả dụng.')
            return
          }
          status('Đang tìm vị trí…')
          navigator.geolocation.getCurrentPosition(
            async (p) => {
              const km = kmFrom(
                p.coords.latitude,
                p.coords.longitude,
                coordinates,
              )
              if (km > 0.5) {
                status('Hãy đến trong phạm vi 500 m của ghim.')
                return
              }
              try {
                await addDoc(collection(db!, 'checkins'), {
                  uid: profile.uid,
                  point: id,
                  distance: Math.round(km * 1000),
                  createdAt: serverTimestamp(),
                  status: 'pending',
                })
                status('Đã gửi check-in để xác nhận.')
              } catch {
                status('Không gửi được check-in.')
              }
            },
            () => status('Không lấy được GPS.'),
            { timeout: 10000 },
          )
        }}
      >{t("Check-in tại ghim")}</button>
      <p role="status">{t(msg)}</p>
    </div>
  )
}
