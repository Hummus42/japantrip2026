import { useEffect, useState, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Snap } from './types'
import { uid } from './format'

/** Our own trip photos. Files live in a private bucket; only their details are rows in the trip. */
export interface FileRemote { put(path: string, file: Blob): Promise<void>; get(path: string): Promise<Blob>; del(paths: string[]): Promise<void> }
export const BUCKET = 'trip-photos'
export function supabaseFiles(db: SupabaseClient, tripId: string): FileRemote {
  const bucket = db.storage.from(BUCKET), full = (p: string) => `${tripId}/${p}`
  return {
    async put(path, file) {
      const { error } = await bucket.upload(full(path), file, { contentType: 'image/jpeg', cacheControl: '31536000' })
      // A retry after a lost reply finds the file already there, which is what we wanted.
      if (error && !/exists|duplicate/i.test(error.message)) throw error
    },
    async get(path) { const { data, error } = await bucket.download(full(path)); if (error) throw error; return data },
    async del(paths) { const { error } = await bucket.remove(paths.map(full)); if (error) throw error },
  }
}

const DB = 'winter-escape-photos'
type Queued = { snap: Snap; full: Blob; thumb: Blob }
let opening: Promise<IDBDatabase> | null = null
const db = () => (opening ??= new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('queue') }
  r.onsuccess = () => ok(r.result); r.onerror = () => { opening = null; no(r.error) }
}))
async function idb<T>(name: 'files' | 'queue', mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await db()
  return new Promise((ok, no) => { const t = d.transaction(name, mode), r = act(t.objectStore(name)); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = t.onabort = () => no(t.error) })
}

/** Redrawing also drops the location and camera details stored inside a phone photo. */
export async function shrink(file: Blob, max: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  let src: ImageBitmap | HTMLImageElement, w: number, h: number
  try { src = await createImageBitmap(file); w = src.width; h = src.height }
  catch {
    const url = URL.createObjectURL(file), i = new Image()
    try { i.src = url; await i.decode() } finally { URL.revokeObjectURL(url) }
    src = i; w = i.naturalWidth; h = i.naturalHeight
  }
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  if ('close' in src) src.close()
  const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', quality))
  if (!blob) throw new Error('Could not read the photo')
  return { blob, w: c.width, h: c.height }
}
export const fullPath = (s: Snap) => s.id + '.jpg'
export const thumbPath = (s: Snap) => s.id + '-t.jpg'

export type SnapState = { waiting: Snap[]; reading: number; failed: boolean }
export class Snaps {
  private state: SnapState = { waiting: [], reading: 0, failed: false }
  private subs = new Set<() => void>()
  private urls = new Map<string, Promise<string>>()
  private busy = false
  private timer?: ReturnType<typeof setTimeout>
  private closed = false
  /** With no remote, photos stay on this device. */
  constructor(private remote: FileRemote | null, private saved: (s: Snap) => void) {}
  subscribe = (f: () => void) => (this.subs.add(f), () => { this.subs.delete(f) })
  snapshot = () => this.state
  private set(s: Partial<SnapState>) { this.state = { ...this.state, ...s }; this.subs.forEach(f => f()) }

  async open() {
    try { const q = (await idb<Queued[]>('queue', 'readonly', s => s.getAll())) ?? []; if (q.length) this.set({ waiting: q.map(x => x.snap) }); void this.flush() } catch { /* no storage: uploads still work, only the offline queue does not */ }
  }
  close() { this.closed = true; clearTimeout(this.timer) }

  /** Prepares photos one at a time, since a phone can run out of memory holding several at once. Returns how many could not be read. */
  async add(files: File[], to: { date: string; act: string }) {
    let bad = 0
    // Asks the phone not to clear our saved photos when space runs low.
    void navigator.storage?.persist?.().catch(() => {})
    this.set({ reading: this.state.reading + files.length })
    for (const f of files) {
      try {
        const full = await shrink(f, 2048, 0.82), thumb = await shrink(full.blob, 480, 0.72)
        const snap: Snap = { id: uid(), date: to.date, act: to.act, taken: new Date(f.lastModified || Date.now()).toISOString(), caption: '', w: full.w, h: full.h }
        await idb('queue', 'readwrite', s => { s.put({ snap, full: full.blob, thumb: thumb.blob } satisfies Queued, snap.id) })
        this.set({ waiting: [...this.state.waiting, snap] })
      } catch { bad++ }
      this.set({ reading: this.state.reading - 1 })
      void this.flush()
    }
    return bad
  }
  flush = async () => {
    if (this.busy || this.closed) return
    this.busy = true; clearTimeout(this.timer)
    try {
      while (this.state.waiting.length && !this.closed) {
        const snap = this.state.waiting[0], q = await idb<Queued>('queue', 'readonly', s => s.get(snap.id))
        if (q) {
          if (this.remote) { await this.remote.put(thumbPath(snap), q.thumb); await this.remote.put(fullPath(snap), q.full) }
          else await idb('files', 'readwrite', s => { s.put(q.full, fullPath(snap)) })
          await idb('files', 'readwrite', s => { s.put(q.thumb, thumbPath(snap)) })
          if (this.closed) return
          this.saved(snap)
          await idb('queue', 'readwrite', s => { s.delete(snap.id) })
        }
        this.set({ waiting: this.state.waiting.filter(x => x.id !== snap.id), failed: false })
      }
    } catch { this.set({ failed: true }); this.timer = setTimeout(this.flush, 20000) }
    finally { this.busy = false }
  }
  /** Small pictures are kept on the phone so albums open with no signal. */
  url(path: string): Promise<string> {
    let u = this.urls.get(path)
    if (!u) {
      u = (async () => {
        let blob = await idb<Blob>('files', 'readonly', s => s.get(path)).catch(() => undefined)
        if (!blob) {
          const q = await idb<Queued>('queue', 'readonly', s => s.get(path.replace(/(-t)?\.jpg$/, ''))).catch(() => undefined)
          blob = q && (path.endsWith('-t.jpg') ? q.thumb : q.full)
        }
        if (!blob) {
          if (!this.remote) throw new Error('missing')
          blob = await this.remote.get(path); const keep = blob
          if (path.endsWith('-t.jpg')) await idb('files', 'readwrite', s => { s.put(keep, path) }).catch(() => {})
        }
        return URL.createObjectURL(blob)
      })()
      this.urls.set(path, u); u.catch(() => this.urls.delete(path))
    }
    return u
  }
  async remove(s: Snap) {
    const paths = [fullPath(s), thumbPath(s)]
    if (this.remote) await this.remote.del(paths)
    for (const p of paths) { await idb('files', 'readwrite', x => { x.delete(p) }).catch(() => {}); void this.urls.get(p)?.then(URL.revokeObjectURL, () => {}); this.urls.delete(p) }
  }
  async wipe() { this.close(); await idb('files', 'readwrite', s => { s.clear() }).catch(() => {}); await idb('queue', 'readwrite', s => { s.clear() }).catch(() => {}); this.set({ waiting: [], reading: 0, failed: false }) }
}
export const useSnaps = (s: Snaps) => useSyncExternalStore(s.subscribe, s.snapshot)
export function useSnapUrl(s: Snaps, path: string | null) {
  const [r, set] = useState<{ path: string | null; url?: string; bad?: boolean }>({ path })
  useEffect(() => { if (!path) return; let live = true; set({ path }); s.url(path).then(url => live && set({ path, url }), () => live && set({ path, bad: true })); return () => { live = false } }, [s, path])
  return r.path === path ? r : { path }
}
