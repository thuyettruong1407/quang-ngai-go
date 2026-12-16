import type { FeaturedPlace } from './place'

export type ImageCue = { atSec: number; imageUrl: string | null; caption: string }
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
  cues: ImageCue[]
  transcript: string
  transcriptEn?: string
  sources: PlaceSource[]
}