import { useEffect, useRef, type ReactNode } from 'react'
import { CATS, CITIES, PATTERNS, STATUS_STYLE } from '../lib/theme'
import type { CatKey, CityKey, Status } from '../lib/types'
import { PHOTOS } from '../lib/photos'
import { safeUrl } from '../lib/format'

export const Badge = ({ s }: { s: Status }) => <span className={`badge ${STATUS_STYLE[s] ?? ''}`}>{s}</span>
export const Cat = ({ c }: { c: CatKey }) => { const k = CATS[c] ?? CATS.sight; return <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: k.color }}><i className="size-2.5 rounded-full" style={{ background: k.color }} />{k.name}</span> }
export const Ext = ({ href, children, className = 'link' }: { href?: string; children: ReactNode; className?: string }) => { const u = safeUrl(href); return u ? <a className={className} href={u} target="_blank" rel="noopener noreferrer">{children}</a> : null }

/** The real photo when we have one; otherwise the city's own pattern, never a stand-in picture. */
export function Picture({ id, city, className = '', eager, children }: { id?: string; city: CityKey; className?: string; eager?: boolean; children?: ReactNode }) {
  const p = id ? PHOTOS[id] : undefined, c = CITIES[city] ?? CITIES.transit
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ backgroundColor: c.color }}>
      {p ? <img src={p.src} alt={p.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className="absolute inset-0 size-full object-cover" style={{ objectPosition: p.pos }} />
        : <div aria-hidden className="absolute inset-0 opacity-25" style={{ backgroundImage: PATTERNS[c.pattern] }} />}
      {children}
    </div>
  )
}
export function CityBand({ city, children }: { city: CityKey; children: ReactNode }) {
  const c = CITIES[city] ?? CITIES.transit
  return <div className="relative text-white" style={{ background: c.color }}><div aria-hidden className="absolute inset-0 opacity-15" style={{ backgroundImage: PATTERNS[c.pattern] }} /><div className="relative">{children}</div></div>
}
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return (
    <dialog ref={ref} className="panel w-[min(640px,94vw)] rounded-md" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}>
      {open && <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><h2 className="mb-4 text-2xl">{title}</h2>{children}</div>}
    </dialog>
  )
}
export const Title = ({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div className="max-w-2xl"><h1 className="text-4xl sm:text-5xl">{children}</h1>{sub && <p className="mt-2 text-ink/80">{sub}</p>}</div>{action}</header>
)
export const Select = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) => (
  <label className="block min-w-0 text-sm">{label}<select className="field mt-1" value={value} onChange={e => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
)
export const Empty = ({ children }: { children: ReactNode }) => <p className="sheet px-5 py-8 text-center text-ink/75">{children}</p>
/** Vertical Japanese lettering, stacked by hand so it looks the same whichever font the phone uses. */
export const Tate = ({ text, className = '' }: { text: string; className?: string }) => <span aria-hidden className={`absolute grid justify-items-center font-display leading-[1.12] ${className}`}>{[...text].map((c, i) => <span key={i}>{c === ' ' ? '\u2003' : c}</span>)}</span>
