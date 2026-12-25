import { describe, expect, it } from 'vitest'
import sample from '../src/data/sample-trip.json'
import { fromBackup, Store, toBackup, type Op, type Remote } from '../src/lib/store'
import { countdown, currentDay, endOf, jstClock, phase, sortActs, startOf } from '../src/lib/time'
import { both, clock, safeUrl } from '../src/lib/format'
import { englishLabels } from '../src/lib/english-map'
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
  it('reports when the browser refuses to save', async () => { const s = new Store('k', null, { getItem: () => null, setItem: () => { throw Error('full') }, removeItem() {} }); await s.open(sample as any); expect(s.storageFailed).toBe(true) })
})
describe('map', () => {
  it('asks for English names and leaves road numbers alone', () => {
    const out = englishLabels({ version: 8, sources: {}, layers: [{ id: 'city', type: 'symbol', source: 'a', layout: { 'text-field': ['get', 'name:nonlatin'] } }, { id: 'road', type: 'symbol', source: 'a', layout: { 'text-field': ['get', 'ref'] } }, { id: 'land', type: 'fill', source: 'a' }] } as any)
    expect(JSON.stringify(out.layers[0])).toContain('name:en'); expect(JSON.stringify(out.layers[0])).not.toContain('nonlatin'); expect(JSON.stringify(out.layers[1])).toContain('ref'); expect(out.layers[2]).toEqual({ id: 'land', type: 'fill', source: 'a' })
  })
})
