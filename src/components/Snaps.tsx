import { useEffect, useRef, useState } from 'react'
import { list, useApp } from '../ctx'
import { fullPath, thumbPath, useSnaps, useSnapUrl } from '../lib/snaps'
import type { Activity, Snap } from '../lib/types'
import { shortDate, sortActs } from '../lib/time'
import { Empty, Title } from './ui'

export const byTime = (a: Snap, b: Snap) => a.taken.localeCompare(b.taken) || a.id.localeCompare(b.id)
/** Loads its picture only when it is about to be seen, so a long album stays quick. */
function Thumb({ s, onClick, waiting, title }: { s: Snap; onClick?: () => void; waiting?: boolean; title: string }) {
  const { snaps } = useApp(), ref = useRef<HTMLButtonElement>(null), [near, setNear] = useState(false), { url, bad } = useSnapUrl(snaps, near ? thumbPath(s) : null)
  useEffect(() => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setNear(true); o.disconnect() } }, { rootMargin: '400px' }); o.observe(ref.current!); return () => o.disconnect() }, [])
  return (
    <button ref={ref} type="button" onClick={onClick} disabled={!onClick} aria-label={waiting ? 'Photo waiting to upload' : `Open photo${s.caption ? `: ${s.caption}` : ` from ${title}`}`} className="relative aspect-square w-full overflow-hidden rounded-sm bg-line">
      {url && <img src={url} alt="" className={`size-full object-cover ${waiting ? 'opacity-60' : ''}`} />}
      {bad && <span className="absolute inset-0 grid place-content-center p-1 text-[13px] leading-tight">Needs a connection</span>}
      {waiting && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-[13px] text-white">Waiting</span>}
    </button>
  )
}
export function AddPhotos({ date, act, label = 'Add photos', main }: { date: string; act: string; label?: string; main?: boolean }) {
  const { snaps, say } = useApp(), ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={main ? 'btn' : 'link text-sm'} onClick={() => ref.current!.click()}>{label}</button>
      <input ref={ref} type="file" accept="image/*" multiple hidden aria-label={label} data-act={act || 'day'} onChange={async e => {
        const files = [...(e.target.files ?? [])]; e.target.value = ''; if (!files.length) return
        say(files.length > 1 ? `Adding ${files.length} photos` : 'Adding your photo')
        const bad = await snaps.add(files, { date, act })
        if (bad) say(`${bad} could not be read. Try saving ${bad > 1 ? 'them' : 'it'} as JPEG first.`)
      }} />
    </>
  )
}
/** Photos for one stop, or for a whole day when `act` is left out. */
export function Album({ photos, waiting = [], title, wide }: { photos: Snap[]; waiting?: Snap[]; title: string; wide?: boolean }) {
  const [at, setAt] = useState<string | null>(null)
  if (!photos.length && !waiting.length) return null
  return (
    <>
      <div className={`grid gap-1.5 ${wide ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-3 sm:grid-cols-4'}`}>{photos.map(s => <Thumb key={s.id} s={s} title={title} onClick={() => setAt(s.id)} />)}{waiting.map(s => <Thumb key={s.id} s={s} title={title} waiting />)}</div>
      {at && <Viewer photos={photos} start={at} onClose={() => setAt(null)} />}
    </>
  )
}
export function StopPhotos({ a }: { a: Activity }) {
  const { data, snaps } = useApp(), { waiting } = useSnaps(snaps), mine = list<Snap>(data.photos).filter(s => s.act === a.id).sort(byTime), w = waiting.filter(s => s.act === a.id && !data.photos[s.id])
  return (mine.length || w.length) ? <div className="mt-3"><Album photos={mine} waiting={w} title={a.title} /></div> : null
}
export function DayPhotos({ date }: { date: string }) {
  const { data, snaps } = useApp(), { waiting, reading, failed } = useSnaps(snaps), mine = list<Snap>(data.photos).filter(s => s.date === date).sort(byTime), w = waiting.filter(s => s.date === date && !data.photos[s.id])
  return (
    <section className="mt-6"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Our photos {mine.length > 0 && <span className="num font-body text-base font-normal">{mine.length}</span>}</h2><AddPhotos date={date} act="" main label="Add to this day" /></div>
      {reading + w.length > 0 && <p role="status" className="mb-2 text-sm">{reading > 0 ? `Preparing ${reading}. ` : ''}{w.length > 0 && (failed ? `${w.length} waiting for a connection. Keep this site on your phone and they will upload by themselves.` : `Uploading ${w.length}.`)}</p>}
      {mine.length + w.length ? <Album photos={mine} waiting={w} title="this day" wide /> : <p>Add pictures to any stop above, or to the day as a whole. They all gather here.</p>}</section>
  )
}
function Slide({ s, active }: { s: Snap; active: boolean }) {
  const { snaps } = useApp(), small = useSnapUrl(snaps, thumbPath(s)), big = useSnapUrl(snaps, active ? fullPath(s) : null)
  return <div data-id={s.id} className="relative grid h-full w-full flex-none snap-center place-items-center">{(big.url || small.url) && <img src={big.url ?? small.url} alt={s.caption || 'Trip photo'} className="max-h-full max-w-full object-contain" style={{ aspectRatio: `${s.w} / ${s.h}`, width: s.w > s.h ? '100%' : 'auto', height: s.w > s.h ? 'auto' : '100%' }} />}{active && big.bad && <p className="absolute bottom-2 rounded bg-black/70 px-3 py-1 text-sm">Showing a small copy until you are online</p>}</div>
}
function Viewer({ photos, start, onClose }: { photos: Snap[]; start: string; onClose: () => void }) {
  const { data, store, snaps, say, days } = useApp(), dlg = useRef<HTMLDialogElement>(null), row = useRef<HTMLDivElement>(null), [id, setId] = useState(start), [edit, setEdit] = useState(false), [sure, setSure] = useState(false), last = useRef(0), settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  // When a photo is moved or deleted elsewhere, stay at the same place in the row.
  const at = photos.findIndex(p => p.id === id), i = at < 0 ? Math.min(last.current, photos.length - 1) : at, s = photos[i]
  last.current = Math.max(0, i)
  useEffect(() => { dlg.current!.showModal(); const r = row.current!; r.scrollLeft = i * r.clientWidth }, [])
  useEffect(() => { setSure(false); setEdit(false) }, [id])
  useEffect(() => { if (s && at < 0) setId(s.id); if (!photos.length) onClose() }, [at, photos.length])
  useEffect(() => () => clearTimeout(settle.current), [])
  // A slide in progress passes the old photo first, so read the position only once it has stopped.
  const scrolled = (r: HTMLDivElement) => { clearTimeout(settle.current); settle.current = setTimeout(() => { const p = photos[Math.round(r.scrollLeft / r.clientWidth)]; if (p) setId(p.id) }, 120) }
  if (!s) return null
  const go = (n: number) => { const p = photos[n]; if (p) { setId(p.id); row.current!.scrollTo({ left: n * row.current!.clientWidth, behavior: 'smooth' }) } }
  const act = s.act ? (data.activities[s.act] as Activity | undefined) : undefined, stops = sortActs(list<Activity>(data.activities).filter(a => a.date === s.date))
  async function share() {
    try {
      const url = await snaps.url(fullPath(s)), blob = await (await fetch(url)).blob(), file = new File([blob], `japan-${s.date}-${s.id.slice(0, 6)}.jpg`, { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file] }).catch(() => {}))
      const a = document.createElement('a'); a.href = url; a.download = file.name; a.click()
    } catch { say('The full photo needs a connection.') }
  }
  async function del() { try { await snaps.remove(s); store.remove('photos', s.id); say('Photo deleted') } catch { say('Deleting needs a connection. Nothing was removed.') } }
  return (
    <dialog ref={dlg} aria-label="Photo" className="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white" onCancel={e => { e.preventDefault(); onClose() }} onKeyDown={e => { if ((e.target as HTMLElement).matches('input,select')) return; if (e.key === 'ArrowLeft') go(i - 1); if (e.key === 'ArrowRight') go(i + 1) }}>
      <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between gap-3 px-4 py-2"><p className="num text-sm">{i + 1} of {photos.length}</p><button className="btn border-white/60" onClick={onClose}>Close</button></div>
        <div ref={row} className="noscroll flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto" onScroll={e => scrolled(e.currentTarget)}>{photos.map((p, n) => <Slide key={p.id} s={p} active={Math.abs(n - i) < 2} />)}</div>
        <div className="space-y-2 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {s.caption && !edit && <p className="text-lg">{s.caption}</p>}<p className="text-sm text-white/80">{shortDate(s.date)}{act && `, ${act.title}`}</p>
          {edit && <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Caption<input id="snap-caption" className="field mt-1 text-ink" defaultValue={s.caption} onBlur={e => e.target.value !== s.caption && store.patch('photos', s.id, { caption: e.target.value.trim() })} /></label>
            <label className="text-sm">Day<select id="snap-day" className="field mt-1 text-ink" value={s.date} onChange={e => store.patch('photos', s.id, { date: e.target.value, act: '' })}>{days.map(d => <option key={d.id} value={d.date}>Day {d.n}: {d.title}</option>)}</select></label>
            <label className="text-sm">Stop<select id="snap-stop" className="field mt-1 text-ink" value={act ? s.act : ''} onChange={e => store.patch('photos', s.id, { act: e.target.value })}><option value="">The whole day</option>{stops.map(a => <option key={a.id} value={a.id}>{a.start} {a.title}</option>)}</select></label></div>}
          {sure ? <div className="flex flex-wrap items-center gap-2"><p className="flex-1">Delete this for both of you? It cannot be undone.</p><button className="btn btn-main" onClick={del}>Delete photo</button><button className="btn border-white/60" onClick={() => setSure(false)}>Keep it</button></div>
            : <div className="flex flex-wrap gap-2"><button className="btn border-white/60" disabled={i === 0} onClick={() => go(i - 1)}>Back</button><button className="btn border-white/60" disabled={i === photos.length - 1} onClick={() => go(i + 1)}>Next</button><button className="btn border-white/60" onClick={() => setEdit(!edit)}>{edit ? 'Done' : 'Caption or move'}</button><button className="btn border-white/60" onClick={share}>Save to phone</button><button className="btn border-white/60" onClick={() => setSure(true)}>Delete</button></div>}
        </div>
      </div>
    </dialog>
  )
}
export function AlbumPage() {
  const { data, days, snaps, sync } = useApp(), { waiting, failed } = useSnaps(snaps), all = list<Snap>(data.photos), w = waiting.filter(s => !data.photos[s.id])
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub={`${all.length} ${all.length === 1 ? 'photo' : 'photos'}. ${sync === 'device' ? 'Kept on this device only.' : 'Private to the two of you, on both phones.'}`}>Our photos</Title>
      {w.length > 0 && <p role="status" className="mb-5 border-y border-gold py-3">{w.length} waiting to upload{failed ? ' until there is a connection' : ''}.</p>}
      {!all.length && !w.length && <Empty>Your album is empty for now. Open any day and add the first photo.</Empty>}
      {days.map(d => { const mine = all.filter(s => s.date === d.date).sort(byTime), q = w.filter(s => s.date === d.date); return mine.length + q.length > 0 && <section key={d.id} className="mb-10"><h2 className="mb-3 text-2xl"><a href={`#/day/${d.n}`}>Day {d.n}: {d.title}</a></h2><Album photos={mine} waiting={q} title={d.title} wide /></section> })}
      <p className="text-sm text-ink/75">Photos are saved at a good size for screens, without their location data. Keep the originals on your phones for printing.</p>
    </main>
  )
}
