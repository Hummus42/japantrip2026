import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import type { Session } from '@supabase/supabase-js'
import '@fontsource/shippori-mincho/latin-600.css'
import '@fontsource/zen-kaku-gothic-new/latin-400.css'
import '@fontsource/zen-kaku-gothic-new/latin-500.css'
import './styles.css'
import seed from '#seed'
import { AppCtx, list, type Ctx } from './ctx'
import { Store, useStore } from './lib/store'
import { Snaps, supabaseFiles } from './lib/snaps'
import { AlbumPage } from './components/Snaps'
import { supabase, supabaseRemote } from './lib/remote'
import type { Backup, Coll, Day, Item, Settings } from './lib/types'
import { Dialog, Picture } from './components/ui'
import { Dex, foundCount, PageHidden } from './components/Hidden'
import { ChallengeBar, forgetLocalBattle } from './components/ChallengeBar'
import { saveForOffline } from './lib/offline'
import { MONS, shinies } from './lib/hidden'
import { Editor } from './components/Editor'
import Home from './views/Home'
import { DayList, DayPage, PrintView } from './views/Days'
import Bookings, { Hotels } from './views/Bookings'
import Shopping from './views/Shopping'
import MapPage from './views/MapPage'
import { BackupPage, Budget, FoodNotes, Lists, readBackup, Search } from './views/More'

const CACHE = 'winter-escape:v1:', TRIP = 'winter-escape:trip', LAST = 'winter-escape:last-user'
const route = () => location.hash.replace(/^#\/?/, '').split('/')
// The battle simulator is large, so it loads only when that page opens. The offline worker still keeps a copy.
const Battle = lazy(() => import('./components/Battle'))
const Gyms = lazy(() => import('./components/Gyms'))
const TABS = [['', 'Today'], ['days', 'Days'], ['map', 'Map'], ['bookings', 'Bookings'], ['shop', 'Shopping']], MORE = [['photos', 'Our photos'], ['battle', 'Pokémon battle'], ['gyms', 'Gym challenge'], ['hotels', 'Hotels'], ['budget', 'Budget'], ['lists', 'Checklists'], ['food', 'Food and notes'], ['search', 'Search'], ['print', 'Print view'], ['backup', 'Backup and settings']]
const SYNC = { device: 'This device only', synced: 'Synced', saving: 'Saving', offline: 'Offline, will sync later', error: 'Could not sync, retrying' }

function Shell({ store, snaps, me, signOut }: { store: Store; snaps: Snaps; me: string; signOut?: () => void }) {
  const { data, sync, pending, storageFailed } = useStore(store), [r, setR] = useState(route), [now, setNow] = useState(Date.now), [menu, setMenu] = useState(false)
  const [ed, setEd] = useState<{ coll: Coll; item: Item; isNew: boolean } | null>(null), [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null), [q, setQ] = useState<{ text: string; action: string; run: () => void } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const settings = data.settings.trip as Settings | undefined, days = useMemo(() => list<Day>(data.days).sort((a, b) => a.n - b.n), [data.days])
  useEffect(() => { const h = () => { setR(route()); setMenu(false); scrollTo(0, 0) }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  // Tick each second only while the countdown shows; otherwise twice a minute is plenty.
  const before = settings ? now < Date.parse(settings.departure) : false, fast = before && !r[0]
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), fast ? 1000 : 30000); return () => clearInterval(t) }, [fast])
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') { setNow(Date.now()); void store.refresh(); void snaps.flush() } }; document.addEventListener('visibilitychange', f); addEventListener('online', f); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('online', f) } }, [store, snaps])
  useEffect(() => { document.title = settings?.title ?? 'Our Winter Escape' }, [settings?.title])
  // Runs shortly after opening, and again when a new shiny is unlocked.
  const unlocked = [...shinies(data.settings)].join()
  useEffect(() => { const t = setTimeout(() => void saveForOffline(unlocked ? unlocked.split(',').map(Number) : []), 4000); return () => clearTimeout(t) }, [unlocked])
  const say = useCallback((text: string, undo?: () => void) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = setTimeout(() => setToast(null), 7000) }, [])
  if (!settings || !days.length) return <Welcome store={store} loading={!!signOut && sync === 'device'} failed={sync === 'error' || sync === 'offline'} signOut={signOut} />
  const ctx: Ctx = { store, data, settings, days, now, route: r, sync, pending, storageFailed, signOut, me, snaps, say, edit: (coll, item, isNew = false) => setEd({ coll, item, isNew }), ask: (text, action, run) => setQ({ text, action, run }) }
  const page = r[0], active = page === 'day' ? 'days' : page
  const view = { '': <Home />, days: <DayList />, day: <DayPage key={r[1]} n={Number(r[1])} />, print: <PrintView />, bookings: <Bookings key={r[1]} start={r[1]} />, hotels: <Hotels />, shop: <Shopping />, map: <MapPage />, budget: <Budget />, lists: <Lists />, food: <FoodNotes />, search: <Search />, backup: <BackupPage />, dex: <Dex />, gyms: <Suspense fallback={<p role="status" className="p-8">Loading the gyms…</p>}><Gyms /></Suspense>, battle: <Suspense fallback={<p role="status" className="p-8">Loading the battle…</p>}><Battle /></Suspense>, photos: <AlbumPage /> }[page] ?? <Home />
  return (
    <AppCtx.Provider value={ctx}>
      <header className="noprint sticky top-0 z-30 border-b border-line bg-paper pt-[env(safe-area-inset-top)]"><div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8"><a href="#/" className="flex items-center gap-2.5 font-display text-lg font-semibold"><i aria-hidden className="size-4 rounded-full bg-beni" />{settings.heading}</a>
        <nav aria-label="Main" className="hidden gap-6 md:flex">{TABS.map(([h, l]) => <a key={h} href={'#/' + h} aria-current={active === h ? 'page' : undefined} className={`inline-flex min-h-11 items-center border-b-2 ${active === h ? 'border-beni' : 'border-transparent'}`}>{l}</a>)}</nav><button className="btn border-0 px-2" aria-expanded={menu} onClick={() => setMenu(true)}>More</button></div></header>
      {storageFailed && <p role="alert" className="bg-beni px-4 py-2 text-center text-white">This browser is not letting us save on the device. Export a backup before you close the page.</p>}
      <div className="pb-28 md:pb-16">{page !== 'battle' && <ChallengeBar />}{view}<PageHidden key={page} page={page || 'home'} /></div>
      <nav aria-label="Tabs" className="noprint fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden">{TABS.map(([h, l]) => <a key={h} href={'#/' + h} aria-current={active === h ? 'page' : undefined} className={`flex min-h-13 items-center justify-center border-t-3 text-[13px] ${active === h ? 'border-beni font-medium text-beni' : 'border-transparent'}`}>{l}</a>)}</nav>
      <Dialog open={menu} onClose={() => setMenu(false)} title="More"><ul className="divide-y divide-line">{MORE.map(([h, l]) => <li key={h}><a href={'#/' + h} onClick={() => setMenu(false)} className="flex min-h-12 items-center text-lg">{l}</a></li>)}{foundCount(data.settings) > 0 && <li><a href="#/dex" onClick={() => setMenu(false)} className="flex min-h-12 items-center text-lg">Hidden Pokémon ({foundCount(data.settings)} of {MONS.length})</a></li>}</ul><p className="mt-3 text-sm" role="status">{SYNC[sync]}{pending > 0 && ` (${pending} waiting)`}</p><button className="btn mt-3 w-full" onClick={() => setMenu(false)}>Close</button></Dialog>
      {ed && <Editor {...ed} onClose={() => setEd(null)} />}
      <Dialog open={!!q} onClose={() => setQ(null)} title="Please confirm">{q && <><p className="mb-5">{q.text}</p><div className="flex gap-2"><button className="btn btn-main" onClick={() => { q.run(); setQ(null) }}>{q.action}</button><button className="btn" onClick={() => setQ(null)}>Cancel</button></div></>}</Dialog>
      <div role="status" className="noprint pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6">{toast && <p className="rise pointer-events-auto flex items-center gap-5 rounded bg-ink px-5 py-1.5 text-paper">{toast.text}{toast.undo && <button className="link" onClick={() => { toast.undo!(); setToast(null) }}>Undo</button>}</p>}</div>
    </AppCtx.Provider>
  )
}
const Cover = ({ children }: { children: React.ReactNode }) => <main className="grid min-h-svh md:grid-cols-2"><Picture id="cover" city="tokyo" className="min-h-40" eager /><div className="flex flex-col justify-center px-6 py-10 sm:px-12"><h1 className="mb-6 text-5xl">Our Winter Escape</h1>{children}</div></main>

/** Shown when there is no trip on this device or in the database yet. */
function Welcome({ store, loading, failed, signOut }: { store: Store; loading: boolean; failed: boolean; signOut?: () => void }) {
  const [err, setErr] = useState('')
  if (loading) return <Cover><p role="status">Opening the trip…</p></Cover>
  if (failed) return <Cover><p role="alert" className="mb-4">The trip could not be loaded. Check your connection.</p><button className="btn btn-main self-start" onClick={() => store.refresh()}>Try again</button></Cover>
  return <Cover><p className="mb-4 max-w-md">{signOut ? 'You are signed in, but there is no trip yet. Choose the trip file to load it for every traveler.' : 'No shared database is connected, so this copy keeps everything on this device only. Choose a trip file to start.'}</p>
    <label className="max-w-md text-sm">Trip file (.json)<input id="import" type="file" accept="application/json,.json" className="field mt-1" onChange={async e => { const f = e.target.files?.[0]; if (f) try { store.replaceAll(await readBackup(f)) } catch (x) { setErr((x as Error).message) } }} /></label>{err && <p role="alert" className="mt-3 text-beni">{err}</p>}{signOut && <button className="link mt-6 self-start" onClick={signOut}>Sign out</button>}</Cover>
}
function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr('')
    const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
    setBusy(false); if (error) setErr(error.status === 400 ? 'That email and password do not match.' : 'Could not sign in. Check your connection and try again.')
  }
  return <Cover><form onSubmit={go} className="max-w-sm space-y-4"><p>This is a private site. Sign in to continue.</p><label className="block text-sm">Email<input id="email" name="email" type="email" autoComplete="username" required className="field mt-1" /></label><label className="block text-sm">Password<input id="password" name="password" type="password" autoComplete="current-password" required className="field mt-1" /></label>{err && <p role="alert" className="font-medium text-beni">{err}</p>}<button className="btn btn-main w-full" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button></form></Cover>
}
function Shared() {
  const [session, setSession] = useState<Session | null | undefined>(undefined), [store, setStore] = useState<Store | null>(null), [snaps, setSnaps] = useState<Snaps | null>(null), [denied, setDenied] = useState(''), [tries, retry] = useState(0)
  // The saved copy opens at once while the sign-in is checked. With no signal that check fails slowly, but the token stays stored. A token the server has rejected is removed from storage, which leads to the sign-in page.
  const offlineUser = !session && Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)) ? localStorage.getItem(LAST) : null
  const user = session?.user.id ?? offlineUser ?? undefined
  useEffect(() => { void supabase!.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = supabase!.auth.onAuthStateChange((_, s) => setSession(s)); return () => data.subscription.unsubscribe() }, [])
  useEffect(() => {
    if (!user) return
    localStorage.setItem(LAST, user)
    let live = true, s: Store | null = null, ph: Snaps | null = null
    const open = (trip: string) => { if (!live || s) return; s = new Store(CACHE + user, supabaseRemote(supabase!, trip)); const st = s; ph = new Snaps(supabaseFiles(supabase!, trip), x => st.put('photos', x)); setSnaps(ph); setStore(s); void s.open(); void ph.open() }
    // A known traveler opens from the saved copy straight away; membership is still enforced by the database.
    const known = localStorage.getItem(TRIP + ':' + user); if (known) open(known)
    void supabase!.from('trip_members').select('trip_id').limit(1).then(({ data, error }) => { if (!live) return; const id = data?.[0]?.trip_id; if (id) { localStorage.setItem(TRIP + ':' + user, id); open(id) } else if (!error) { s?.wipe(); void ph?.wipe(); s = null; setStore(null); localStorage.removeItem(TRIP + ':' + user); setDenied('This account is not on the traveler list.') } else if (!known) setDenied('Could not reach the trip. Check your connection.') })
    return () => { live = false; s?.close(); ph?.close(); setStore(null); setDenied('') }
  }, [user, tries])
  const signOut = async () => { store?.wipe(); forgetLocalBattle(); await snaps?.wipe(); if (user) localStorage.removeItem(TRIP + ':' + user); localStorage.removeItem(LAST); await supabase!.auth.signOut({ scope: 'local' }); location.hash = '' }
  if (!user) return session === undefined ? <Cover><p role="status">Opening the trip…</p></Cover> : <Login />
  if (!store || !snaps) return <Cover>{denied ? <><p role="alert" className="mb-4">{denied}</p><div className="flex gap-3"><button className="btn btn-main" onClick={() => { setDenied(''); retry(tries + 1) }}>Try again</button><button className="btn" onClick={signOut}>Sign out</button></div></> : <p role="status">Opening the trip…</p>}</Cover>
  return <Shell store={store} snaps={snaps} me={user} signOut={signOut} />
}
const device = supabase ? null : new Store(CACHE + 'device')
const deviceSnaps = device && new Snaps(null, x => device.put('photos', x))
if (device) { void device.open(seed as Backup | null); void deviceSnaps!.open() }
createRoot(document.getElementById('root')!).render(device ? <Shell store={device} snaps={deviceSnaps!} me="device" /> : <Shared />)
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && import.meta.env.MODE !== 'standalone') void navigator.serviceWorker.register('./sw.js')
