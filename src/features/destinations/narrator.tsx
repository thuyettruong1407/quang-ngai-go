import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { useLocale, type Language } from '../../lib/locale'

export function Narrator({ text, language }: { text: string; language: Language }) {
  const { lang, t } = useLocale()
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState(false)
  const active = useRef<SpeechSynthesisUtterance | null>(null)
  function stop() {
    if (!active.current) return
    active.current = null
    window.speechSynthesis.cancel()
  }
  useEffect(() => stop, [text, language])
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  function toggle() {
    if (active.current) { stop(); setSpeaking(false); return }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language === 'vi' ? 'vi-VN' : 'en-US'
    active.current = utterance
    function finish(event: SpeechSynthesisEvent) {
      if (active.current !== utterance) return
      active.current = null
      setSpeaking(false)
      setError(event.type === 'error')
    }
    utterance.onend = finish
    utterance.onerror = finish
    setError(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }
  return <div className="guide-player">
    {supported && <button onClick={toggle}><Volume2 size={17} /> {speaking ? (lang === 'vi' ? 'Dừng đọc' : 'Stop') : t('Phát thuyết minh')}</button>}
    {(!supported || error) && <span role="status">{t('Không có bản nghe. Mời bạn đọc bản chữ bên dưới.')}</span>}
  </div>
}