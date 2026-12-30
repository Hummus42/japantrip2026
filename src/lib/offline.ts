import { useSyncExternalStore } from 'react'
import { MONS, spriteFor, spriteUrl } from './hidden'
import { questArt } from './leagues'
import { setUrl, SET_GENS } from './set-source'

/** Fetches every sprite and set once, so the offline worker keeps a copy and battles work in tunnels and on planes. */
const LAST = 493
let state = { done: 0, total: 0, running: false }
const subs = new Set<() => void>(), set = (s: Partial<typeof state>) => { state = { ...state, ...s }; subs.forEach(f => f()) }
export const useOffline = () => useSyncExternalStore(f => (subs.add(f), () => { subs.delete(f) }), () => state)
export async function saveForOffline(shiny: Iterable<number>) {
  if (state.running || !navigator.serviceWorker?.controller) return
  const urls = [...new Set([...SET_GENS.map(setUrl), ...questArt, ...MONS.map(spriteUrl), ...[...shiny].map(n => spriteFor(n, true)), ...Array.from({ length: LAST }, (_, i) => spriteFor(i + 1, false))])]
  set({ running: true, total: urls.length, done: 0 })
  try {
    const have = new Set((await (await caches.open('sprites')).keys()).map(r => r.url)), todo = urls.filter(u => !have.has(u))
    set({ done: urls.length - todo.length })
    let misses = 0
    await Promise.all(Array.from({ length: 5 }, async () => { for (let u = todo.shift(); u && misses < 8; u = todo.shift()) { try { const r = await fetch(u); if (r.ok) set({ done: state.done + 1 }); else misses++ } catch { misses++ } } }))
  } catch { /* storage blocked: battles still work while there is a signal */ }
  set({ running: false })
}
