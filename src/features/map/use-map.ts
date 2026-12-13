import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './base.css'
import { center } from '../../lib/coordinates'

const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
const esri = 'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Sources: Esri, HERE, Garmin, OpenStreetMap contributors, and the GIS user community'
export type Style = 'light' | 'satellite'
type Status = 'loading' | 'ready' | 'fallback' | 'error'

function tiles(style: Style, backup: boolean) {
  const options = { maxZoom: 19, updateWhenIdle: true }
  if (backup) return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { ...options, attribution: osm })
  if (style === 'satellite') return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    // Esri returns a no-data image at z19 in central Quảng Ngãi.
    ...options, maxNativeZoom: 18, attribution: 'Tiles © Esri',
  })
  // The old CARTO endpoint returned watermark PNGs with HTTP 200 on some ISP/cache
  // routes; successful responses must not be confused with usable map imagery.
  return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    ...options, attribution: esri,
  })
}

export function useMap() {
  const canvas = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const [style, setStyle] = useState<Style>('light')
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = canvas.current!
    const instance = L.map(element, { scrollWheelZoom: true, zoomControl: false, minZoom: 2, maxZoom: 19 }).setView(center, 8)
    map.current = instance
    L.control.zoom({ position: 'bottomleft', zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(instance)
    let frame = 0
    function resize() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (element.clientWidth && element.clientHeight) instance.invalidateSize({ animate: false, debounceMoveend: true })
      })
    }
    resize()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
    observer?.observe(element)
    window.addEventListener('resize', resize)
    window.addEventListener('pageshow', resize)
    document.addEventListener('visibilitychange', resize)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pageshow', resize)
      document.removeEventListener('visibilitychange', resize)
      cancelAnimationFrame(frame)
      map.current = null
      instance.remove()
    }
  }, [])

  useEffect(() => {
    const instance = map.current!
    let layer: L.TileLayer | undefined
    let timer: number | undefined
    function clear() {
      window.clearTimeout(timer)
      // Leaflet uses its remove event to detach the map's move/zoom listeners.
      layer?.remove().off()
    }
    function start(backup = false) {
      clear()
      if (!navigator.onLine) { setStatus('error'); return }
      let errors = 0, loaded = 0
      const next = tiles(style, backup)
      layer = next
      function fail() {
        window.clearTimeout(timer)
        if (!backup) start(true)
        else setStatus('error')
      }
      next.on('loading', () => {
        errors = loaded = 0
        setStatus('loading')
        window.clearTimeout(timer)
        timer = window.setTimeout(fail, 10000)
      }).on('tileload', () => { loaded++ })
        .on('tileerror', () => { if (++errors === 3) fail() })
        .on('load', () => {
          window.clearTimeout(timer)
          if (!loaded || errors >= 3) fail()
          else setStatus(backup ? 'fallback' : 'ready')
        }).addTo(instance)
    }
    const restart = () => start()
    const offline = () => { clear(); setStatus('error') }
    window.addEventListener('online', restart)
    window.addEventListener('offline', offline)
    start()
    return () => {
      window.removeEventListener('online', restart)
      window.removeEventListener('offline', offline)
      clear()
    }
  }, [style, attempt])

  return { canvas, map, style, setStyle, status, retry: () => setAttempt(n => n + 1) }
}