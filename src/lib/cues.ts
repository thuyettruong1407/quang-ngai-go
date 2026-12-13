import type { ImageCue } from '../types/destination'

export function orderedCues(cues: ImageCue[]) {
  return cues.filter(c => Number.isFinite(c.atSec) && c.atSec >= 0)
    .sort((a, b) => a.atSec - b.atSec)
    .filter((c, i, list) => !i || c.atSec !== list[i - 1].atSec)
}

export function pickCueIndex(seconds: number, cues: ImageCue[]) {
  let index = -1
  for (let i = 0; i < cues.length && cues[i].atSec <= seconds; i++) index = i
  return index
}