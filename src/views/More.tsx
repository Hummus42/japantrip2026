import { useMemo, useState } from 'react'
import { list, useApp } from '../ctx'
import { Cat, Empty, Ext, Select, Title } from '../components/ui'
import { blank, EXPENSE_CATS, LISTS } from '../components/Editor'
import { HalalTag } from '../components/Nearby'
import { useSnaps } from '../lib/snaps'
import { CheckList } from './Bookings'
import { CATS, CITIES } from '../lib/theme'
import type { Activity, Check, Expense, Food, Item, Reservation, Shop } from '../lib/types'
import { both, mapsUrl, usd, yen } from '../lib/format'
import { shortDate } from '../lib/time'
import { fromBackup, toBackup } from '../lib/store'
import { PHOTOS } from '../lib/photos'
const Main = ({ children }: { children: React.ReactNode }) => <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">{children}</main>

/** Shopping totals come straight from the shopping list so nothing is typed twice. */
export function totals(expenses: Expense[], shop: Shop[], rate: number) {
  const rows = EXPENSE_CATS.map(cat => {
    const r = { cat, plannedJpy: 0, actualJpy: 0, unknown: 0 }
    for (const e of expenses.filter(e => e.cat === cat)) { r.plannedJpy += both(e.planned, e.cur, rate).jpy ?? 0; r.actualJpy += both(e.actual, e.cur, rate).jpy ?? 0; if (e.planned == null && e.actual == null) r.unknown++ }
    if (cat === 'Shopping') for (const s of shop) { r.plannedJpy += s.expected ?? 0; r.actualJpy += s.actual ?? 0; if (s.expected == null && s.actual == null) r.unknown++ }
    return r
  })
  return { rows, planned: rows.reduce((t, r) => t + r.plannedJpy, 0), actual: rows.reduce((t, r) => t + r.actualJpy, 0), unknown: rows.reduce((t, r) => t + r.unknown, 0) }
}
export function Budget() {
  const { data, settings, edit } = useApp(), ex = list<Expense>(data.expenses), t = totals(ex, list<Shop>(data.shopping), settings.rate)
  const two = (j: number) => !j ? <span className="text-ink/70">—</span> : <><span className="block font-medium">{yen(j)}</span><span className="block text-sm text-ink/70">{usd(Math.round(j / settings.rate))}</span></>
  return <Main><Title sub={`Only costs we actually know are counted. ${t.unknown} entries still need a price.`} action={<button className="btn btn-main" onClick={() => edit('expenses', blank.expenses(), true)}>Add an expense</button>}>Budget</Title>
    <p className="mb-5 flex flex-wrap items-center gap-x-4">¥{settings.rate} per dollar. {settings.rateNote}<button className="link" onClick={() => edit('settings', settings)}>Change rate</button></p>
    <table className="num sheet w-full text-left text-[15px] sm:text-base"><thead><tr className="border-b border-line"><th className="px-2 py-3 font-medium">Category</th><th className="px-2 text-right font-medium">Planned</th><th className="px-2 text-right font-medium">Actual</th></tr></thead><tbody>{t.rows.map(r => <tr key={r.cat} className="border-b border-line align-top"><td className="px-2 py-2">{r.cat}{r.unknown > 0 && <span className="block text-sm text-ink/70">{r.unknown} without a price</span>}</td><td className="px-2 py-2 text-right">{two(r.plannedJpy)}</td><td className="px-2 py-2 text-right">{two(r.actualJpy)}</td></tr>)}</tbody><tfoot><tr className="align-top text-lg"><td className="px-2 py-3">Total</td><td className="px-2 py-3 text-right">{two(t.planned)}</td><td className="px-2 py-3 text-right">{two(t.actual)}</td></tr></tfoot></table>
    <h2 className="mb-3 mt-10 text-3xl">Every expense</h2><ul className="sheet divide-y divide-line">{ex.sort((a, b) => EXPENSE_CATS.indexOf(a.cat) - EXPENSE_CATS.indexOf(b.cat)).map(e => { const f = e.cur === 'USD' ? usd : yen; return <li key={e.id} className="flex flex-wrap items-center gap-x-4 px-4 py-2"><div className="min-w-0 flex-1 basis-52"><p className="font-medium">{e.label}</p><p className="text-sm">{e.cat}{e.notes && `. ${e.notes}`}</p></div><p className="num text-sm">Planned {f(e.planned)}<br />Actual {f(e.actual)}</p><button className="link" aria-label={`Edit ${e.label}`} onClick={() => edit('expenses', e)}>Edit</button></li> })}</ul></Main>
}
export function Lists() {
  const { data, edit } = useApp(), all = list<Check>(data.checks)
  return <Main><Title>Checklists</Title>{LISTS.map(([k, l]) => { const items = all.filter(c => c.list === k); return <section key={k} className="mb-10"><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="text-3xl">{l} <span className="num font-body text-base font-normal">{items.filter(c => c.done).length} of {items.length}</span></h2><button className="btn" onClick={() => edit('checks', blank.checks({ list: k }), true)}>Add to this list</button></div><CheckList items={items} /></section> })}</Main>
}
const ORDER = Object.keys(CITIES)
export function FoodNotes() {
  const { data, edit, store } = useApp(), [city, setCity] = useState(''), [kind, setKind] = useState(''), all = list<Food>(data.food).sort((a, b) => ORDER.indexOf(a.city) - ORDER.indexOf(b.city) || a.name.localeCompare(b.name)), food = all.filter(f => (!city || f.city === city) && (!kind || (kind === 'halal' ? ['certified', 'listed', 'list'].includes(f.halal ?? '') : /sushi|omakase/i.test(f.cuisine + f.name)))), notes = list<Item>(data.notes)
  return <Main><Title>Food and notes</Title><section className="mb-12"><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="text-3xl">Restaurants to try</h2><button className="btn btn-main" onClick={() => edit('food', blank.food(), true)}>Add a restaurant</button></div>
    {all.length > 0 && <><p className="mb-4 max-w-2xl">Lunches and dinners show the closest ones by themselves. Hours come from online listings, so check with the restaurant, especially over New Year.</p><div className="mb-5 grid max-w-md grid-cols-2 gap-3"><Select label="City" value={city} onChange={setCity} options={[['', 'Every city'], ...[...new Set(all.map(f => f.city))].map(c => [c, CITIES[c].name] as [string, string])]} /><Select label="Kind" value={kind} onChange={setKind} options={[['', 'Everything'], ['halal', 'Halal'], ['sushi', 'Sushi and omakase']]} /></div></>}
    {!food.length && all.length ? <Empty>Nothing matches. Clear a filter to see more.</Empty> : !food.length ? <Empty>When someone recommends a place, save it here and it will be ready when you get hungry.</Empty> : <ul className="grid gap-4 md:grid-cols-2">{food.map(f => <li key={f.id} className="sheet p-4"><p className="text-sm">{CITIES[f.city].name}{f.cuisine && `, ${f.cuisine}`}</p><h3 className="text-xl">{f.name}</h3><HalalTag v={f.halal} />{f.rating && <p className="num text-sm font-medium">{f.rating}</p>}{f.hours && <p className="num text-sm">{f.hours}</p>}{f.address && <p>{f.address}</p>}{f.notes && <p className="mt-1 whitespace-pre-line">{f.notes}</p>}<label className="mt-2 flex min-h-11 items-center gap-3"><input type="checkbox" className="tick" checked={f.visited} onChange={e => store.patch('food', f.id, { visited: e.target.checked })} />Visited</label><div className="flex flex-wrap gap-x-5"><Ext href={mapsUrl(`${f.name}, ${f.address || CITIES[f.city].name}`, 'transit')}>Directions</Ext><Ext href={f.url}>Website</Ext><button className="link" onClick={() => edit('food', f)}>Edit</button></div></li>)}</ul>}</section>
    <section><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="text-3xl">Notes</h2><button className="btn" onClick={() => edit('notes', blank.notes(), true)}>Write a note</button></div>{!notes.length ? <Empty>Wi-Fi codes, locker numbers, small memories. Write the first one.</Empty> : <ul className="grid gap-4 md:grid-cols-2">{notes.map(n => <li key={n.id} className="sheet p-4"><h3 className="text-xl">{n.title}</h3><p className="whitespace-pre-line">{n.text}</p><button className="link" onClick={() => edit('notes', n)}>Edit</button></li>)}</ul>}</section></Main>
}
export function Search() {
  const { data, days } = useApp(), [q, setQ] = useState(''), [cat, setCat] = useState('')
  const hits = useMemo(() => {
    const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), words = fold(q).split(/\s+/).filter(Boolean)
    if (!words.length && !cat) return []
    const ok = (...xs: unknown[]) => { const s = fold(xs.filter(Boolean).join(' ')); return words.every(w => s.includes(w)) }, out: { id: string; href: string; kind: string; title: string; sub: string; cat?: Activity['cat'] }[] = []
    for (const a of list<Activity>(data.activities).sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start))) { const d = days.find(d => d.date === a.date), p = a.place ? data.places[a.place] : null; if ((!cat || a.cat === cat) && ok(a.title, a.desc, a.notes, a.flag, CATS[a.cat]?.name, p?.name, p?.address, d?.title, shortDate(a.date))) out.push({ id: a.id, href: `#/day/${d?.n ?? 1}`, kind: 'Itinerary', title: a.title, sub: `${shortDate(a.date)} ${a.start || a.when || ''}`, cat: a.cat }) }
    if (!cat) {
      for (const r of list<Reservation>(data.reservations)) if (ok(r.name, r.type, r.notes, r.status)) out.push({ id: r.id, href: '#/bookings', kind: 'Reservation', title: r.name, sub: `${shortDate(r.date)}, ${r.status}` })
      for (const s of list<Shop>(data.shopping)) if (ok(s.item, s.store, s.location, s.notes)) out.push({ id: s.id, href: '#/shop', kind: 'Shopping', title: s.item, sub: s.store })
      for (const f of list<Food>(data.food)) if (ok(f.name, f.cuisine, f.address, f.notes, f.omakase && 'omakase sushi')) out.push({ id: f.id, href: '#/food', kind: 'Restaurant', title: f.name, sub: CITIES[f.city].name })
      for (const n of list<Item>(data.notes)) if (ok(n.title, n.text)) out.push({ id: n.id, href: '#/food', kind: 'Note', title: n.title, sub: String(n.text).slice(0, 80) })
    }
    return out
  }, [q, cat, data, days])
  return <Main><Title>Search</Title><div className="mb-6 grid gap-3 sm:grid-cols-[1fr_14rem]"><label className="text-sm">Search the whole trip<input id="search" type="search" autoFocus className="field mt-1" value={q} onChange={e => setQ(e.target.value)} placeholder="ramen, Gion, ring" /></label><Select label="Category" value={cat} onChange={setCat} options={[['', 'Any category'], ...Object.entries(CATS).map(([k, c]) => [k, c.name] as [string, string])]} /></div>
    {(q || cat) && (hits.length ? <><p role="status" className="mb-2 text-sm">{hits.length} found</p><ul className="sheet divide-y divide-line">{hits.map(h => <li key={h.kind + h.id}><a href={h.href} className="block px-4 py-3 hover:bg-paper"><span className="flex flex-wrap items-center gap-x-3 text-sm">{h.kind}{h.cat && <Cat c={h.cat} />}</span><span className="block font-medium">{h.title}</span><span className="text-sm">{h.sub}</span></a></li>)}</ul></> : <Empty>Nothing found. Try a shorter word.</Empty>)}</Main>
}
export async function readBackup(file: File) { let raw; try { raw = JSON.parse(await file.text()) } catch { throw new Error('This file is not valid JSON.') } return fromBackup(raw) }
export function BackupPage() {
  const { store, data, say, ask, sync, signOut, pending, snaps } = useApp(), { waiting } = useSnaps(snaps), [err, setErr] = useState('')
  const json = () => JSON.stringify(toBackup(data), null, 1)
  function save() { const u = URL.createObjectURL(new Blob([json()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `winter-escape-${new Date().toLocaleDateString('en-CA')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4) }
  return <Main><Title sub={sync === 'device' ? 'Changes are saved on this device only. To move them to another phone, export here and import there.' : 'Changes sync to every signed-in traveler. A backup is still a good habit.'}>Backup and settings</Title>
    <div className="grid gap-6 md:grid-cols-2"><section className="sheet p-5"><h2 className="mb-2 text-2xl">Export</h2><p className="mb-4">Saves everything as one JSON file. It contains booking references, so keep it private. Photo captions are included, but not the pictures themselves.</p><div className="flex flex-wrap gap-2"><button className="btn btn-main" onClick={save}>Download backup</button><button className="btn" onClick={() => navigator.clipboard.writeText(json()).then(() => say('Copied'), () => setErr('Copying was blocked. Use the download instead.'))}>Copy as text</button></div></section>
      <section className="sheet p-5"><h2 className="mb-2 text-2xl">Import</h2><p className="mb-4">Replaces the whole trip with a backup file. You are asked first, and can undo.</p><label className="text-sm">Backup file<input id="import" type="file" accept="application/json,.json" className="field mt-1" onChange={async e => { const el = e.target, f = el.files?.[0]; if (!f) return; setErr(''); try { const next = await readBackup(f), old = data; ask(`Replace the current trip with ${f.name}?${sync === 'device' ? '' : ' This changes it for every traveler.'}`, 'Replace trip', () => { store.replaceAll(next); say('Trip imported', () => store.replaceAll(old)) }) } catch (x) { setErr((x as Error).message) } el.value = '' }} /></label></section></div>
    {err && <p role="alert" className="mt-4 font-medium text-beni">{err}</p>}
    {signOut && <section className="mt-8"><h2 className="mb-2 text-2xl">This phone</h2><p className="mb-3">Signing out removes the offline copy from this device.</p><button className="btn" onClick={() => pending + waiting.length ? ask(`${pending} changes and ${waiting.length} photos have not synced yet and would be lost. Sign out anyway?`, 'Sign out', signOut) : signOut()}>Sign out</button></section>}
    <Credits /></Main>
}
function Credits() {
  const ps = Object.values(PHOTOS)
  return <section className="mt-12"><h2 className="mb-2 text-2xl">Photo credits</h2><p className="mb-3">Photos were resized, and are cropped on screen. Map outline: Natural Earth. Live map: OpenFreeMap, OpenMapTiles and OpenStreetMap contributors.</p>{ps.length > 0 && <ul className="columns-1 gap-8 text-sm sm:columns-2">{ps.map(p => <li key={p.source} className="mb-2 break-inside-avoid"><a className="underline" href={p.source} target="_blank" rel="noopener noreferrer">{p.alt}</a>, {p.author}, <a className="underline" href={p.licenseUrl} target="_blank" rel="noopener noreferrer">{p.license}</a></li>)}</ul>}</section>
}
