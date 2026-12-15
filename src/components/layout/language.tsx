import { useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Languages } from 'lucide-react'
import { ChooseLanguage, LocaleContext, type Language } from '../../lib/locale'

const key = 'qngo:language:v1'
function readChoice() {
  try {
    const value = localStorage.getItem(key)
    if (value === 'vi' || value === 'en') return value
  } catch { /* Private browsing may disable storage. */ }
  return null
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<Language | null>(readChoice)
  const lang = choice ?? 'vi'
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    if (!choice) dialog.current?.showModal()
    else dialog.current?.close()
  }, [choice, lang])
  const choose = useCallback((value: Language) => {
    setChoice(value)
    try { localStorage.setItem(key, value) } catch { /* Keep the in-memory choice. */ }
  }, [])
  return <LocaleContext.Provider value={lang}>
    <dialog ref={dialog} aria-labelledby="locale-title" className="language-dialog" onCancel={() => choose('vi')}>
      <Languages size={28} aria-hidden="true" />
      <h2 id="locale-title" lang="vi">Chọn ngôn ngữ</h2>
      <p lang="en">Choose your language</p>
      <div><button className="button button-primary" lang="vi" onClick={() => choose('vi')}>Tiếng Việt</button>
        <button className="button button-soft" lang="en" onClick={() => choose('en')}>English</button></div>
    </dialog>
    <ChooseLanguage.Provider value={choose}>{children}</ChooseLanguage.Provider>
  </LocaleContext.Provider>
}

export function LanguageSwitch() {
  const lang = useContext(LocaleContext)
  const choose = useContext(ChooseLanguage)
  return <div className="locale-switch" role="group" aria-label={lang === 'vi' ? 'Ngôn ngữ' : 'Language'}>
    <button lang="vi" aria-label="Tiếng Việt" aria-pressed={lang === 'vi'} onClick={() => choose('vi')}>VI</button>
    <span aria-hidden="true">|</span>
    <button lang="en" aria-label="English" aria-pressed={lang === 'en'} onClick={() => choose('en')}>EN</button>
  </div>
}