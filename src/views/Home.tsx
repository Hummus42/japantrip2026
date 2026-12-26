import { useEffect, useRef } from 'react'
import { list, queryOf, useApp } from '../ctx'
import { Badge, Ext, Picture, Tate } from '../components/ui'
import { Stop } from '../components/Stop'
import { CITIES } from '../lib/theme'
import type { Activity, Check, Day, Place, Reservation } from '../lib/types'
import { countdown, currentDay, instant, jstClock, jstDate, longDate, phase, shortDate, sortActs, startOf } from '../lib/time'
import { mapsUrl } from '../lib/format'

export function Stamps({ days, current, now }: { days: Day[]; current: Day | null; now: number }) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => { const n = nav.current!, el = n.querySelector<HTMLElement>('[aria-current]'); if (el) n.scrollLeft = el.offsetLeft - n.offsetLeft - n.clientWidth / 2 + 34 }, [current?.id])
  return (
    <nav ref={nav} aria-label="Days" className="noscroll -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 py-3">
      {days.map(d => {
        const past = instant(d.date, '23:59', d.n === 1 ? 'ET' : 'JST') < now && d.id !== current?.id, on = d.id === current?.id
        return <a key={d.id} href={`#/day/${d.n}`} data-past={past} aria-current={on ? 'date' : undefined} aria-label={`Day ${d.n}, ${longDate(d.date)}, ${CITIES[d.city].name}`}
          className={`stamp ${on ? 'ring-3 ring-gold ring-offset-2 ring-offset-paper' : ''}`} style={{ color: CITIES[d.city].color }}><b>{CITIES[d.city].jp}</b><span className="num">{+d.date.slice(5, 7)}/{+d.date.slice(8)}</span></a>
      })}
    </nav>
  )
}
export const upcoming = (rs: Reservation[], now: number) => rs.filter(r => r.date && !['Completed', 'Cancelled'].includes(r.status) && instant(r.date, r.time || '23:59', r.tz) >= now).sort((a, b) => instant(a.date, a.time, a.tz) - instant(b.date, b.time, b.tz))

export default function Home() {
  const { data, settings, days, now } = useApp()
  const ph = phase(settings, now), cur = currentDay(days, settings, now), day = cur ?? (ph === 'after' ? days[days.length - 1] : days[0])
  const acts = list<Activity>(data.activities), today = sortActs(acts.filter(a => a.date === day.date))
  const rs = list<Reservation>(data.reservations), next = upcoming(rs, now), pending = next.filter(r => ['Not booked', 'Awaiting confirmation'].includes(r.status))
  const confirm = list<Check>(data.checks).filter(c => c.list === 'confirm' && !c.done)
  const ride = acts.filter(a => a.transport && !a.done && !a.skipped && (startOf(a) ?? 0) > now).sort((a, b) => startOf(a)! - startOf(b)!)[0]
  const hotel = day.hotel ? (data.places[day.hotel] as Place) : null, c = CITIES[day.city]
  const t = countdown(Date.parse(settings.departure), now)
  const live = acts.filter(a => !a.skipped), done = live.filter(a => a.done).length
  const daysDone = ph === 'after' ? days.length : cur && ph === 'during' ? cur.n : 0
  return (
    <>
      <Picture id={day.photo} city={day.city} eager className="flex min-h-[min(78svh,680px)] items-end text-white">
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/20" />
        <Tate text={`冬の旅 ${c.jp}`} className="right-5 top-6 text-3xl sm:right-10 sm:text-5xl" />
        <div className="rise relative mx-auto w-full max-w-6xl px-4 pb-8 sm:px-8">
          <h1 className="text-[clamp(2.5rem,9vw,4.75rem)]">{settings.heading}</h1>
          <p className="mt-2 text-lg">{settings.dates}</p>
          <div className="mt-6 flex flex-wrap items-end gap-x-10 gap-y-4">
            {ph === 'before' ? (
              <div role="timer" aria-label="Countdown to departure"><p className="mb-1">Until take-off</p><div className="num flex gap-5">
                {([[t.d, 'days'], [t.h, 'hours'], [t.m, 'min'], [t.s, 'sec']] as const).map(([v, l]) => <span key={l}><b className="block font-display text-4xl font-semibold leading-none sm:text-5xl">{String(v).padStart(2, '0')}</b><small className="text-sm">{l}</small></span>)}</div></div>
            ) : ph === 'during' ? <div><p>Day {day.n} of {days.length}, {longDate(day.date)}</p><p className="font-display text-3xl font-semibold sm:text-4xl">{day.title}</p></div>
              : <p className="font-display text-3xl font-semibold">Welcome home</p>}
            <div><p>Japan time now</p><p className="num font-display text-3xl font-semibold leading-none sm:text-4xl">{jstClock(now)}</p><p className="mt-1 text-sm">{shortDate(jstDate(now))}</p></div>
          </div>
        </div>
      </Picture>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
        <div className="flex items-baseline justify-between gap-4"><h2 className="text-2xl">Stamp book</h2><p className="num text-sm">{daysDone} of {days.length} days, {done} of {live.length} stops done</p></div>
        <div className="mt-2 h-1 bg-line"><div className="h-full bg-beni" style={{ width: `${(daysDone / days.length) * 100}%` }} role="progressbar" aria-label="Trip progress" aria-valuenow={daysDone} aria-valuemin={0} aria-valuemax={days.length} /></div>
        <Stamps days={days} current={cur} now={now} />
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="min-w-0">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p>{cur ? 'Today' : ph === 'before' ? 'First up' : 'Last day'}, {longDate(day.date)}</p><h2 className="text-3xl">{day.title}</h2></div><a className="btn" href={`#/day/${day.n}`}>Open the day</a></div>
            {day.alert && <p className="mb-5 border-y border-gold py-3 font-medium">{day.alert}</p>}
            <ol>{today.map(a => <Stop key={a.id} a={a} city={day.city} />)}</ol>
          </section>
          <aside className="space-y-8">
            <section><h2 className="mb-2 text-2xl">Next departure</h2>{ride ? <div className="sheet p-4"><p className="num"><b className="font-display text-3xl font-semibold">{ride.start}</b> <span className="text-sm">{shortDate(ride.date)}{ride.tz === 'ET' ? ', US Eastern' : ''}</span></p><p className="font-medium">{ride.title}</p>{ride.flag && <p className="text-sm text-[#6e5010]">{ride.flag}</p>}<Ext href={queryOf(data, ride) ? mapsUrl(queryOf(data, ride), 'transit') : ''}>Directions</Ext></div> : <p>No more departures.</p>}</section>
            <section><h2 className="mb-2 text-2xl">{cur && ph === 'during' ? 'Tonight’s hotel' : 'Hotel'}</h2>{hotel ? <div className="sheet p-4"><p className="font-medium">{hotel.name}</p><p className="text-sm">{hotel.address}</p><Ext href={mapsUrl(`${hotel.name}, ${hotel.address}`, 'transit')}>Directions to the hotel</Ext></div> : <p>In the air tonight.</p>}</section>
            <section><h2 className="mb-1 text-2xl">Still to book</h2><p className="mb-2 text-sm">{pending.length} open, soonest first</p><ul className="sheet divide-y divide-line">{pending.slice(0, 10).map(r => <Row key={r.id} r={r} />)}</ul><a className="link" href="#/bookings/todo">See all open bookings</a></section>
            <section><h2 className="mb-2 text-2xl">Coming up</h2><ul className="sheet divide-y divide-line">{next.filter(r => !pending.includes(r)).slice(0, 4).map(r => <Row key={r.id} r={r} />)}</ul></section>
            {confirm.length > 0 && <a href="#/lists" className="block border-y border-line py-3">{confirm.length} opening hours and details still to confirm</a>}
            <nav aria-label="Quick links" className="grid grid-cols-2 gap-2">{[['map', 'Map'], ['hotels', 'Hotels'], ['bookings', 'Reservations'], ['shop', 'Shopping']].map(([h, l]) => <a key={h} className="btn" href={'#/' + h}>{l}</a>)}</nav>
          </aside>
        </div>
      </div>
    </>
  )
}
const Row = ({ r }: { r: Reservation }) => <li className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="min-w-0"><span className="block font-medium leading-snug">{r.name}</span><span className="num text-sm">{shortDate(r.date)} {r.time}{r.deadline && r.status === 'Not booked' && `. Book by ${shortDate(r.deadline)}`}</span></span><Badge s={r.status} /></li>
