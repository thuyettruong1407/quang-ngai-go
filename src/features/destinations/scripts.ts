import { destinations } from '../../data/destinations'
import type { Destination } from '../../types/destination'

const scripts: Record<string, string> = {
  'ly-son': 'From the sea, Lý Sơn comes into view, its low slopes a deep green against the water.\n\nAt Tò Vò Arch, look through the opening in the rock. The waves and the horizon fit into a single frame.\n\nAway from the coast, rows of garlic stretch across white sand. Follow the narrow paths between the fields.',
  'thien-an': 'From the banks of the Trà Khúc River, look for the distinctive flat summit of Thiên Ấn Mountain.\n\nNear the top, temple roofs peek out through the trees. Walk slowly and keep quiet as you enter the courtyard.\n\nFrom above, the Trà Khúc winds past pale sandbanks on its way to the sea.',
  'my-khe': 'Morning at Mỹ Khê begins with a thin line of sunlight on the sea. The sand is still cool underfoot.\n\nSmall boats bob along the water’s edge. Beyond them, the horizon opens up.\n\nAs the sun rises, return to the shade of the casuarina trees and listen to the wind mingling with the waves.',
  'sa-huynh': 'In southern Quảng Ngãi, a ribbon of golden sand curves along the shore at Sa Huỳnh.\n\nFurther inland, salt pans mirror the sky. Low earthen ridges divide the water into small plots.\n\nSa Huỳnh also lends its name to an archaeological culture. Its pottery jars tell stories of the people who once lived here.',
  'mang-den': 'Early in the morning, mist lingers in the pine trees of Măng Đen. Bring a light jacket and take time for a walk around Đăk Ke Lake.',
  'kon-tum': 'Along the Đăk Bla River, discover wooden architecture and Ba Na culture. Please ask permission before photographing people going about their daily lives.',
}

export function englishScript(place: Destination) {
  if (typeof place.en_text === 'string' && place.en_text.trim()) return place.en_text.trim()
  if (typeof place.transcriptEn === 'string' && place.transcriptEn.trim()) return place.transcriptEn.trim()
  // Never substitute a sample translation for a changed Firestore transcript.
  return destinations.some(p => p.id === place.id && p.transcript === place.transcript) ? scripts[place.id] : ''
}

