import { useState } from 'react'
import { useApp, list } from '../ctx'
import { CATS, CITIES } from '../lib/theme'
import { STATUSES, type Coll, type Item, type Place, type Reservation } from '../lib/types'
import { clock, num, uid } from '../lib/format'
import { HALAL } from '../lib/nearby'
import { Dialog } from './ui'

type F = [name: string, label: string, type: 'text' | 'area' | 'date' | 'time' | 'num' | 'url' | 'check' | 'select' | 'photo', opts?: [string, string][]]
const cities = Object.entries(CITIES).map(([k, c]) => [k, c.name] as [string, string])
const same = (xs: readonly string[]) => xs.map(x => [x, x] as [string, string])
export const EXPENSE_CATS = ['Flights', 'Hotels', 'Transportation', 'Experiences', 'Food', 'Shopping', 'Other expenses']
export const LISTS: [string, string][] = [['confirm', 'To confirm'], ['predeparture', 'Before departure'], ['packing', 'Packing']]
export const NAMES: Record<string, string> = { activities: 'stop', reservations: 'reservation', shopping: 'item', expenses: 'expense', checks: 'checklist item', food: 'restaurant', notes: 'note', days: 'day', settings: 'trip settings', places: 'place' }

export const blank: Record<string, (o?: object) => Item> = {
  activities: o => ({ id: uid(), date: '', start: '', end: '', tz: 'JST', title: '', cat: 'sight', desc: '', notes: '', done: false, skipped: false, order: 500, ...o }),
  reservations: o => ({ id: uid(), name: '', type: 'Attraction', date: '', time: '', city: 'tokyo', travelers: 2, status: 'Not booked', ppJpy: null, totalJpy: null, totalUsd: null, payment: 'Unknown', cancel: '', deadline: '', ref: '', url: '', notes: '', ...o }),
  shopping: o => ({ id: uid(), item: '', store: '', location: '', city: 'tokyo', date: '', expected: null, actual: null, bought: false, url: '', photo: '', notes: '', ...o }),
  expenses: o => ({ id: uid(), label: '', cat: 'Other expenses', planned: null, actual: null, cur: 'JPY', date: '', notes: '', ...o }),
  checks: o => ({ id: uid(), list: 'packing', text: '', done: false, ...o }),
  food: o => ({ id: uid(), name: '', city: 'tokyo', cuisine: '', address: '', url: '', notes: '', visited: false, ...o }),
  notes: o => ({ id: uid(), title: '', text: '', ...o }),
}

async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}

export function Editor({ coll, item, isNew, onClose }: { coll: Coll; item: Item; isNew: boolean; onClose: () => void }) {
  const { store, data, days, say } = useApp()
  const [v, setV] = useState<Item>(item)
  const [err, setErr] = useState('')
  const places: [string, string][] = [['', 'None'], ...list<Place>(data.places).sort((a, b) => a.name.localeCompare(b.name)).map(p => [p.id, p.name] as [string, string])]
  const FIELDS: Partial<Record<Coll, F[]>> = {
    activities: [['title', 'Activity', 'text'], ['date', 'Day', 'select', days.map(d => [d.date, `Day ${d.n}: ${d.title}`])], ['start', 'Start', 'time'], ['end', 'End', 'time'], ['when', 'Or a loose time, such as Evening', 'text'],
      ['cat', 'Category', 'select', Object.entries(CATS).map(([k, c]) => [k, c.name])], ['tz', 'Time zone', 'select', [['JST', 'Japan time'], ['ET', 'US Eastern time']]],
      ['desc', 'Description', 'area'], ['place', 'Saved place', 'select', places], ['address', 'Different address', 'text'], ['resId', 'Linked reservation', 'select', [['', 'None'], ...list<Reservation>(data.reservations).map(r => [r.id, r.name] as [string, string])]],
      ['transport', 'Transport', 'select', [['', 'None'], ['walk', 'Walk'], ['transit', 'Local transit'], ['train', 'Train'], ['bus', 'Bus'], ['taxi', 'Taxi'], ['flight', 'Flight']]], ['cost', 'Cost', 'num'], ['costCur', 'Currency', 'select', [['JPY', 'JPY'], ['USD', 'USD']]],
      ['url', 'Website', 'url'], ['flag', 'Needs confirming', 'text'], ['notes', 'Personal notes', 'area'], ['skipped', 'Skip this stop', 'check']],
    reservations: [['name', 'Reservation', 'text'], ['type', 'Type', 'select', same(['Flight', 'Hotel', 'Train', 'Bus', 'Attraction', 'Experience', 'Restaurant', 'Other'])], ['status', 'Booking status', 'select', same(STATUSES)], ['date', 'Date', 'date'], ['time', 'Time', 'time'],
      ['city', 'City', 'select', cities], ['travelers', 'Travelers', 'num'], ['ppJpy', 'Price per person (JPY)', 'num'], ['totalJpy', 'Total price (JPY)', 'num'], ['totalUsd', 'Total in USD, if known', 'num'], ['payment', 'Payment', 'select', same(['Unknown', 'Unpaid', 'Deposit paid', 'Paid', 'Pay on arrival', 'Refunded'])],
      ['deadline', 'Reserve by', 'date'], ['ref', 'Confirmation reference', 'text'], ['cancel', 'Cancellation policy', 'area'], ['place', 'Saved place', 'select', places], ['address', 'Different address', 'text'], ['url', 'Website', 'url'], ['notes', 'Notes', 'area']],
    shopping: [['item', 'Item', 'text'], ['store', 'Store', 'text'], ['location', 'Location', 'text'], ['city', 'City', 'select', cities], ['date', 'Shopping date', 'date'], ['expected', 'Expected price (JPY)', 'num'], ['actual', 'Actual price (JPY)', 'num'], ['photo', 'Product photo', 'photo'], ['url', 'Website', 'url'], ['notes', 'Notes', 'area'], ['bought', 'Purchased', 'check']],
    expenses: [['label', 'Expense', 'text'], ['cat', 'Category', 'select', same(EXPENSE_CATS)], ['cur', 'Currency', 'select', [['JPY', 'JPY'], ['USD', 'USD']]], ['planned', 'Planned', 'num'], ['actual', 'Actual', 'num'], ['date', 'Date', 'date'], ['notes', 'Notes', 'area']],
    checks: [['text', 'Item', 'text'], ['list', 'List', 'select', LISTS], ['due', 'Needed by', 'date']],
    food: [['name', 'Restaurant', 'text'], ['city', 'City', 'select', cities], ['cuisine', 'Cuisine', 'text'], ['halal', 'Halal', 'select', [['', 'Not set'], ...Object.entries(HALAL)]], ['hours', 'Opening hours', 'text'], ['rating', 'Rating and where it is from', 'text'], ['omakase', 'Omakase sushi', 'check'], ['address', 'Address', 'text'], ['lat', 'Latitude, for the map', 'num'], ['lng', 'Longitude, for the map', 'num'], ['approx', 'Position is approximate, keep it off the map', 'check'], ['url', 'Website', 'url'], ['notes', 'Notes', 'area'], ['visited', 'Visited', 'check']],
    notes: [['title', 'Title', 'text'], ['text', 'Note', 'area']],
    days: [['title', 'Title', 'text'], ['subtitle', 'Subtitle', 'text'], ['alert', 'Reminder', 'area'], ['notes', 'Day notes', 'area']],
    settings: [['heading', 'Heading', 'text'], ['rate', 'Yen per US dollar', 'num'], ['rateNote', 'Where the rate is from', 'text']],
  }
  const fields = FIELDS[coll]!, first = fields[0][0]
  const set = (k: string, x: unknown) => setV(o => ({ ...o, [k]: x }))
  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!String(v[first] ?? '').trim()) return setErr(`Add a name in "${fields[0][1]}" first.`)
    const out = { ...v }
    for (const [k, l, t] of fields) if (t === 'num') { const n = num(v[k]); if (v[k] !== '' && v[k] != null && n == null) return setErr(`"${l}" must be a number.`); if (n != null && n < 0 && k !== 'lat' && k !== 'lng') return setErr(`"${l}" cannot be negative.`); out[k] = n }
    // A plain field rather than the phone's time picker, which shows AM and PM on US phones.
    for (const [k, l, t] of fields) if (t === 'time' && v[k]) { const c = clock(v[k]); if (!c) return setErr(`"${l}" must be a 24-hour time, such as 18:30.`); out[k] = c }
    if (coll === 'settings' && !(out.rate > 0)) return setErr('The exchange rate must be above zero.')
    if (coll === 'activities' && !out.date) return setErr('Choose a day.')
    store.put(coll, out); onClose(); say(isNew ? 'Added' : 'Saved', isNew ? () => store.remove(coll, out.id) : () => store.put(coll, item))
  }
  const half = new Set(['date', 'time', 'num', 'select'])
  return (
    <Dialog open onClose={onClose} title={`${isNew ? 'Add' : 'Edit'} ${NAMES[coll]}`}>
      <form onSubmit={save} noValidate>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {fields.map(([k, label, type, opts]) => {
            const id = 'f-' + k, val = v[k] ?? ''
            if (type === 'check') return <label key={k} className="col-span-2 flex min-h-11 items-center gap-3"><input id={id} type="checkbox" className="tick" checked={!!v[k]} onChange={e => set(k, e.target.checked)} />{label}</label>
            return (
              <div key={k} className={half.has(type) && k !== 'halal' && k !== 'place' && k !== 'resId' && !(coll === 'activities' && k === 'date') ? 'col-span-1' : 'col-span-2'}>
                <label htmlFor={id} className="text-sm">{label}</label>
                {type === 'area' ? <textarea id={id} rows={3} className="field mt-1" value={val} onChange={e => set(k, e.target.value)} />
                  : type === 'select' ? <select id={id} className="field mt-1" value={val} onChange={e => set(k, e.target.value)}>{opts!.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
                  : type === 'photo' ? <div className="mt-1 flex items-center gap-3">{val && <img src={val} alt="" className="size-16 rounded object-cover" />}<input id={id} type="file" accept="image/*" className="field" onChange={async e => { const f = e.target.files?.[0]; if (f) try { set(k, await shrink(f)) } catch { setErr('That image could not be read. Try a JPEG or PNG.') } }} />{val && <button type="button" className="btn" onClick={() => set(k, '')}>Clear</button>}</div>
                  : <input id={id} className="field mt-1" type={type === 'num' || type === 'time' ? 'text' : type} inputMode={type === 'num' ? 'decimal' : undefined} placeholder={type === 'time' ? '18:30' : undefined} value={val} onChange={e => set(k, e.target.value)} />}
              </div>
            )
          })}
        </div>
        {err && <p role="alert" className="mt-4 font-medium text-beni">{err}</p>}
        <div className="sticky bottom-0 mt-5 flex flex-wrap gap-2 bg-paper py-3">
          <button className="btn btn-main flex-1">Save</button><button type="button" className="btn" onClick={onClose}>Cancel</button>
          {!isNew && coll !== 'days' && coll !== 'settings' && <button type="button" className="btn border-beni text-beni" onClick={() => { store.remove(coll, item.id); onClose(); say('Deleted', () => store.put(coll, item)) }}>Delete</button>}
        </div>
      </form>
    </Dialog>
  )
}
