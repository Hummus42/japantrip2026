import { useState } from 'react'
import { list, useApp } from '../ctx'
import { CityBand, Ext, Picture, Select, Tate } from '../components/ui'
import { DayPhotos } from '../components/Snaps'
import { Stop } from '../components/Stop'
import { blank } from '../components/Editor'
import { CATS, CITIES } from '../lib/theme'
import type { Activity, Place } from '../lib/types'
import { currentDay, longDate, sortActs } from '../lib/time'
import { mapsUrl } from '../lib/format'
import { Title } from '../components/ui'
import { Stamps } from './Home'

export function DayList() {
  const { days, data, settings, now } = useApp(), cur = currentDay(days, settings, now), acts = list<Activity>(data.activities)
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><Title sub="Sixteen days, four hotels and four day trips. Open any day to see and change its plan." action={<a className="btn" href="#/print">Print view</a>}>Itinerary</Title>
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{days.map(d => { const mine = acts.filter(a => a.date === d.date && !a.skipped); return (
        <li key={d.id}><a href={`#/day/${d.n}`} className={`block overflow-hidden rounded ${d.id === cur?.id ? 'ring-3 ring-gold ring-offset-2 ring-offset-paper' : ''}`}>
          <Picture id={d.photo} city={d.city} className="aspect-[4/3] text-white"><div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/5" /><Tate text={CITIES[d.city].jp} className="right-3 top-3 text-2xl" />
            <div className="absolute inset-x-0 bottom-0 p-4"><p className="text-sm">Day {d.n}, {longDate(d.date)}</p><h2 className="text-2xl">{d.title}</h2><p className="num text-sm">{mine.filter(a => a.done).length} of {mine.length} stops done</p></div></Picture></a></li>) })}</ol>
    </main>
  )
}
export function DayPage({ n }: { n: number }) {
  const { days, data, settings, now, edit, store } = useApp()
  const [cat, setCat] = useState('')
  const d = days.find(x => x.n === n) ?? days[0], cur = currentDay(days, settings, now)
  const all = sortActs(list<Activity>(data.activities).filter(a => a.date === d.date)), acts = cat ? all.filter(a => a.cat === cat) : all
  const hotel = d.hotel ? (data.places[d.hotel] as Place) : null, prev = days.find(x => x.n === d.n - 1), next = days.find(x => x.n === d.n + 1)
  return (
    <main>
      <Picture id={d.photo} city={d.city} eager className="flex min-h-[min(52svh,460px)] items-end text-white"><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" /><Tate text={CITIES[d.city].jp} className="right-5 top-6 text-5xl sm:right-10" />
        <div className="rise relative mx-auto w-full max-w-4xl px-4 pb-6 pr-20 sm:px-8"><p>Day {d.n}, {longDate(d.date)}{d.id === cur?.id && ', today'}</p><h1 className="text-4xl sm:text-5xl">{d.title}</h1><p className="mt-1 text-lg">{d.subtitle}</p></div></Picture>
      <CityBand city={d.city}><div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-6 px-4 py-3 sm:px-8"><p><b>{CITIES[d.city].name}</b>{hotel ? `. Staying at ${hotel.name}` : '. No hotel tonight'}</p>{hotel && <Ext className="link decoration-white" href={mapsUrl(`${hotel.name}, ${hotel.address}`, 'transit')}>Hotel directions</Ext>}</div></CityBand>
      <div className="mx-auto max-w-4xl px-4 sm:px-8">
        <Stamps days={days} current={cur} now={now} />
        {d.alert && <p className="border-y border-gold py-3 font-medium">{d.alert}</p>}
        {d.links && <p className="flex flex-wrap gap-x-5">{d.links.map(l => <Ext key={l.url} href={l.url}>{l.label}</Ext>)}</p>}
        <div className="my-5 flex flex-wrap items-end gap-3"><div className="w-52"><Select label="Show" value={cat} onChange={setCat} options={[['', 'Everything'], ...Object.entries(CATS).filter(([k]) => all.some(a => a.cat === k)).map(([k, c]) => [k, c.name] as [string, string])]} /></div>
          <button className="btn btn-main" onClick={() => edit('activities', blank.activities({ date: d.date }), true)}>Add a stop</button><button className="btn" onClick={() => edit('days', d)}>Edit day</button></div>
        <ol>{acts.map(a => <Stop key={a.id} a={a} city={d.city} />)}</ol>
        <DayPhotos date={d.date} />
        <label className="mt-8 block"><span className="font-display text-xl font-semibold">Notes for the day</span><textarea key={d.id + d.notes} rows={4} className="field mt-2" defaultValue={d.notes} placeholder="Anything worth remembering" onBlur={e => e.target.value !== d.notes && store.patch('days', d.id, { notes: e.target.value })} /></label>
        <nav aria-label="Previous and next day" className="mt-8 grid grid-cols-2 gap-3">{prev ? <a className="btn" href={`#/day/${prev.n}`}>Day {prev.n}: {CITIES[prev.city].name}</a> : <span />}{next && <a className="btn" href={`#/day/${next.n}`}>Day {next.n}: {CITIES[next.city].name}</a>}</nav>
      </div>
    </main>
  )
}
export function PrintView() {
  const { days, data, settings } = useApp(), acts = list<Activity>(data.activities)
  return (
    <main className="mx-auto max-w-3xl px-4 py-8"><div className="noprint mb-6 flex flex-wrap items-center gap-3"><button className="btn btn-main" onClick={() => window.print()}>Print or save as PDF</button><a className="link" href="#/days">Back to the itinerary</a></div>
      <h1 className="text-4xl">{settings.heading}</h1><p className="mb-6">{settings.dates}. All times are local.</p>
      {days.map(d => { const h = d.hotel && (data.places[d.hotel] as Place); return (
        <section key={d.id} className="print-day mb-6"><h2 className="border-b border-ink pb-1 text-xl">{longDate(d.date)}: {d.title}</h2>{h && <p className="text-sm">Hotel: {h.name}, {h.address}</p>}{d.alert && <p className="text-sm font-medium">{d.alert}</p>}
          <table className="mt-1 w-full text-left text-[15px]"><tbody>{sortActs(acts.filter(a => a.date === d.date && !a.skipped)).map(a => { const r = a.resId && data.reservations[a.resId]; return <tr key={a.id} className="align-top"><td className="num w-32 py-0.5 pr-3">{a.start ? a.start + (a.end ? '–' + a.end : '') + (a.tz === 'ET' ? ' ET' : '') : a.when}</td><td className="py-0.5">{a.title}{r && ` (${r.status})`}{a.flag && ` · ${a.flag}`}{a.notes && <span className="block text-sm">{a.notes}</span>}</td></tr> })}</tbody></table>
          {d.notes && <p className="mt-1 whitespace-pre-line text-sm">{d.notes}</p>}</section>) })}
    </main>
  )
}
