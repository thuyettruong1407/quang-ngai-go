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
        {user ? 'Tài khoản' : label}
      </button>
      <dialog ref={dialog} className="card-details cloud-form">
        <h2>
          {user
            ? 'Tài khoản của bạn'
            : register
              ? 'Tạo tài khoản'
              : 'Đăng nhập Quảng Ngãi GO'}
        </h2>
        {!auth ? (
          <p>Đang dùng dữ liệu mẫu. Chưa cấu hình Firebase để đăng nhập.</p>
        ) : user ? (
          <>
            <p>
              {user.email} {profile?.locked && '· Tài khoản đã khóa'}
            </p>
            <button onClick={() => submit(() => signOut(auth!))}>
              Đăng xuất
            </button>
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
              <label>
                Mật khẩu
                <input
                  required
                  minLength={6}
                  type="password"
                  name="password"
                  autoComplete={register ? 'new-password' : 'current-password'}
                />
              </label>
              <button disabled={busy}>
                {register ? 'Đăng ký' : 'Đăng nhập'}
              </button>
            </form>
            <button
              disabled={busy}
              onClick={() =>
                submit(() => signInWithPopup(auth!, new GoogleAuthProvider()))
              }
            >
              Tiếp tục với Google
            </button>
            <button onClick={() => mode(!register)}>
              {register ? 'Đã có tài khoản' : 'Tạo tài khoản mới'}
            </button>
          </>
        )}
        <p role="status">{message || profileError}</p>
        <button onClick={() => dialog.current?.close()}>Đóng</button>
      </dialog>
    </>
  )
}
