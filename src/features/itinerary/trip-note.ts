import type { Trip } from './model'

// Localize the planner's fixed phrases, not a traveller's custom notes.
export function tripNote(text: string, source: Trip['source'], t: (text: string) => string) {
  if (source !== 'weather' && source !== 'groq') return text
  return text.split(/(?<=\.) /).map(sentence => {
    for (const prefix of ['Món gợi ý:', 'Giờ tham khảo:']) {
      if (sentence.startsWith(`${prefix} `) && sentence.endsWith('.')) {
        return `${t(prefix)} ${t(sentence.slice(prefix.length + 1, -1))}.`
      }
    }
    return t(sentence)
  }).join(' ')
}