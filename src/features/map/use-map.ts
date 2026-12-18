import { useCallback, useEffect, useRef, useState } from 'react'
import mb, { type Map as GLMap, type GeolocateControl } from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import './base.css'
import { gpsOptions } from './navigation/gps'
import { point, type Point } from '../../lib/coordinates'

export const origin: Point = [108.8045, 15.1205]
export const lngLat = ([lat, lng]: Point): Point => [lng, lat]
const styles = { flat: 'streets-v12', terrain: 'standard', traffic: 'streets-v12' } as const
export type Mode = keyof typeof styles
type Status = 'loading' | 'ready' | 'token' | 'auth' | 'error'
const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()

export function useMap() {
  const canvas = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<GLMap | null>(null)
  const [mode, setMode] = useState<Mode>('flat')
  const [status, setStatus] = useState<Status>(token?.startsWith('pk.') ? 'loading' : 'token')
  const [attempt, setAttempt] = useState(0)
  const [position, setPosition] = useState<Point>()
  const [message, setMessage] = useState('')
  const geo = useRef<GeolocateControl | null>(null)
  const suspendLocation = useCallback(() => {
    const control = geo.current
    if (!map || !control || !map.hasControl(control)) return
    map.removeControl(control)
    return () => {
      if (geo.current === control && !map.hasControl(control)) map.addControl(control,'top-right')
    }
  }, [map])

  useEffect(() => {
    if (!token?.startsWith('pk.') || !canvas.current) return
    const el = canvas.current
    let instance: GLMap
    try {
      instance = new mb.Map({ container: el, accessToken: token, center: origin, zoom: 12, style: { version: 8, sources: {}, layers: [] } })
    } catch { queueMicrotask(() => setStatus('error')); return }
    const frame = requestAnimationFrame(() => setMap(instance))
    instance.on('error', ({ error }) => {
      const code = (error as Error & { status?: number }).status
      if (code === 401 || code === 403) setStatus('auth')
      else if (!instance.isStyleLoaded()) setStatus(s => s === 'auth' ? s : 'error')
    })
    instance.addControl(new mb.NavigationControl({ visualizePitch: true }), 'top-right')
    instance.addControl(new mb.FullscreenControl({ container: el.parentElement! }), 'top-right')
    const control = new mb.GeolocateControl({ trackUserLocation:true, showAccuracyCircle:true, showUserHeading:true, positionOptions:gpsOptions })
    geo.current = control
    control.on('geolocate', ({ coords }: GeolocationPosition) => {
      setPosition(point(coords.latitude, coords.longitude)); setMessage('Đã xác định vị trí của bạn.')
    })
    control.on('error', ({ code }: GeolocationPositionError) => setMessage(code === 1 ? 'Quyền vị trí bị từ chối. Bạn vẫn có thể khám phá bản đồ.' : 'Không xác định được vị trí. Hãy kiểm tra GPS.'))
    instance.addControl(control, 'top-right')
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(el)
    return () => { cancelAnimationFrame(frame); observer.disconnect(); geo.current = null; instance.remove(); setMap(null) }
  }, [attempt])

  useEffect(() => {
    if (!map) return
    function loaded() {
      if (!map) return
      if (mode === 'terrain') {
        map.addSource('mapbox-dem', { type: 'raster-dem', url: 'mapbox://mapbox.mapbox-terrain-dem-v1', tileSize: 512, maxzoom: 14 })
        map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 })
        map.setConfigProperty('basemap', 'show3dObjects', true)
      } else {
        map.setTerrain(null)
        if (mode === 'traffic') {
          map.addSource('live-traffic', { type: 'vector', url: 'mapbox://mapbox.mapbox-traffic-v1' })
          map.addLayer({ id: 'live-congestion', type: 'line', source: 'live-traffic', 'source-layer': 'traffic', filter: ['in', ['get', 'congestion'], ['literal', ['low','moderate','heavy','severe']]], paint: { 'line-width': 3, 'line-color': ['match', ['get', 'congestion'], 'low', '#12824c', 'moderate', '#eab308', 'heavy', '#ea7414', '#ac182c'] } })
        }
      }
      map.easeTo({ pitch: mode === 'terrain' ? 60 : 0, bearing: mode === 'terrain' ? -17.6 : 0, duration: mode === 'terrain' ? 1000 : 800 })
      setStatus(s => s === 'auth' ? s : 'ready')
    }
    map.once('style.load', loaded)
    map.setStyle(`mapbox://styles/mapbox/${styles[mode]}`, { diff: false, localFontFamily: '', localIdeographFontFamily: 'sans-serif' })
    return () => { map.off('style.load', loaded) }
  }, [map, mode])
  return { canvas, map, mode, suspendLocation, setMode: (next: Mode) => { if (map && next !== mode) { setStatus('loading'); setMode(next) } }, status, position, message, locate: () => geo.current?.trigger(), retry: () => setAttempt(n => n + 1) }
}