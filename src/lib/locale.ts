import { createContext, useContext } from 'react'
import english from './en.json'

export type Language = 'vi' | 'en'
export const LocaleContext = createContext<Language>('vi')
export const ChooseLanguage = createContext<(lang: Language) => void>(() => {})

export function translate(lang: Language, text: string, ...values: unknown[]) {
  const format = lang === 'en' && Object.hasOwn(english, text)
    ? english[text as keyof typeof english] : text
  let i = 0
  return values.length ? format.replace(/\{\}/g, () => String(values[i++])) : format
}

const translators = {
  vi: translate.bind(null, 'vi'),
  en: translate.bind(null, 'en'),
}

export function useLocale() {
  const lang = useContext(LocaleContext)
  return { lang, t: translators[lang] }
}