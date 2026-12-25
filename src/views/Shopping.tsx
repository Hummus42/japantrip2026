import { useState } from 'react'
import { list, useApp } from '../ctx'
import { Empty, Ext, Select, Title } from '../components/ui'
import { blank } from '../components/Editor'
import { CITIES } from '../lib/theme'
import type { CityKey, Shop } from '../lib/types'
import { toUsd, usd, yen } from '../lib/format'
import { shortDate } from '../lib/time'
export default function Shopping() {
  const { data, edit, store, settings } = useApp(), [city, setCity] = useState(''), [left, setLeft] = useState('')
  const all = list<Shop>(data.shopping), rows = all.filter(s => (!city || s.city === city) && (!left || (left === 'left') !== s.bought)).sort((a, b) => a.date.localeCompare(b.date) || a.item.localeCompare(b.item))
  const sum = (k: 'expected' | 'actual') => all.reduce((t, s) => t + (s[k] ?? 0), 0), groups = new Map<string, Shop[]>()
  rows.forEach(s => { const k = s.city + '|' + s.store; groups.set(k, [...(groups.get(k) ?? []), s]) })
  const cities = [...new Set(rows.map(r => r.city))]
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub={<span className="num">{all.filter(s => s.bought).length} of {all.length} bought. Known prices add up to {yen(sum('expected'))} (about {usd(toUsd(sum('expected'), settings.rate))}). Spent so far {yen(sum('actual'))}.</span>} action={<button className="btn btn-main" onClick={() => edit('shopping', blank.shopping(), true)}>Add an item</button>}>Shopping list</Title>
      <div className="mb-6 grid max-w-md grid-cols-2 gap-3"><Select label="City" value={city} onChange={setCity} options={[['', 'Every city'], ...[...new Set(all.map(s => s.city))].map(c => [c, CITIES[c].name] as [string, string])]} /><Select label="Show" value={left} onChange={setLeft} options={[['', 'Everything'], ['left', 'Still to buy'], ['bought', 'Bought']]} /></div>
      {!rows.length && <Empty>Nothing matches. Clear a filter or add an item.</Empty>}
      {cities.map((c: CityKey) => <section key={c} className="mb-10"><h2 className="mb-3 flex items-baseline gap-3 text-3xl" style={{ color: CITIES[c].color }}>{CITIES[c].name}<span aria-hidden className="text-xl">{CITIES[c].jp}</span></h2>
        <div className="grid items-start gap-4 md:grid-cols-2">{[...groups].filter(([k]) => k.startsWith(c + '|')).map(([k, items]) => <div key={k} className="sheet"><h3 className="border-b border-line px-4 py-3 text-xl">{items[0].store || 'Any store'}<span className="block font-body text-sm font-normal">{items[0].location}</span></h3>
          <ul className="divide-y divide-line">{items.map(s => <li key={s.id} className="flex items-start gap-3 px-4 py-3"><input type="checkbox" className="tick mt-0.5" aria-label={`Purchased: ${s.item}`} checked={s.bought} onChange={e => store.patch('shopping', s.id, { bought: e.target.checked })} />
            <div className="min-w-0 flex-1"><p className={`font-medium ${s.bought ? 'line-through opacity-60' : ''}`}>{s.item}</p><p className="num text-sm">{shortDate(s.date)}{s.expected != null && `, expected ${yen(s.expected)}`}{s.actual != null && `, paid ${yen(s.actual)}`}</p>{s.notes && <p className="text-sm [overflow-wrap:anywhere]">{s.notes}</p>}<div className="flex gap-5 text-sm"><Ext href={s.url}>Website</Ext><button className="link" onClick={() => edit('shopping', s)}>Edit</button></div></div>
            {s.photo && <img src={s.photo} alt="" className="size-16 rounded object-cover" />}</li>)}</ul></div>)}</div></section>)}
    </main>
  )
}
