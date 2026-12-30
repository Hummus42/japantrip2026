import { useSyncExternalStore } from 'react'
import { COLLECTIONS, type Backup, type Coll, type Item } from './types'

export type Data = Record<Coll, Record<string, Item>>
export type Op = { coll: Coll; id: string; data: Item | null }
/** A shared backend. Every write is one row, so two phones editing different things never collide. */
export interface Remote { pull(only?: Coll): Promise<Op[]>; push(ops: Op[]): Promise<void>; subscribe(onOp: (op: Op) => void): () => void }
export type Sync = 'device' | 'synced' | 'saving' | 'offline' | 'error'

export const emptyData = (): Data => Object.fromEntries(COLLECTIONS.map(c => [c, {}])) as Data
const key = (o: { coll: string; id: string }) => `${o.coll}/${o.id}`

export function applyOps(data: Data, ops: Op[]): Data {
  const next = { ...data }
  const copied = new Set<Coll>()
  for (const { coll, id, data: d } of ops) {
    if (!COLLECTIONS.includes(coll)) continue
    if (!copied.has(coll)) { next[coll] = { ...next[coll] }; copied.add(coll) }
    // A battle only ever grows, so an echo of an earlier moment must not undo a newer move.
    if (d && coll === 'games' && ((next.games[id] as any)?.acts?.length ?? 0) > ((d as any).acts?.length ?? 0)) continue
    if (d) next[coll][id] = d
    else delete next[coll][id]
  }
  return next
}
export function toBackup(data: Data, now = new Date()): Backup {
  return { app: 'winter-escape', version: 1, exportedAt: now.toISOString(), collections: Object.fromEntries(COLLECTIONS.map(c => [c, Object.values(data[c])])) as Backup['collections'] }
}
export function fromBackup(raw: unknown): Data {
  const b = raw as Backup
  if (!b || b.app !== 'winter-escape' || b.version !== 1 || typeof b.collections !== 'object') throw new Error('This is not a Winter Escape backup file.')
  const out = emptyData()
  for (const c of COLLECTIONS) {
    const list = b.collections[c] ?? []
    if (!Array.isArray(list)) throw new Error(`The backup is damaged: "${c}" is not a list.`)
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || !item.id) throw new Error(`The backup is damaged: an entry in "${c}" has no id.`)
      out[c][item.id] = item
    }
  }
  if (!out.settings.trip || !Object.keys(out.days).length) throw new Error('The backup has no trip days.')
  return out
}

export class Store {
  data = emptyData()
  sync: Sync = 'device'
  pending: Op[] = []
  storageFailed = false
  private subs = new Set<() => void>()
  private snap = { data: this.data, sync: this.sync, pending: 0, storageFailed: false }
  private flushing = false
  private edits = 0
  private stop?: () => void
  private timer?: ReturnType<typeof setTimeout>
  constructor(private cacheKey: string, private remote: Remote | null = null, private storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage) {}

  subscribe = (f: () => void) => (this.subs.add(f), () => { this.subs.delete(f) })
  snapshot = () => this.snap
  private emit() {
    this.snap = { data: this.data, sync: this.sync, pending: this.pending.length, storageFailed: this.storageFailed }
    this.subs.forEach(f => f())
  }
  private persist() {
    try { this.storage.setItem(this.cacheKey, JSON.stringify({ data: this.data, pending: this.pending })); this.storageFailed = false }
    catch { this.storageFailed = true }
  }
  /** Shows the saved copy at once, then refreshes from the shared database. */
  async open(seed?: Backup | null) {
    let had = false
    try {
      const raw = this.storage.getItem(this.cacheKey)
      if (raw) { const c = JSON.parse(raw); this.data = { ...emptyData(), ...c.data }; this.pending = c.pending ?? []; had = true }
    } catch { this.storageFailed = true }
    if (!had && seed) { this.data = fromBackup(seed); this.persist() }
    this.emit()
    if (this.remote) {
      this.stop = this.remote.subscribe(op => {
        if (this.pending.some(p => key(p) === key(op))) return // our newer edit is on its way
        this.data = applyOps(this.data, [op]); this.persist(); this.emit()
      })
      await this.refresh()
    }
  }
  close() { this.stop?.(); clearTimeout(this.timer) }
  async refresh() {
    if (!this.remote) return
    await this.flush()
    try {
      const before = this.edits, rows = await this.remote.pull()
      if (before !== this.edits) return void this.refresh() // something was edited meanwhile, so this copy is already old
      this.data = applyOps(applyOps(emptyData(), rows), this.pending)
      this.persist()
      if (!this.pending.length) this.sync = 'synced'
    } catch { this.sync = navigator.onLine === false ? 'offline' : 'error' }
    this.emit()
  }
  /** A light refresh of one kind of item, for when the live connection may have missed something. */
  async catchUp(coll: Coll) {
    if (!this.remote) return
    await this.flush()
    try {
      const before = this.edits, rows = await this.remote.pull(coll)
      if (before !== this.edits || this.pending.length) return
      const next = applyOps(this.data, rows)
      if (JSON.stringify(next[coll]) !== JSON.stringify(this.data[coll])) { this.data = next; this.persist(); this.emit() }
      if (this.sync !== 'synced') { this.sync = 'synced'; this.emit() }
    } catch { this.sync = navigator.onLine === false ? 'offline' : 'error'; this.emit() }
  }
  commit(ops: Op[]) {
    this.edits++
    this.data = applyOps(this.data, ops)
    if (this.remote) {
      const latest = new Map(this.pending.map(o => [key(o), o]))
      ops.forEach(o => { latest.delete(key(o)); latest.set(key(o), o) })
      this.pending = [...latest.values()]
      this.sync = 'saving'
    }
    this.persist(); this.emit()
    if (this.remote) void this.flush()
  }
  put(coll: Coll, item: Item) { this.commit([{ coll, id: item.id, data: item }]) }
  patch(coll: Coll, id: string, change: Partial<Item>) { const cur = this.data[coll][id]; if (cur) this.put(coll, { ...cur, ...change, id }) }
  remove(coll: Coll, id: string) { this.commit([{ coll, id, data: null }]) }
  replaceAll(next: Data) {
    const ops: Op[] = []
    for (const c of COLLECTIONS) {
      // A backup holds no picture files, so importing one never removes photos.
      if (c !== 'photos' && c !== 'games' && c !== 'quest') for (const id of Object.keys(this.data[c])) if (!next[c][id]) ops.push({ coll: c, id, data: null })
      for (const [id, d] of Object.entries(next[c])) ops.push({ coll: c, id, data: d })
    }
    this.commit(ops)
  }
  private async flush() {
    if (!this.remote || this.flushing || !this.pending.length) return
    this.flushing = true
    clearTimeout(this.timer)
    try {
      while (this.pending.length) {
        const batch = this.pending.slice(0, 200)
        await this.remote.push(batch)
        const sent = new Set(batch) // an item edited again meanwhile is a new object and stays queued
        this.pending = this.pending.filter(o => !sent.has(o))
        this.persist()
      }
      this.sync = 'synced'
    } catch {
      this.sync = navigator.onLine === false ? 'offline' : 'error'
      this.timer = setTimeout(() => void this.flush(), 15000)
    } finally { this.flushing = false; this.emit() }
  }
  wipe() { this.close(); this.pending = []; this.data = emptyData(); try { this.storage.removeItem(this.cacheKey) } catch { /* storage blocked */ } this.emit() }
}
export const useStore = (s: Store) => useSyncExternalStore(s.subscribe, s.snapshot)
