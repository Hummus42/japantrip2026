import { list, placeOf, queryOf, reservationOf, useApp } from '../ctx'
import { CATS } from '../lib/theme'
import type { Activity, CityKey } from '../lib/types'
import { mapsUrl, toUsd, usd, yen } from '../lib/format'
import { endOf, startOf } from '../lib/time'
import { PHOTOS } from '../lib/photos'
import { foundCount, Hidden } from './Hidden'
import { Nearby } from './Nearby'
import { AddPhotos, StopPhotos } from './Snaps'
import { Tickets } from './Tickets'
import { Badge, Cat, Ext, Picture } from './ui'

const MODE: Record<string, string> = { walk: 'On foot', transit: 'Local transit', train: 'By train', bus: 'By bus', taxi: 'By taxi', flight: 'Flight' }
export function Time({ a }: { a: Activity }) {
  if (!a.start) return <span className="text-sm">{a.when || 'Any time'}</span>
  return <span className="num block leading-tight"><b className="font-display text-lg font-semibold">{a.start}</b>{a.end && <span className="block text-sm text-ink/70">to {a.end}</span>}{a.tz === 'ET' && <span className="block text-[13px] font-medium text-beni">US Eastern</span>}</span>
}
export function Stop({ a, city }: { a: Activity; city: CityKey }) {
  const { data, store, edit, settings, now, say } = useApp()
  const res = reservationOf(data, a), place = placeOf(data, a), q = queryOf(data, a), photo = a.photo && PHOTOS[a.photo]
  const big = !['travel', 'rest'].includes(a.cat) && (!!a.photo || !!a.desc) || !!photo
  const s = startOf(a), e = endOf(a), live = s != null && now >= s && now < (e ?? s + 18e5)
  const cost = a.cost != null ? (a.costCur === 'USD' ? usd(a.cost) : `${yen(a.cost)} (about ${usd(toUsd(a.cost, settings.rate))})`) : null
  return (
    <li id={'stop-' + a.id} className={`relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 pb-5 ${a.skipped ? 'opacity-60' : ''}`}>
      <div className="pt-3 text-right"><Time a={a} /></div>
      <span aria-hidden className="absolute bottom-0 left-[4.75rem] top-0 w-px bg-line" /><i aria-hidden className="absolute left-[calc(4.75rem-5px)] top-[1.35rem] size-[11px] rounded-full ring-4 ring-paper" style={{ background: CATS[a.cat]?.color }} />
      <article className={`ml-2 min-w-0 ${big ? 'sheet overflow-hidden' : 'pt-1.5'} ${live ? 'ring-2 ring-beni' : ''}`}>
        {photo && <Picture id={a.photo} city={city} className="aspect-[16/9]">{photo.caption && <p className="absolute bottom-0 left-0 bg-black/65 px-3 py-1 text-sm text-white">{photo.caption}</p>}<Hidden spot={'photo:' + a.photo} side={a.order % 20 ? 'left' : 'right'} /></Picture>}
        <div className={big ? 'p-4' : ''}>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3"><Cat c={a.cat} />{live && <b className="text-sm text-beni">Happening now</b>}{a.optional && <span className="text-sm">Optional</span>}{a.priority && <span className="text-sm font-medium text-pine">Must do</span>}</div>
              <h3 className={`${big ? 'text-xl' : 'text-lg'} ${a.skipped ? 'line-through' : ''}`}>{a.title}</h3>
            </div>
            <input type="checkbox" className="tick mt-1" aria-label={`Completed: ${a.title}`} checked={a.done} onChange={ev => store.patch('activities', a.id, { done: ev.target.checked })} />
          </div>
          {a.desc && <p className="mt-1 text-ink/85">{a.desc}</p>}
          {(res || a.flag || a.skipped) && <div className="mt-2 flex flex-wrap items-center gap-2">{a.skipped && <span className="badge border-ink/40">Skipped</span>}{res && <a href="#/bookings"><Badge s={res.status} /></a>}{a.flag && <span className="badge whitespace-normal border-gold text-[#6e5010]">{a.flag}</span>}</div>}
          {res && <div className="mt-1"><Tickets r={res} /></div>}
          {a.notes && <p className="mt-2 whitespace-pre-line border-t border-line pt-2">{a.notes}</p>}
          <Nearby a={a} />
          <StopPhotos a={a} />
          {a.transport === 'train' && res && foundCount(data.settings) > 0 && <a className="btn mt-2" href="#/battle">Pokémon battle for the ride</a>}
          <div className="float-right mt-1"><AddPhotos date={a.date} act={a.id} /></div>
          <details className="mt-1"><summary className="link list-none text-sm">Details and directions</summary>
            <dl className="clear-both grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 pb-1">
              {q && <><dt className="text-ink/70">Address</dt><dd>{a.address || place?.address}</dd></>}
              {a.transport && <><dt className="text-ink/70">Transport</dt><dd>{MODE[a.transport] ?? a.transport}</dd></>}
              <dt className="text-ink/70">Cost</dt><dd>{cost ? <>{cost}{a.costNote && `. ${a.costNote}`}</> : 'Not added yet'}</dd>
              {place?.phone && <><dt className="text-ink/70">Phone</dt><dd><a className="underline" href={`tel:${place.phone.replace(/\s/g, '')}`}>{place.phone}</a></dd></>}
            </dl>
            <div className="flex flex-wrap gap-x-5">
              {q && <><Ext href={mapsUrl(q, 'transit')}>Transit directions</Ext><Ext href={mapsUrl(q, 'walking')}>Walking directions</Ext></>}
              <Ext href={a.url || res?.url}>Website</Ext>
              <button className="link" onClick={() => edit('activities', a)}>Edit or move</button>
              <button className="link" onClick={() => { store.patch('activities', a.id, { skipped: !a.skipped }); say(a.skipped ? 'Back on the plan' : 'Skipped', () => store.patch('activities', a.id, { skipped: a.skipped })) }}>{a.skipped ? 'Put back' : 'Skip'}</button>
            </div>
          </details>
        </div>
      </article>
    </li>
  )
}
export const actsOn = (acts: ReturnType<typeof list<Activity>>, date: string) => acts.filter(a => a.date === date)
