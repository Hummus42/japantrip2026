import { list, useApp } from '../ctx'
import { away, HALAL, nearbyFood } from '../lib/nearby'
import type { Activity, Food } from '../lib/types'
import { mapsUrl } from '../lib/format'
import { Ext } from './ui'

export const HalalTag = ({ v }: { v?: string }) => (v && HALAL[v] ? <span className={`text-sm font-medium ${v === 'no' ? 'text-beni' : v === 'check' || v === 'fish' ? 'text-[#6e5010]' : 'text-pine'}`}>{HALAL[v]}</span> : null)
export function Nearby({ a }: { a: Activity }) {
  const { data, days } = useApp()
  const picks = nearbyFood(a, list<Activity>(data.activities).filter(x => x.date === a.date), data.places, list<Food>(data.food), days.find(d => d.date === a.date))
  if (!picks.length) return null
  return (
    <section aria-label={`Restaurants near ${a.title}`} className="mt-3 border-t border-line pt-3">
      <h4 className="font-medium">Nearby places to eat</h4>
      <ul className="divide-y divide-line">{picks.map(({ food: f, metres, from }) => (
        <li key={f.id} className="py-2.5"><p className="font-medium leading-snug">{f.name}</p><p className="num text-sm">{f.cuisine && `${f.cuisine}. `}{f.approx ? `Near ${from}` : `About ${away(metres)} from ${from}`}</p>
          <p className="flex flex-wrap gap-x-3"><HalalTag v={f.halal} />{f.hours && <span className="num text-sm">{f.hours}</span>}</p>
          {f.notes && <p className="text-sm">{f.notes}</p>}
          <div className="flex gap-x-5 text-sm"><Ext href={mapsUrl(`${f.name}, ${f.address}`, 'walking')}>Walk there</Ext><Ext href={mapsUrl(`${f.name}, ${f.address}`)}>Open in Maps</Ext></div></li>))}</ul>
    </section>
  )
}
