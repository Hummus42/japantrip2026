import type * as Leaflet from 'leaflet'
import type { StyleSpecification } from 'maplibre-gl'

const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
/**
 * English first, then the romanised name. The map data sometimes holds Japanese in the English field, so a
 * name counts only if it starts with a Latin character. A place with neither stays unlabelled.
 */
const pick = (fields: string[]): unknown => {
  if (!fields.length) return ''
  const name = ['to-string', ['get', fields[0]]]
  return ['case', ['all', ['has', fields[0]], ['<', ['slice', name, 0, 1], '\u0250']], name, pick(fields.slice(1))]
}
const ENGLISH = pick(['name:en', 'name_en', 'name:latin'])

export function englishLabels(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map(l => {
    const field = l.type === 'symbol' ? l.layout?.['text-field'] : undefined
    return field && JSON.stringify(field).includes('name') ? { ...l, layout: { ...l.layout, 'text-field': ENGLISH } } : l
  })
  return { ...style, layers: layers as StyleSpecification['layers'] }
}

/** Loaded only when the map opens. With no connection it does nothing, and the outline of Japan shows instead. */
export async function addEnglishMap(L: typeof Leaflet, map: Leaflet.Map, alive: () => boolean) {
  const res = await fetch(STYLE)
  if (!res.ok) throw new Error(`Map style ${res.status}`)
  const style = englishLabels(await res.json())
  await import('maplibre-gl/dist/maplibre-gl.css')
  await import('@maplibre/maplibre-gl-leaflet')
  if (!alive()) return
  ;(L as any).maplibreGL({ style }).addTo(map)
}
