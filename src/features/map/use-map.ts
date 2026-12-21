import { useCallback, useEffect, useRef, useState } from 'react'
import mb, { type Map as GLMap, type GeolocateControl, type MapLayerMouseEvent, type Popup } from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import './base.css'
import { gpsOptions } from './navigation/gps'
import { point, type Point } from '../../lib/coordinates'
import { vietnamArchipelagos } from '../../data/vietnamArchipelagos'
import { installMarineLabels } from './marine-labels'

export const origin: Point = [108.8045, 15.1205]
export const lngLat = ([lat, lng]: Point): Point => [lng, lat]
const styles = { flat: 'streets-v12', terrain: 'streets-v12', traffic: 'streets-v12' } as const
export type Mode = keyof typeof styles
type Status = 'loading' | 'ready' | 'token' | 'auth' | 'error'
const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()
const archipelagoSource = 'vn-archipelagos'
const archipelagoDotsLayer = 'vn-archipelagos-dots'
const archipelagoIslandLabelsLayer = 'vn-archipelagos-island-labels'
const archipelagoGroupLabelsLayer = 'vn-archipelagos-group-labels'
const archipelagoLayers = [archipelagoDotsLayer, archipelagoIslandLabelsLayer, archipelagoGroupLabelsLayer] as const

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] ?? character)
}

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
    const disposeMarineLabels = installMarineLabels(instance)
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
    return () => { cancelAnimationFrame(frame); observer.disconnect(); geo.current = null; disposeMarineLabels(); instance.remove(); setMap(null) }
  }, [attempt])

  useEffect(() => {
    if (!map) return
    const mapInstance = map
    let popup: Popup | null = null
    let showArchipelagoPopup: ((event: MapLayerMouseEvent) => void) | null = null
    let enterArchipelagoLayer: (() => void) | null = null
    let leaveArchipelagoLayer: (() => void) | null = null

    function removeArchipelagoLayers() {
      for (const layer of [...archipelagoLayers].reverse()) {
        if (mapInstance.getLayer(layer)) mapInstance.removeLayer(layer)
      }
      if (mapInstance.getSource(archipelagoSource)) mapInstance.removeSource(archipelagoSource)
      popup?.remove()
      popup = null
    }

    function loaded() {
      if (!map) return
      if (mode === 'terrain') {
        map.addSource('mapbox-dem', { type: 'raster-dem', url: 'mapbox://mapbox.mapbox-terrain-dem-v1', tileSize: 512, maxzoom: 14 })
        map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 })
        const layers = map.getStyle()?.layers ?? []
        const buildings = layers.find(layer => layer.type === 'fill' && layer['source-layer'] === 'building')
        if (buildings && 'source' in buildings) {
          const firstLabel = layers.find(layer => layer.type === 'symbol' && layer.layout?.['text-field'])?.id
          map.addLayer({
            id: 'terrain-3d-buildings', type: 'fill-extrusion',
            source: buildings.source, 'source-layer': 'building', minzoom: 15,
            filter: ['==', ['get', 'extrude'], 'true'],
            paint: {
              'fill-extrusion-color': '#d8d2c8',
              'fill-extrusion-height': ['coalesce', ['get', 'height'], 0],
              'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
              'fill-extrusion-opacity': 0.85,
            },
          }, firstLabel)
        }
      } else {
        map.setTerrain(null)
        if (mode === 'traffic') {
          map.addSource('live-traffic', { type: 'vector', url: 'mapbox://mapbox.mapbox-traffic-v1' })
          map.addLayer({ id: 'live-congestion', type: 'line', source: 'live-traffic', 'source-layer': 'traffic', filter: ['in', ['get', 'congestion'], ['literal', ['low','moderate','heavy','severe']]], paint: { 'line-width': 3, 'line-color': ['match', ['get', 'congestion'], 'low', '#12824c', 'moderate', '#eab308', 'heavy', '#ea7414', '#ac182c'] } })
        }
      }
      if (!map.getSource(archipelagoSource)) {
        map.addSource(archipelagoSource, { type: 'geojson', data: vietnamArchipelagos })
      }
      if (!map.getLayer(archipelagoDotsLayer)) {
        map.addLayer({
          id: archipelagoDotsLayer,
          type: 'circle',
          source: archipelagoSource,
          minzoom: 2.5,
          maxzoom: 18,
          filter: ['==', ['get', 'kind'], 'island'],
          paint: {
            'circle-color': '#176b87',
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 2.5, 3.5, 8, 4, 14, 5],
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 1.5,
            'circle-opacity': 0.95,
          },
        })
      }
      if (!map.getLayer(archipelagoIslandLabelsLayer)) {
        map.addLayer({
          id: archipelagoIslandLabelsLayer,
          type: 'symbol',
          source: archipelagoSource,
          minzoom: 6.5,
          maxzoom: 18,
          filter: ['==', ['get', 'kind'], 'island'],
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 6.5, 9, 10, 11, 14, 13],
            'text-offset': [0, 1.1],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': '#17495b',
            'text-halo-color': '#ffffff',
            'text-halo-width': 1.5,
            'text-halo-blur': 0.5,
          },
        })
      }
      if (!map.getLayer(archipelagoGroupLabelsLayer)) {
        map.addLayer({
          id: archipelagoGroupLabelsLayer,
          type: 'symbol',
          source: archipelagoSource,
          minzoom: 2.5,
          maxzoom: 18,
          filter: ['==', ['get', 'kind'], 'label'],
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 2.5, 12, 6, 15, 12, 18],
            'text-anchor': 'center',
            'text-allow-overlap': true,
            'text-ignore-placement': true,
          },
          paint: {
            'text-color': '#8f1d1d',
            'text-halo-color': '#ffffff',
            'text-halo-width': 2.5,
            'text-halo-blur': 0.5,
          },
        })
      }
      showArchipelagoPopup = (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0]
        const properties = (feature as { properties?: Record<string, unknown> } | undefined)?.properties
        const geometry = (feature as { geometry?: { coordinates?: unknown } } | undefined)?.geometry
        const coordinates = Array.isArray(geometry?.coordinates) && geometry.coordinates.length >= 2
          ? [Number(geometry.coordinates[0]), Number(geometry.coordinates[1])] as const
          : [event.lngLat.lng, event.lngLat.lat] as const
        if (!properties || !event.lngLat) return
        const name = escapeHtml(String(properties.name ?? ''))
        const archipelago = properties.archipelago === 'hoang-sa' ? 'Quần đảo Hoàng Sa' : 'Quần đảo Trường Sa'
        const cluster = escapeHtml(String(properties.cluster ?? ''))
        popup?.remove()
        popup = new mb.Popup({ closeButton: true, closeOnClick: true, offset: 12 })
          .setLngLat(event.lngLat)
          .setHTML(`<strong>${name}</strong><p>${escapeHtml(archipelago)}</p><p>Cụm: ${cluster}</p><p>Tọa độ: ${coordinates[1].toFixed(4)}, ${coordinates[0].toFixed(4)}</p>`)
          .addTo(map)
      }
      enterArchipelagoLayer = () => { map.getCanvas().style.cursor = 'pointer' }
      leaveArchipelagoLayer = () => { map.getCanvas().style.cursor = '' }
      for (const layer of archipelagoLayers) {
        map.on('click', layer, showArchipelagoPopup)
        map.on('mouseenter', layer, enterArchipelagoLayer)
        map.on('mouseleave', layer, leaveArchipelagoLayer)
      }
      map.easeTo({ pitch: mode === 'terrain' ? 60 : 0, bearing: mode === 'terrain' ? -17.6 : 0, duration: mode === 'terrain' ? 1000 : 800 })
      setStatus(s => s === 'auth' ? s : 'ready')
    }
    map.once('style.load', loaded)
    map.setStyle(`mapbox://styles/mapbox/${styles[mode]}`, { diff: false, localFontFamily: '', localIdeographFontFamily: 'sans-serif' })
    return () => {
      map.off('style.load', loaded)
      for (const layer of archipelagoLayers) {
        if (showArchipelagoPopup) map.off('click', layer, showArchipelagoPopup)
        if (enterArchipelagoLayer) map.off('mouseenter', layer, enterArchipelagoLayer)
        if (leaveArchipelagoLayer) map.off('mouseleave', layer, leaveArchipelagoLayer)
      }
      removeArchipelagoLayers()
    }
  }, [map, mode])
  return { canvas, map, mode, suspendLocation, setMode: (next: Mode) => { if (map && next !== mode) { setStatus('loading'); setMode(next) } }, status, position, message, locate: () => geo.current?.trigger(), retry: () => setAttempt(n => n + 1) }
}