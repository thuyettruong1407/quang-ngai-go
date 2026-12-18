import type { FeaturedPlace } from './place'

export type ImageCue = { atSec: number; imageUrl: string | null; caption: string }
export type SlideshowImage = { url: string; caption: string; durationSec: number }
export type PlaceSource = {
  kind: 'official' | 'local'
  label: string
  url?: string
  note?: string
}
export type Destination = Omit<FeaturedPlace, 'imageUrl'> & {
  coordinates: [latitude: number, longitude: number]
  coverUrl: string | null
  ticket: { label: string; note?: string }
  hours: { label: string; note?: string }
  audioUrl: string | null
  audioUrlEn?: string | null
  vi_text?: string
  en_text?: string
  vi_audio?: string | null
  en_audio?: string | null
  narration_status?: 'pending' | 'processing' | 'done' | 'error'
  error_msg?: string
  cues: ImageCue[]
  slideshowEnabled?: boolean
  slideshowImages?: SlideshowImage[]
  transcript: string
  transcriptEn?: string
  sources: PlaceSource[]
}