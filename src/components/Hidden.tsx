import { useState } from 'react'
import { useApp } from '../ctx'
import { battleNum, MONS, monAt, peekY, spriteFor, spriteUrl, standY, type Mon } from '../lib/hidden'
import { Title } from './ui'

export const foundCount = (settings: Record<string, any>) => MONS.filter(m => settings[m.key]).length
export const Sprite = ({ m, className = '' }: { m: Mon; className?: string }) => {
  const [ok, setOk] = useState(true)
  return ok ? <img src={spriteUrl(m)} crossOrigin="anonymous" alt="" width={96} height={96} draggable={false} className={`[image-rendering:pixelated] ${className}`} onError={() => setOk(false)} /> : null
}
export function MonImage({ num, shiny, className = '' }: { num: number; shiny: boolean; className?: string }) {
  const src = spriteFor(num, shiny), [bad, setBad] = useState('')
  return bad === src ? <span aria-hidden className={`grid place-items-center text-2xl opacity-40 ${className}`}>?</span> : <img src={src} crossOrigin="anonymous" loading="lazy" alt="" width={96} height={96} draggable={false} className={`[image-rendering:pixelated] ${className}`} onError={() => setBad(src)} />
}
/** Peeks over an edge until tapped, then hops up. Each find is saved as its own row, so both phones share them. */
export function Hidden({ spot, side = 'right' }: { spot: string; side?: 'left' | 'right' }) {
  const { data, store, say } = useApp(), m = monAt(spot), [hop, setHop] = useState(0)
  if (!m) return null
  const found = !!data.settings[m.key]
  function tap() {
    setHop(h => h + 1)
    if (found) return say(`${m!.name}: ${m!.line}`)
    store.put('settings', { id: m!.key, found: new Date().toISOString() })
    say(`You found ${m!.name}! ${m!.line} Its shiny is unlocked for battles. ${foundCount(data.settings) + 1} of ${MONS.length}`)
  }
  return (
    <button type="button" onClick={tap} aria-label={found ? `${m.name}, found` : 'Something is hiding here'} className={`noprint absolute bottom-0 z-10 h-14 w-20 overflow-hidden ${side === 'left' ? 'left-2' : 'right-2'}`}>
      <span key={hop} style={{ '--peek': peekY(m) + 'px', '--stand': standY(m) + 'px' } as React.CSSProperties} className={`mon ${found ? 'mon-found' : ''} ${hop ? 'mon-hop' : ''}`}><Sprite m={m} /></span>
    </button>
  )
}
export const PageHidden = ({ page }: { page: string }) => (monAt('page:' + page) ? <div className="relative mx-auto mt-6 h-14 max-w-5xl"><Hidden spot={'page:' + page} side={page.length % 2 ? 'left' : 'right'} /></div> : null)

export function Dex() {
  const { data } = useApp(), n = foundCount(data.settings)
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <Title sub={n === MONS.length ? 'You found them all. A true Pokémon Master.' : `${n} of ${MONS.length} found. Look closely at the photos, and at the very end of each page.`}>Hidden Pokémon</Title>
      <div className="mb-6 flex flex-wrap items-center gap-4"><a className="btn btn-main" href="#/battle">Pokémon battle</a><p>Each one you find unlocks its shiny.</p></div>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">{MONS.map(m => { const f = !!data.settings[m.key]; return (
        <li key={m.key} className="sheet flex flex-col items-center px-2 pb-3 text-center">{f ? <MonImage num={battleNum(m)} shiny className="size-24" /> : <Sprite m={m} className="opacity-25 brightness-0" />}<p className="text-sm font-medium leading-tight">{f ? m.name : '???'}</p>{f && <p className="mt-1 text-[13px] leading-snug text-ink/75">{m.line}</p>}</li>) })}</ul>
      <p className="mt-6 text-sm text-ink/70">Sprites from PokéAPI. Pokémon is © Nintendo, Creatures and GAME FREAK. This is a private fan extra, not an official product.</p>
    </main>
  )
}
