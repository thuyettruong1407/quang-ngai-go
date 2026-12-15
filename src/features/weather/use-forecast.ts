import { useCallback, useEffect, useState } from 'react'
import type { WeatherArea } from '../../data/weather-areas'
import { getForecast, type Forecast } from '../../lib/open-meteo'

export function useForecast(area: WeatherArea) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ area: WeatherArea; attempt: number; data?: Forecast; error?: string }>()
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timer = window.setTimeout(() => controller.abort(), 8000)
    getForecast(area, controller.signal).then(data => {
      if (active) setResult({ area, attempt, data })
    }).catch((e: unknown) => {
      if (!active) return
      const error = controller.signal.aborted ? 'Hết thời gian chờ dự báo.' : e instanceof TypeError ? 'Không kết nối được Open-Meteo. Hãy kiểm tra mạng.' : e instanceof SyntaxError ? 'Open-Meteo trả về dữ liệu không đọc được.' : e instanceof Error ? e.message : 'Không tải được dự báo.'
      setResult({ area, attempt, error })
    }).finally(() => clearTimeout(timer))
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [area, attempt])
  const retry = useCallback(() => setAttempt(a => a + 1), [])
  return { result: result?.area === area && result.attempt === attempt ? result : undefined, retry }
}