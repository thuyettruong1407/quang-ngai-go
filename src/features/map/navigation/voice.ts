import type { Progress } from './engine.ts'

export function voice(change:(available:boolean)=>void) {
  const synth = window.speechSynthesis
  let speaker: SpeechSynthesisVoice | undefined, enabled=false, saying=false
  const read = new Set<string>()
  function refresh() {
    speaker = synth?.getVoices().find(v => /^vi(-|_|$)/i.test(v.lang))
    change(!!speaker && !!window.SpeechSynthesisUtterance)
  }
  function cancel() {
    if (saying) synth?.cancel()
    saying=false
  }
  function speak(text:string) {
    if (!enabled || !speaker || !window.SpeechSynthesisUtterance) return
    cancel()
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang='vi-VN'
    utterance.voice=speaker
    utterance.onerror=e=>{ if (!['interrupted','canceled'].includes(e.error)) change(false) }
    saying=true
    synth.speak(utterance)
  }
  synth?.addEventListener('voiceschanged',refresh)
  refresh()
  return {
    mute(muted:boolean) { enabled=!muted; if (muted) cancel(); else speak('Đã bật chỉ đường bằng giọng nói.') },
    reset(){ cancel(); read.clear() }, cancel,
    tick(p:Progress,speed=0) {
      if (p.off) return cancel()
      if (!enabled || !speaker || p.toTurn<=0) return
      // Mapbox voice distances count backwards from the end of the current step.
      const cue=p.current.voiceInstructions?.filter(v=>p.toTurn<=v.distanceAlongGeometry+2)
        .sort((a,b)=>a.distanceAlongGeometry-b.distanceAlongGeometry)[0]
      if (!cue && p.toTurn>Math.max(30,speed*8)) return
      const text=cue?.announcement || p.next.maneuver.instruction
      const key=`${p.index}:${text}`
      if (!read.has(key)) { read.add(key); speak(text) }
    },
    dispose(){ cancel(); synth?.removeEventListener('voiceschanged',refresh) },
  }
}