import type { FilterSpecification, Map as GLMap, SymbolLayerSpecification } from 'mapbox-gl'

const unwantedName = 'South China Sea'
const nameFields = ['name', 'name_en', 'name_vi'] as const
const marineLayer = /marine|water|ocean|sea(?:[-_ ]|$)/i

// Never mix legacy property-name filters with expression filters in one tree.
function isLegacyFilter(filter: unknown): boolean {
  if (!Array.isArray(filter)) return false
  const [operator, ...args] = filter
  if (['all', 'any', 'none'].includes(operator)) return args.every(isLegacyFilter)
  if (['has', '!has'].includes(operator)) return args.length === 1 && typeof args[0] === 'string'
  return ['==', '!=', '>', '>=', '<', '<=', 'in', '!in'].includes(operator)
    && typeof args[0] === 'string' && args.slice(1).every(value => !Array.isArray(value))
}

export function excludeSeaLabel(filter?: FilterSpecification | null): FilterSpecification {
  const legacy = filter != null && isLegacyFilter(filter)
  const exclusions = nameFields.map(name => legacy
    ? ['!=', name, unwantedName]
    : ['!=', ['get', name], unwantedName])
  return ['all', ...(filter == null ? [] : [filter]), ...exclusions] as FilterSpecification
}

function symbols(map: GLMap): SymbolLayerSpecification[] {
  return (map.getStyle()?.layers ?? []).filter((layer): layer is SymbolLayerSpecification => layer.type === 'symbol')
}

export function installMarineLabels(map: GLMap) {
  const applied = new Map<string, string>()
  function apply() {
    for (const layer of symbols(map)) {
      if (!marineLayer.test(`${layer.id} ${layer['source-layer'] ?? ''}`)) continue
      const filter = map.getFilter(layer.id)
      if (applied.has(layer.id) && applied.get(layer.id) === JSON.stringify(filter)) continue
      const next = excludeSeaLabel(filter)
      map.setFilter(layer.id, next)
      applied.set(layer.id, JSON.stringify(next))
    }
    // One check after each style load, never a persistent pan/zoom/render listener.
    map.off('idle', diagnose)
    map.once('idle', diagnose)
  }
  function diagnose() {
    const remaining = map.queryRenderedFeatures().filter(feature => {
      const properties = (feature as { properties?: Record<string, unknown> }).properties
      return feature.layer?.type === 'symbol' && nameFields.some(name => properties?.[name] === unwantedName)
    })
    if (!remaining.length) return
    console.warn('[Mapbox] Còn feature nhãn South China Sea trong khung nhìn:', [...new Set(remaining.map(feature => feature.layer?.id))])
    console.table(symbols(map).map(layer => ({ id: layer.id, 'text-field': JSON.stringify(layer.layout?.['text-field'] ?? null) })))
  }
  map.on('style.load', apply)
  if (map.isStyleLoaded()) apply()
  return () => {
    map.off('style.load', apply)
    map.off('idle', diagnose)
  }
}