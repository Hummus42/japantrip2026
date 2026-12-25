import { useState } from 'react'
import { list, queryOf, useApp } from '../ctx'
import { Badge, Empty, Ext, Select, Title } from '../components/ui'
import { Tickets } from '../components/Tickets'
import { blank } from '../components/Editor'
import { CITIES } from '../lib/theme'
import { STATUSES, type Check, type Place, type Reservation, type Status } from '../lib/types'
import { mapsUrl, toUsd, usd, yen } from '../lib/format'
import { shortDate, instant } from '../lib/time'
import { upcoming } from './Home'

const Ref = ({ v }: { v: string }) => { const [show, set] = useState(false); return show ? <span className="num select-all font-medium">{v}</span> : <button className="underline" onClick={() => set(true)}>Show reference</button> }
export default function Bookings({ start }: { start?: string }) {
  const { data, edit, now, settings, store, days } = useApp()
  const [view, setView] = useState(start === 'todo' ? 'todo' : 'all'), [city, setCity] = useState(''), [date, setDate] = useState(''), [type, setType] = useState(''), [status, setStatus] = useState('')
  const all = list<Reservation>(data.reservations).sort((a, b) => instant(a.date, a.time, a.tz) - instant(b.date, b.time, b.tz))
  const base = view === 'todo' ? all.filter(r => ['Not booked', 'Awaiting confirmation'].includes(r.status)) : view === 'next' ? upcoming(all, now) : all
  const rows = base.filter(r => (!city || r.city === city) && (!date || r.date === date) && (!type || r.type === type) && (!status || r.status === status))
  const confirm = list<Check>(data.checks).filter(c => c.list === 'confirm')
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub="Nothing is marked as booked until you say so. Change a status here and it updates on the day too." action={<button className="btn btn-main" onClick={() => edit('reservations', blank.reservations(), true)}>Add a reservation</button>}>Reservations</Title>
      <div role="group" aria-label="View" className="mb-4 flex flex-wrap gap-2">{[['all', 'All'], ['next', 'Upcoming'], ['todo', 'Still to book']].map(([k, l]) => <button key={k} aria-pressed={view === k} className={`btn ${view === k ? 'bg-ink text-paper hover:bg-ink' : ''}`} onClick={() => setView(k)}>{l}</button>)}</div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Select label="City" value={city} onChange={setCity} options={[['', 'Any city'], ...[...new Set(all.map(r => r.city))].map(c => [c, CITIES[c].name] as [string, string])]} />
        <Select label="Date" value={date} onChange={setDate} options={[['', 'Any date'], ...days.filter(d => all.some(r => r.date === d.date)).map(d => [d.date, shortDate(d.date)] as [string, string])]} />
        <Select label="Type" value={type} onChange={setType} options={[['', 'Any type'], ...[...new Set(all.map(r => r.type))].map(t => [t, t] as [string, string])]} />
        <Select label="Status" value={status} onChange={setStatus} options={[['', 'Any status'], ...STATUSES.map(s => [s, s] as [string, string])]} />
      </div>
      {!rows.length && <Empty>No reservations match. Clear a filter to see more.</Empty>}
      <ul className="space-y-4">{rows.map(r => { const q = queryOf(data, r); return (
        <li key={r.id} className="sheet p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="num text-sm">{shortDate(r.date)}{r.time && `, ${r.time}`}{r.tz === 'ET' && ' US Eastern'} · {CITIES[r.city].name}</p><h2 className="text-xl">{r.name}</h2></div><Badge s={r.status} /></div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[15px] sm:grid-cols-4">
            {[['Travelers', r.travelers], ['Per person', yen(r.ppJpy)], ['Total', yen(r.totalJpy)], ['In dollars', r.totalUsd != null ? usd(r.totalUsd) : r.totalJpy != null ? 'about ' + usd(toUsd(r.totalJpy, settings.rate)) : '—'], ['Payment', r.payment], ['Reserve by', r.deadline ? shortDate(r.deadline) : '—'], ['Type', r.type], ['Reference', r.ref ? <Ref v={r.ref} /> : '—']].map(([k, v]) => <div key={k as string}><dt className="text-sm text-ink/70">{k}</dt><dd className="num">{v}</dd></div>)}
          </dl>
          {r.cancel && <p className="mt-3"><span className="text-ink/70">Cancellation:</span> {r.cancel}</p>}{r.notes && <p className="mt-2 whitespace-pre-line">{r.notes}</p>}
          <div className="mt-2"><Tickets r={r} /></div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5"><label className="flex items-center gap-2 text-sm">Status<select className="field w-auto" value={r.status} onChange={e => store.patch('reservations', r.id, { status: e.target.value as Status })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
            <Ext href={r.url}>Website</Ext>{q && <Ext href={mapsUrl(q, 'transit')}>Directions</Ext>}<button className="link" onClick={() => edit('reservations', r)}>Edit</button></div>
        </li>) })}</ul>
      <section className="mt-12"><h2 className="mb-3 text-3xl">Hours and details to confirm</h2><CheckList items={confirm} /></section>
    </main>
  )
}
export function CheckList({ items }: { items: Check[] }) {
  const { store, edit } = useApp()
  if (!items.length) return <Empty>Nothing here yet.</Empty>
  return <ul className="sheet divide-y divide-line">{[...items].sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '')).map(c => <li key={c.id} className="flex items-center gap-4 px-4 py-2"><input type="checkbox" className="tick" id={'c-' + c.id} checked={c.done} onChange={e => store.patch('checks', c.id, { done: e.target.checked })} /><label htmlFor={'c-' + c.id} className={`flex-1 py-1 ${c.done ? 'line-through opacity-60' : ''}`}>{c.text}{c.due && <span className="num block text-sm text-ink/70">Needed by {shortDate(c.due)}</span>}</label><button className="link text-sm" aria-label={`Edit ${c.text}`} onClick={() => edit('checks', c)}>Edit</button></li>)}</ul>
}
export function Hotels() {
  const { data, days } = useApp(), ids = [...new Set(days.map(d => d.hotel).filter(Boolean))] as string[]
  return <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8"><Title sub="All four are booked.">Hotels</Title><ul className="space-y-4">{ids.map(id => { const h = data.places[id] as Place, nights = days.filter(d => d.hotel === id), r = list<Reservation>(data.reservations).find(x => x.place === id); return (
    <li key={id} className="sheet p-5"><p className="num text-sm">{shortDate(nights[0].date)}, {nights.length} nights</p><h2 className="text-2xl">{h.name}</h2><p>{h.address}</p>{h.phone && <p>Phone <a className="underline" href={`tel:${h.phone.replace(/\s/g, '')}`}>{h.phone}</a></p>}{r && <><p className="mt-2">{r.notes}</p><p className="mt-1">Reference: {r.ref ? <Ref v={r.ref} /> : 'to be added'}</p></>}
      <div className="flex flex-wrap gap-x-5"><Ext href={mapsUrl(`${h.name}, ${h.address}`, 'transit')}>Transit directions</Ext><Ext href={mapsUrl(`${h.name}, ${h.address}`, 'walking')}>Walking directions</Ext></div></li>) })}</ul></main>
}
