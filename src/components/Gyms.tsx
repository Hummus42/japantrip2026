import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../ctx'
import { play, TYPE_COLOR } from '../lib/battle'
import { BATTLE_VERSION, lastName, type Fighter } from '../lib/games'
import { foeOf, LEAGUES, type Foe, type League } from '../lib/leagues'
import { badges, fameOf, others, remember, runOf, settle, state, tally, TOTAL, usualTeam, won, type Prize } from '../lib/quest'
import { answer, teamOf, type GymMatch } from '../lib/rival'
import { loadSets, ready } from '../lib/sets'
import { shortDate } from '../lib/time'
import { Arena, Picker } from './Battle'
import { GYM } from './ChallengeBar'
import { MonImage } from './Hidden'
import { Dialog, Title } from './ui'

const load = (me: string): GymMatch | null => { try { const g = JSON.parse(localStorage.getItem(GYM + me) ?? 'null'); return g?.v === BATTLE_VERSION && foeOf(g.foe) ? g : null } catch { return null } }
const save = (me: string, g: GymMatch | null) => { try { if (g) localStorage.setItem(GYM + me, JSON.stringify(g)); else localStorage.removeItem(GYM + me) } catch { /* the match still works, it just will not survive a reload */ } }
const Type = ({ t }: { t: string }) => <span className="rounded-sm px-1.5 text-[13px] font-medium leading-5 text-white" style={{ background: TYPE_COLOR[t] }}>{t}</span>
const Portrait = ({ f, className = '' }: { f: Foe; className?: string }) => <img src={f.art} crossOrigin="anonymous" loading="lazy" alt="" draggable={false} className={`object-contain [image-rendering:pixelated] ${className}`} />
/** The league has no badges in the games, so these are our own. */
const Medal = ({ color, crown, className = '' }: { color: string; crown?: boolean; className?: string }) => (
  <svg aria-hidden viewBox="0 0 64 64" className={className}><path d="M20 4h10l4 18H24zM44 4H34l-4 18h10z" fill="#a63429" /><circle cx="32" cy="40" r="20" fill="#a67c2d" /><circle cx="32" cy="40" r="15.5" fill={color} />{crown ? <path d="M21 47V34l6 5 5-9 5 9 6-5v13z" fill="#fffaf0" /> : <path d="m32 29 3.2 6.9 7.5.9-5.6 5.1 1.5 7.4L32 45.6l-6.6 3.7 1.5-7.4-5.6-5.1 7.5-.9z" fill="#fffaf0" />}</svg>
)
const Award = ({ f, on, className }: { f: Foe; on: boolean; className: string }) => f.badge ? <img src={f.badge.img} crossOrigin="anonymous" loading="lazy" alt={on ? f.badge.name : `${f.badge.name}, not won yet`} className={`object-contain ${on ? '' : 'opacity-25 brightness-0'} ${className}`} /> : <Medal color={on ? TYPE_COLOR[f.type] : '#8a8272'} crown={f.n === 12} className={`${on ? '' : 'opacity-30 grayscale'} ${className}`} />

function Region({ l, onPick }: { l: League; onPick: (f: Foe) => void }) {
  const { data, me } = useApp(), n = badges(data, me, l), run = runOf(data, me, l.id), fame = fameOf(data, me, l.id)
  const card = (f: Foe) => { const s = state(data, me, l, f), beaten = !!won(data, me, f.id); return (
    <li key={f.id}><button disabled={s === 'locked' && !(f.n < 8 && beaten)} onClick={() => onPick(f)} aria-label={`${f.name}, ${f.role}, ${s === 'done' ? 'beaten' : s === 'open' ? 'ready to battle' : 'locked'}`} className={`sheet relative flex h-full w-full flex-col items-center px-1 pb-2 pt-1 text-center ${s === 'open' ? 'ring-2 ring-beni' : ''} ${s === 'locked' ? 'opacity-50' : ''}`}>
      <Portrait f={f} className={`h-20 w-full ${s === 'locked' && !beaten ? 'brightness-0' : ''}`} /><span className="font-medium leading-tight">{f.name}</span><span className="mt-1"><Type t={f.type} /></span>{beaten && <Award f={f} on className="absolute right-1 top-1 size-8" />}</button></li>) }
  return (
    <section aria-label={l.name}>
      <div className="mb-4 flex flex-wrap items-center gap-2">{l.foes.slice(0, 8).map(f => <Award key={f.id} f={f} on={!!won(data, me, f.id)} className="size-9" />)}</div>
      {fame && <div className="mb-5 border-y border-gold py-3"><p className="font-display text-xl font-semibold">{l.name} champion</p><p className="num text-sm">Hall of Fame, {shortDate(fame.at.slice(0, 10))}{fame.times > 1 && `. Won ${fame.times} times`}</p><div className="flex flex-wrap">{fame.team.map((t, i) => <MonImage key={i} num={t.num} shiny={t.shiny} className="size-14" />)}</div></div>}
      <h2 className="mb-2 text-2xl">Gym leaders <span className="num font-body text-base font-normal">{n} of 8</span></h2><ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">{l.foes.slice(0, 8).map(card)}</ul>
      <h2 className="mb-1 mt-8 text-2xl">{l.name} League</h2><p className="mb-3">{n < 8 ? 'Opens with all eight badges.' : run ? `Attempt under way: ${run.step} of 5 beaten. Lose and it starts over.` : 'Five battles in a row with the same six. Your team is healed in between, but one loss starts it over.'}</p>
      {run && <div className="mb-3 flex flex-wrap">{run.team.map((t, i) => <MonImage key={i} num={t.num} shiny={t.shiny} className="size-12" />)}</div>}
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">{l.foes.slice(8).map(card)}</ul>
    </section>
  )
}
function Fight({ start, onDone, onNext }: { start: GymMatch; onDone: () => void; onNext: (f: Foe, team: Fighter[]) => void }) {
  const { data, store, me, ask } = useApp(), foe = foeOf(start.foe)!, league = LEAGUES.find(l => l.foes.includes(foe))!
  const names = useMemo((): [string, string] => { const n = lastName(data, me) || 'You'; return [n, foe.name === n ? foe.name + ' 2' : foe.name] }, []) // eslint-disable-line
  const [g, setG] = useState(() => answer(start, foe, names)), [prize, setPrize] = useState<Prize | null | undefined>(undefined)
  const m = useMemo(() => play(g.seed, g.teams, g.acts, names), [g, names])
  useEffect(() => { if (m.winner == null) save(me, g) }, [g, m, me])
  // The result is saved the moment the last choice is made, before it plays out, so closing the site cannot lose it.
  useEffect(() => {
    if (m.winner == null || prize !== undefined) return
    const r = settle(store.data, me, foe, g.teams[0], m.winner === 0, new Date().toISOString())
    store.commit([...r.put.map(x => ({ coll: 'quest' as const, id: x.id, data: x })), ...r.drop.map(id => ({ coll: 'quest' as const, id, data: null }))]); save(me, null); setPrize(r.prize)
  }, [m]) // eslint-disable-line
  const end = <div className="mt-5 text-center">{prize ? <>
      <div className="award mx-auto size-28"><Award f={foe} on className="size-28" /></div>
      <p className="mt-2 font-display text-3xl font-semibold">{prize.champion ? `${league.name} champion!` : prize.badge ? (prize.first ? `You earned the ${prize.badge.name}!` : `${foe.name} is beaten again!`) : `${foe.name} is beaten!`}</p>
      {prize.champion && <><p className="mt-1">Your team enters the Hall of Fame{prize.master ? ', and all four regions are yours' : ''}.</p><div className="my-2 flex flex-wrap justify-center">{g.teams[0].map((t, i) => <MonImage key={i} num={t.num} shiny={t.shiny} className="size-20" />)}</div></>}
      {prize.badge && prize.first && badges(data, me, league) === 8 && <p className="mt-1">All eight badges. The {league.name} League is open!</p>}
      <div className="mt-4 flex flex-wrap justify-center gap-3">{prize.next && <button className="btn btn-main" onClick={() => onNext(prize.next!, g.teams[0])}>Next: {prize.next.name}</button>}<button className={`btn ${prize.next ? '' : 'btn-main'}`} onClick={onDone}>{prize.next ? 'Take a break' : `Back to ${league.name}`}</button></div></>
    : <><Portrait f={foe} className="mx-auto h-28" /><p className="mt-2 font-display text-3xl font-semibold">{m.winner === 'draw' ? 'A draw.' : `${foe.name} wins.`}</p>{foe.n >= 8 && <p className="mt-1">The league starts over from {league.foes[8].name}.</p>}<div className="mt-4 flex flex-wrap justify-center gap-3"><button className="btn btn-main" onClick={onDone}>Back to {league.name}</button></div></>}</div>
  return <><Arena seed={g.seed} teams={g.teams} names={names} acts={g.acts} view={0} asking={m.need[0] && g.acts[0].length === m.used[0]} onAct={a => setG(answer({ ...g, acts: [[...g.acts[0], a], g.acts[1]] }, foe, names))} waiting={`${foe.name} is thinking`} art={foe.art} end={end} pause onLeave={onDone} />
    <p className="mx-auto mt-1 flex max-w-2xl items-center justify-between text-sm">{m.winner == null && <span>{foe.role}, {league.name}</span>}{m.winner == null && <button className="link" onClick={() => ask(foe.n >= 8 ? `Give up against ${foe.name}? The league starts over.` : `Give up against ${foe.name}?`, 'Give up', () => { const r = settle(store.data, me, foe, g.teams[0], false, ''); for (const id of r.drop) store.remove('quest', id); save(me, null); onDone() })}>Give up</button>}</p></>
}
export default function Gyms() {
  const { data, store, me } = useApp(), saved = load(me), [region, setRegion] = useState(() => (saved ? LEAGUES.find(l => l.foes.some(f => f.id === saved.foe))!.id : LEAGUES.find(l => !fameOf(data, me, l.id))?.id ?? 'kanto'))
  const [foe, setFoe] = useState<Foe | null>(null), [picking, setPicking] = useState(false), [fight, setFight] = useState<GymMatch | null>(null), [bad, setBad] = useState(false), l = LEAGUES.find(x => x.id === region)!, total = tally(data, me)
  useEffect(() => { if (!ready()) loadSets().catch(() => setBad(true)) }, [])
  const begin = async (f: Foe, team: Fighter[]) => { try { await loadSets() } catch { return setBad(true) }
    // Walking away from a league battle counts as losing it.
    const left = load(me), was = left && foeOf(left.foe); if (was && was.n >= 8) for (const id of settle(store.data, me, was, [], false, '').drop) if (f.region !== was.region || f.n < 8) store.remove('quest', id)
    const g: GymMatch = { v: BATTLE_VERSION, foe: f.id, seed: Math.floor(Math.random() * 2 ** 31), teams: [team, teamOf(f)], acts: [[], []] }; save(me, g); store.put('quest', remember(store.data, me, team)); setFoe(null); setPicking(false); setFight(g) }
  if (fight) return <main className="px-4 py-3 sm:px-8"><Fight key={fight.seed} start={fight} onDone={() => setFight(null)} onNext={begin} /></main>
  const run = foe && foe.n >= 8 ? runOf(data, me, l.id) : undefined, size = foe ? (foe.n < 8 ? foe.team.length : 6) : 6, waiting = saved && foeOf(saved.foe)!
  if (foe && picking) return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Picker size={size} title={foe.n < 8 ? `Your team for ${foe.name}` : `Your ${l.name} League team`} action={`Battle ${foe.name}`} last={usualTeam(data, me)} onBack={() => setPicking(false)} onPick={t => void begin(foe, t)} /></main>
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub={`${total.badges} of ${TOTAL} badges, ${total.leagues} of 4 regions. Your progress is your own and saves with or without a signal.`}>Gym challenge</Title>
      {bad && <p role="alert" className="mb-4 border-y border-gold py-3">The battle sets need a connection the first time. Reopen this page when you have one.</p>}
      {total.leagues === 4 && <p className="mb-5 flex items-center gap-3 border-y border-gold py-3 font-display text-xl font-semibold"><Medal color="#a63429" crown className="size-12" />Master of all four regions</p>}
      {waiting && <div className="sheet mb-6 flex items-center gap-4 p-4"><Portrait f={waiting} className="size-16" /><p className="flex-1">Your battle with <b>{waiting.name}</b> is waiting.</p><button className="btn btn-main" onClick={() => setFight(saved)}>Continue</button></div>}
      <div role="group" aria-label="Region" className="mb-6 grid grid-cols-4 gap-2">{LEAGUES.map(x => <button key={x.id} aria-pressed={x.id === region} className={`btn flex-col gap-0 px-1 leading-tight ${x.id === region ? 'bg-ink text-paper hover:bg-ink' : ''}`} onClick={() => setRegion(x.id)}>{x.name}<span className="num text-[13px] font-normal">{fameOf(data, me, x.id) ? 'Champion' : `${badges(data, me, x)} of 8`}</span></button>)}</div>
      <Region key={l.id} l={l} onPick={setFoe} />
      {others(data, me).map(u => { const t = tally(data, u); return <p key={u} className="num mt-8 border-t border-line pt-4">{lastName(data, u) || 'Your travel partner'}: {t.badges} of {TOTAL} badges, {t.leagues} of 4 regions</p> })}
      <p className="mt-6 text-sm text-ink/70">Teams follow the original games, at level 100 with the same competitive sets as yours. Trainer art from the Smogon sprite collection, badges from PokéAPI. Pokémon is © Nintendo, Creatures and GAME FREAK. A private fan extra, not an official product.</p>
      <Dialog open={!!foe && !picking} onClose={() => setFoe(null)} title={foe?.name ?? ''}>{foe && <>
        <div className="flex items-center gap-4"><Portrait f={foe} className="size-32" /><div><p>{foe.role}, {foe.region}</p><p className="my-1"><Type t={foe.type} /></p><p className="num">{foe.team.length} Pokémon</p>{foe.badge && <p className="mt-1 flex items-center gap-2"><Award f={foe} on={!!won(data, me, foe.id)} className="size-8" />{foe.badge.name}</p>}</div></div>
        <p className="my-3">{won(data, me, foe.id) ? `Team: ${foe.team.join(', ')}.` : foe.n < 8 ? `You bring ${size} too.` : ''}{run ? ` You continue with your league team, ${run.step} of 5 beaten.` : foe.n >= 8 ? ' Choose six for all five battles.' : ''}</p>
        {waiting && waiting.id !== foe.id && <p className="mb-3 font-medium">This ends your unfinished battle with {waiting.name}{waiting.n >= 8 ? `, and the ${waiting.region} League starts over` : ''}.</p>}
        {state(data, me, l, foe) === 'done' && foe.n >= 8 ? <p>Already beaten in this attempt.</p> : waiting?.id === foe.id ? <button className="btn btn-main w-full" onClick={() => { setFoe(null); setFight(saved) }}>Continue the battle</button> : <button className="btn btn-main w-full" onClick={() => (run ? void begin(foe, run.team) : setPicking(true))}>{run ? `Battle ${foe.name}` : 'Choose your team'}</button>}</>}</Dialog>
    </main>
  )
}
