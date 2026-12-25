import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import outline from '../data/japan-outline.json'
import { list, useApp } from '../ctx'
import { Ext, Select, Title } from '../components/ui'
import { CATS, CITIES } from '../lib/theme'
import type { Activity, Food, Place } from '../lib/types'
import { mapsUrl } from '../lib/format'
import { shortDate } from '../lib/time'
interface Pin { id: string; name: string; address: string; city: string; color: string; hotel: boolean; dates: string[]; cats: string[]; lat: number | null; lng: number | null }
export default function MapPage() {
  const { data, days } = useApp(), [date, setDate] = useState(''), [city, setCity] = useState(''), [cat, setCat] = useState('')
  const el = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), layer = useRef<L.LayerGroup | null>(null), marks = useRef<Record<string, L.Marker>>({})
  const pins = useMemo<Pin[]>(() => {
    const acts = list<Activity>(data.activities).filter(a => !a.skipped)
    return [...list<Place>(data.places).map(p => {
      const mine = acts.filter(a => a.place === p.id && !a.address), hotel = p.kind === 'hotel', main = mine.find(a => !['travel', 'rest'].includes(a.cat)) ?? mine[0]
      return { id: p.id, name: p.name, address: p.address, city: p.city, hotel, color: hotel ? '#2a2723' : CATS[main?.cat ?? 'sight'].color, dates: hotel ? days.filter(d => d.hotel === p.id).map(d => d.date) : [...new Set(mine.map(a => a.date))], cats: hotel ? ['rest'] : [...new Set(mine.map(a => a.cat))], lat: p.lat ?? null, lng: p.lng ?? null }
    }), ...list<Food>(data.food).map(f => ({ id: f.id, name: f.name, address: f.address, city: f.city, hotel: false, color: CATS.food.color, dates: [], cats: ['food'], lat: f.lat ?? null, lng: f.lng ?? null }))]
  }, [data, days])
  const shown = pins.filter(p => (!date || p.dates.includes(date)) && (!city || p.city === city) && (!cat || p.cats.includes(cat)) && (p.city !== 'transit' || date || city))
  const placed = shown.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat != null && p.lng != null)
  useEffect(() => {
    const m = L.map(el.current!, { scrollWheelZoom: false }).setView([35.4, 137.6], 7)
    m.createPane('land').style.zIndex = '150' // under the tiles, so it only shows without a connection
    m.attributionControl.setPrefix('Leaflet')
    L.geoJSON(outline as any, { pane: 'land', style: { color: '#8d8066', weight: 1, fillColor: '#f3ead8', fillOpacity: 1 }, interactive: false }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' } as L.TileLayerOptions).addTo(m)
    map.current = m; layer.current = L.layerGroup().addTo(m)
    return () => { m.remove(); map.current = null }
  }, [])
  const sig = placed.map(p => p.id + p.lat + p.lng).join()
  useEffect(() => {
    layer.current!.clearLayers(); marks.current = {}
    for (const p of placed) {
      const box = document.createElement('div'), b = document.createElement('b'), a = document.createElement('a')
      b.textContent = p.name; a.textContent = 'Transit directions'; a.href = mapsUrl(`${p.name}, ${p.address}`, 'transit'); a.target = '_blank'; a.rel = 'noopener noreferrer'
      box.append(b, document.createElement('br'), p.dates.map(shortDate).join(' and '), document.createElement('br'), a)
      const pin = document.createElement('div'); pin.className = 'pin' + (p.hotel ? ' hotel' : ''); pin.style.cssText = `width:20px;height:20px;background:${p.color}`
      marks.current[p.id] = L.marker([p.lat!, p.lng!], { title: p.name, alt: p.name, icon: L.divIcon({ html: pin, className: '', iconSize: [20, 20], iconAnchor: [10, p.hotel ? 10 : 22] }) }).bindPopup(box).addTo(layer.current!)
    }
    if (placed.length) map.current!.fitBounds(L.latLngBounds(placed.map(p => [p.lat!, p.lng!])), { padding: [40, 40], maxZoom: 15, animate: false })
  }, [sig])
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><Title sub="Square pins are hotels. Choose a day to see just that day’s stops.">Map</Title>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><Select label="Day" value={date} onChange={setDate} options={[['', 'Whole trip'], ...days.map(d => [d.date, `${shortDate(d.date)}, ${CITIES[d.city].name}`] as [string, string])]} /><Select label="City" value={city} onChange={setCity} options={[['', 'Every city'], ...Object.entries(CITIES).map(([k, c]) => [k, c.name] as [string, string])]} /><Select label="Category" value={cat} onChange={setCat} options={[['', 'Every category'], ...Object.entries(CATS).map(([k, c]) => [k, c.name] as [string, string])]} /></div>
      <div ref={el} className="z-0 h-[62svh] min-h-80 rounded" role="region" aria-label="Trip map" />
      <h2 className="mb-3 mt-8 text-2xl">{shown.length} places</h2>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{shown.map(p => <li key={p.id} className="border-t border-line py-3"><p className="flex items-center gap-2 font-medium"><i className="size-2.5 flex-none rounded-full" style={{ background: p.color }} />{p.name}</p><p className="text-sm">{p.address}</p><div className="flex flex-wrap gap-x-4 text-sm">{p.lat != null ? <button className="link" onClick={() => { map.current!.setView([p.lat!, p.lng!], 16, { animate: false }); marks.current[p.id]?.openPopup(); el.current!.scrollIntoView({ block: 'center' }) }}>Show on map</button> : <span className="inline-flex min-h-11 items-center text-ink/70">Not pinned yet</span>}<Ext href={mapsUrl(`${p.name}, ${p.address}`, 'transit')}>Transit</Ext><Ext href={mapsUrl(`${p.name}, ${p.address}`, 'walking')}>Walking</Ext></div></li>)}</ul>
    </main>
  )
}
