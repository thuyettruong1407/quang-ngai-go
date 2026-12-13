import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
const changes = new EventTarget()
let state = { ready: false, update: false, install: false, installed: window.matchMedia('(display-mode: standalone)').matches, message: '' }
let prompt: InstallPrompt | undefined, registration: ServiceWorkerRegistration | undefined, applying = false
function patch(values: Partial<typeof state>) { state = { ...state, ...values }; changes.dispatchEvent(new Event('change')) }
function subscribe(fn: () => void) { changes.addEventListener('change', fn); return () => changes.removeEventListener('change', fn) }
export function usePwa() { return useSyncExternalStore(subscribe, () => state) }

export function startPwa() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e as InstallPrompt; patch({ install: true }) })
  window.addEventListener('appinstalled', () => { prompt = undefined; patch({ install: false, installed: true }) })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  sw.addEventListener('controllerchange', () => { if (applying) location.reload() })
  sw.addEventListener('message', e => { if (e.data === 'CLOSE_OTHER_TABS') { applying = false; patch({ message: 'Hãy đóng các tab Quảng Ngãi GO khác rồi bấm cập nhật lại.' }) } })
  sw.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).then(reg => {
    registration = reg
    const watch = () => {
      const worker = reg.installing
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && sw.controller) patch({ update: true })
        if (worker.state === 'redundant' && !reg.active) patch({ message: 'Không tải đủ gói ngoại tuyến. Kiểm tra mạng và dung lượng rồi mở lại trang.' })
      })
    }
    watch(); reg.addEventListener('updatefound', watch)
    if (reg.waiting && sw.controller) patch({ update: true })
    void sw.ready.then(() => patch({ ready: true }))
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) void reg.update().catch(() => { /* Keep the installed version while offline. */ })
    })
  }).catch(() => patch({ message: 'Không đăng ký được chế độ ngoại tuyến. Hãy mở bản HTTPS hoặc localhost.' }))
}
export async function installApp() {
  const event = prompt
  if (!event) return
  prompt = undefined; patch({ install: false })
  try { await event.prompt(); await event.userChoice } catch { patch({ message: 'Hãy dùng mục cài ứng dụng trong menu trình duyệt.' }) }
}
export function updateApp() {
  if (!registration?.waiting) return
  if (Array.from(document.querySelectorAll('audio')).some(a => !a.paused && !a.ended)) { patch({ message: 'Hãy tạm dừng thuyết minh trước khi cập nhật.' }); return }
  applying = true; patch({ message: '' }); registration.waiting.postMessage('APPLY_UPDATE')
}