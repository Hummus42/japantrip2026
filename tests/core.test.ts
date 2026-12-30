import { describe, expect, it } from 'vitest'
import sample from '../src/data/sample-trip.json'
import { fromBackup, Store, toBackup, type Op, type Remote } from '../src/lib/store'
import { countdown, currentDay, endOf, jstClock, phase, sortActs, startOf } from '../src/lib/time'
import { both, clock, safeUrl } from '../src/lib/format'
import { englishLabels } from '../src/lib/english-map'
import { away, metres, nearbyFood } from '../src/lib/nearby'
import { MONS, peekY, standY } from '../src/lib/hidden'
import photos from '../src/data/photos.json'
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const data = fromBackup(sample), S = data.settings.trip as any, days = Object.values(data.days).sort((a, b) => a.n - b.n) as any, A = data.activities as any
/** An in-memory shared database that can be switched off. */
function fakeRemote() {
  const rows = new Map<string, Op>(), subs = new Set<(o: Op) => void>(), ctl = { down: false }
  const remote = (): Remote => ({ async pull() { if (ctl.down) throw Error('down'); return [...rows.values()] }, async push(ops) { if (ctl.down) throw Error('down'); ops.forEach(o => { rows.set(o.coll + o.id, o); subs.forEach(f => f(o)) }) }, subscribe(f) { subs.add(f); return () => subs.delete(f) } })
  return { remote, ctl, rows }
}
describe('time', () => {
  it('follows Japan time after take-off and US time before it', () => {
    expect(currentDay(days, S, Date.parse('2030-01-30T12:00:00Z'))).toBeNull()
    // 11:00 in Washington is already the next day in Japan, but we have not left yet.
    expect(currentDay(days, S, Date.parse('2030-02-01T11:00:00-05:00'))?.n).toBe(1)
    expect(currentDay(days, S, Date.parse('2030-02-02T23:59:00+09:00'))?.n).toBe(2)
    expect(currentDay(days, S, Date.parse('2030-02-03T00:00:00+09:00'))?.n).toBe(3)
    expect(phase(S, Date.parse('2030-02-05T00:00:00Z'))).toBe('after')
  })
  it('keeps late events past midnight and converts zones', () => {
    expect(endOf(A.a4)! - startOf(A.a4)!).toBe(3.75 * 36e5)
    expect(startOf(A.a1)).toBe(Date.parse('2030-02-01T17:00:00Z'))
    expect(jstClock(Date.parse('2030-02-01T15:05:00Z'))).toBe('00:05')
  })
  it('sorts by clock and places loose times by order', () => {
    const l = (id: string, start: string, order: number) => ({ ...A.a2, id, start, order })
    expect(sortActs([l('c', '18:00', 30), l('eve', '', 900), l('a', '08:00', 10), l('mid', '', 15)]).map(x => x.id)).toEqual(['a', 'mid', 'c', 'eve'])
  })
  it('counts down and stops at zero', () => { expect(countdown(90061000, 0)).toEqual({ d: 1, h: 1, m: 1, s: 1 }); expect(countdown(0, 5)).toEqual({ d: 0, h: 0, m: 0, s: 0 }) })
})
describe('format', () => {
  it('accepts only 24-hour times', () => { expect(['9:30', '0930', '18.05', '24:00', '6 PM', '12:61'].map(clock)).toEqual(['09:30', '09:30', '18:05', null, null, null]) })
  it('blocks links that are not web links', () => { expect(safeUrl('javascript:alert(1)')).toBeNull(); expect(safeUrl('https://a.jp')).toBe('https://a.jp') })
  it('converts both ways and keeps unknowns unknown', () => { expect(both(150, 'JPY', 150)).toEqual({ jpy: 150, usd: 1 }); expect(both(2, 'USD', 150)).toEqual({ jpy: 300, usd: 2 }); expect(both(null, 'JPY', 150)).toEqual({ jpy: null, usd: null }) })
})
describe('backup', () => {
  it('survives a round trip', () => expect(fromBackup(JSON.parse(JSON.stringify(toBackup(data))))).toEqual(data))
  it('rejects damaged files', () => { expect(() => fromBackup({})).toThrow(); expect(() => fromBackup({ ...sample, collections: { ...sample.collections, days: 'x' } })).toThrow(/damaged/); expect(() => fromBackup({ ...sample, collections: { ...sample.collections, food: [{}] } })).toThrow(/no id/) })
})
describe('store', () => {
  it('persists on the device across a reload', async () => {
    const st = mem(), a = new Store('k', null, st); await a.open(sample as any)
    a.patch('activities', 'a2', { start: '10:30' }); a.remove('activities', 'a3')
    const b = new Store('k', null, st); await b.open(sample as any)
    expect(b.data.activities.a2.start).toBe('10:30'); expect(b.data.activities.a3).toBeUndefined()
  })
  it('syncs between two phones without overwriting each other', async () => {
    const f = fakeRemote(), a = new Store('a', f.remote(), mem()), b = new Store('b', f.remote(), mem())
    await a.open(); a.replaceAll(data); await a.refresh(); await b.open()
    expect(Object.keys(b.data.activities)).toHaveLength(5)
    a.patch('activities', 'a2', { done: true }); b.patch('shopping', 's1', { bought: true }); await a.refresh(); await b.refresh()
    for (const s of [a, b]) { expect(s.data.activities.a2.done).toBe(true); expect(s.data.shopping.s1.bought).toBe(true) }
    a.close(); b.close()
  })
  it('queues edits offline, survives a restart, then sends them', async () => {
    const f = fakeRemote(), st = mem(), a = new Store('a', f.remote(), st); await a.open(); a.replaceAll(data); await a.refresh()
    f.ctl.down = true; a.patch('activities', 'a2', { notes: 'offline edit' }); a.remove('shopping', 's1'); await a.refresh(); expect(a.pending).toHaveLength(2); a.close()
    const again = new Store('a', f.remote(), st); await again.open(); expect(again.data.activities.a2.notes).toBe('offline edit'); expect(again.pending).toHaveLength(2)
    f.ctl.down = false; await again.refresh()
    expect(again.pending).toHaveLength(0); expect(f.rows.get('activitiesa2')!.data!.notes).toBe('offline edit'); expect(f.rows.get('shoppings1')!.data).toBeNull(); again.close()
  })
  it('never lets an old echo or a slow refresh undo a battle move', async () => {
    let late: (v: Op[]) => void = () => {}, echo: (o: Op) => void = () => {}; const half = (n: number) => ({ id: 'g:me', acts: Array(n).fill(0) }) as any
    const s = new Store('g', { pull: only => (only ? new Promise(ok => { late = ok }) : Promise.resolve([])), push: async () => {}, subscribe: f => { echo = f; return () => {} } }, mem()); await s.open(); s.put('games', half(1))
    await new Promise(r => setTimeout(r)); const slow = s.catchUp('games'); await new Promise(r => setTimeout(r)); s.put('games', half(2)); await new Promise(r => setTimeout(r)); late([{ coll: 'games', id: 'g:me', data: half(1) }]); await slow; echo({ coll: 'games', id: 'g:me', data: half(1) }); expect((s.data.games['g:me'] as any).acts).toHaveLength(2)
  })
  it('never drops photos when a backup is imported', async () => {
    const s = new Store('k', null, mem()); await s.open(sample as any); s.put('photos', { id: 'p1', date: '2030-02-02' }); s.replaceAll(data); expect(s.data.photos.p1).toBeTruthy(); expect(Object.keys(s.data.activities)).toHaveLength(5)
  })
  it('reports when the browser refuses to save', async () => { const s = new Store('k', null, { getItem: () => null, setItem: () => { throw Error('full') }, removeItem() {} }); await s.open(sample as any); expect(s.storageFailed).toBe(true) })
})
describe('map', () => {
  it('asks for English names and leaves road numbers alone', () => {
    const out = englishLabels({ version: 8, sources: {}, layers: [{ id: 'city', type: 'symbol', source: 'a', layout: { 'text-field': ['get', 'name:nonlatin'] } }, { id: 'road', type: 'symbol', source: 'a', layout: { 'text-field': ['get', 'ref'] } }, { id: 'land', type: 'fill', source: 'a' }] } as any)
    expect(JSON.stringify(out.layers[0])).toContain('name:en'); expect(JSON.stringify(out.layers[0])).not.toContain('nonlatin'); expect(JSON.stringify(out.layers[1])).toContain('ref'); expect(out.layers[2]).toEqual({ id: 'land', type: 'fill', source: 'a' })
  })
})
describe('nearby food', () => {
  const P: any = { a: { name: 'A', lat: 35, lng: 135 }, b: { name: 'B', lat: 35.01, lng: 135 }, far: { name: 'Far', lat: 36, lng: 136 }, hotel: { name: 'Hotel', lat: 35.05, lng: 135 }, blank: { name: 'Blank', lat: null, lng: null } }
  const stop = (id: string, start: string, o = {}) => ({ ...A.a3, id, start, end: '', cat: 'sight', title: id, ...o }), meal = (start: string, o = {}) => stop('meal', start, { cat: 'food', title: 'Lunch', ...o })
  const food = (id: string, lat: any, o = {}) => ({ id, name: id, city: 'kyoto', cuisine: '', address: '', url: '', notes: '', visited: false, lat, lng: 135, ...o }) as any, day = { hotel: 'hotel' } as any
  const run = (m: any, rest: any[], foods: any[]) => nearbyFood(m, [m, ...rest], P, foods, day).map(p => p.food.id + ':' + p.from)
  it('measures real distances', () => { expect(metres(P.a, P.b)).toBeGreaterThan(1105); expect(metres(P.a, P.b)).toBeLessThan(1120); expect(away(430)).toBe('450 m'); expect(away(1240)).toBe('1.2 km') })
  it('uses the stops before and after, skipping unpinned ones', () => expect(run(meal('12:00'), [stop('x', '09:00', { place: 'a' }), stop('y', '11:00', { place: 'blank' }), stop('z', '14:00', { place: 'b' })], [food('f1', 35.001), food('f2', 35.0105), food('f3', 35.2), food('none', null)])).toEqual(['f2:B', 'f1:A']))
  it('never suggests the city we just left', () => expect(run(meal('12:00'), [stop('x', '08:00', { place: 'a' }), stop('t', '09:00', { transport: 'train' }), stop('y', '14:00', { place: 'b' })], [food('old', 34.995), food('new', 35.011)])).toEqual(['new:B']))
  it('ignores where a train leaves from', () => expect(run(meal('12:00'), [stop('t', '09:00', { place: 'a', transport: 'train' })], [food('f1', 35.001)])).toEqual([]))
  it('counts the hotel at dinner, but not before more travel', () => { expect(run(meal('19:00'), [], [food('f', 35.05)])).toEqual(['f:Hotel']); expect(run(meal('12:00'), [], [food('f', 35.05)])).toEqual([]); expect(run(meal('18:15'), [stop('t', '19:00', { transport: 'train' })], [food('f', 35.05)])).toEqual([]) })
  it('leaves booked meals and breakfast alone, and lists non-halal last', () => { const s = [stop('x', '07:00', { place: 'a' })];  expect(run(meal('08:00', { title: 'Breakfast' }), s, [food('f', 35)])).toEqual([]); expect(run(meal('12:00'), s, [food('no', 35, { halal: 'no' }), food('sushi', 35.001, { halal: 'fish' }), food('yes', 35.005, { halal: 'list' })])).toEqual(['yes:A', 'sushi:A', 'no:A']) })
  it('offers omakase for an unbooked reservation, and nothing once booked', () => {
    const m = meal('19:00', { resId: 'r' }), all = [m, stop('x', '15:00', { place: 'a' })], foods = [food('ramen', 35, { halal: 'list' }), food('omakase', 35.001, { halal: 'fish', omakase: true })], ids = (status: string) => nearbyFood(m, all, P, foods, day, { status } as any).map(p => p.food.id)
    expect(ids('Not booked')).toEqual(['omakase']); for (const s of ['Booked', 'Paid', 'Awaiting confirmation']) expect(ids(s)).toEqual([])
  })
  it('keeps room for sushi and honours places picked by hand', () => {
    const halal = [1, 2, 3, 4, 5, 6].map(n => food('h' + n, 35 + n / 1e4, { halal: 'list' }))
    expect(run(meal('12:00'), [stop('x', '09:00', { place: 'a' })], [...halal, food('fish', 35.01, { halal: 'fish' }), food('far', null, { halal: 'fish', meals: ['meal'] })])).toEqual(['h1:A', 'h2:A', 'h3:A', 'h4:A', 'fish:A', 'far:'])
  })
})
describe('hidden Pokémon', () => {
  it('puts each one in its own spot, on photos that exist', () => {
    expect(new Set(MONS.map(m => m.spot)).size).toBe(MONS.length); expect(new Set(MONS.map(m => m.key)).size).toBe(MONS.length)
    for (const m of MONS) if (m.spot.startsWith('photo:')) expect(Object.keys(photos), m.name).toContain(m.spot.slice(6))
    for (const m of MONS) { expect(peekY(m), m.name).toBeLessThan(56); expect(standY(m), m.name).toBeLessThan(peekY(m)) }
  })
})
