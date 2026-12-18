import { useLocale } from '../../lib/locale'
import { useEffect, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { useSession } from '../../lib/session'

export function Account({ label = 'Đăng nhập' }: { label?: string }) {
  const { t } = useLocale()

  const { user, profile, error: profileError } = useSession(),
    dialog = useRef<HTMLDialogElement>(null)
  const [register, mode] = useState(false),
    [message, status] = useState(''),
    [busy, work] = useState(false)
  useEffect(() => {
    if (profile) dialog.current?.close()
  }, [profile])
  async function submit(action: () => Promise<unknown>) {
    work(true)
    status('')
    try {
      await action()
    } catch (e) {
      status(e instanceof Error ? e.message : 'Không đăng nhập được.')
    } finally {
      work(false)
    }
  }
  return (
    <>
      <button
        className="cloud-action"
        onClick={() => dialog.current?.showModal()}
      >
        {t(user ? 'Tài khoản' : label)}
      </button>
      <dialog ref={dialog} className="card-details cloud-form" aria-label={t("Tài khoản")}>
        <h2>
          {user
            ? t("Tài khoản của bạn")
            : register
              ? t("Tạo tài khoản")
              : t("Đăng nhập Quảng Ngãi GO")}
        </h2>
        {!auth ? (
          <p>{t("Đang dùng dữ liệu mẫu. Chưa cấu hình Firebase để đăng nhập.")}</p>
        ) : user ? (
          <>
            <p>
              {user.email} {profile?.locked && t("· Tài khoản đã khóa")}
            </p>
            <button onClick={() => submit(() => signOut(auth!))}>{t("Đăng xuất")}</button>
          </>
        ) : (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                void submit(() =>
                  (register
                    ? createUserWithEmailAndPassword
                    : signInWithEmailAndPassword)(
                    auth!,
                    String(f.get('email')),
                    String(f.get('password')),
                  ),
                )
              }}
            >
              <label>
                Email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  name="email"
                />
              </label>
              <label>{t("Mật khẩu")}<input
                  required
                  minLength={6}
                  type="password"
                  name="password"
                  autoComplete={register ? 'new-password' : 'current-password'}
                />
              </label>
              <button disabled={busy}>
                {register ? t("Đăng ký") : t("Đăng nhập")}
              </button>
            </form>
            <button
              disabled={busy}
              onClick={() =>
                submit(() => signInWithPopup(auth!, new GoogleAuthProvider()))
              }
            >{t("Tiếp tục với Google")}</button>
            <button onClick={() => mode(!register)}>
              {register ? t("Đã có tài khoản") : t("Tạo tài khoản mới")}
            </button>
          </>
        )}
        <p role="status">{t(message || profileError || '')}</p>
        <button onClick={() => dialog.current?.close()}>{t("Đóng")}</button>
      </dialog>
    </>
  )
}
