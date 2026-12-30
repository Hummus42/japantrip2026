import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { matchup, moveOf, play, speciesOf, statsOf, TYPE_COLOR, TYPES, type Half as Scene, type Mon } from '../lib/battle'
import { BATTLE_VERSION, challenge, lastName, lastTeam, myGame, newHalf, rivalOf, score, sideOf, type Fighter, type Side } from '../lib/games'
import { shinies } from '../lib/hidden'
import { useOffline } from '../lib/offline'
import { LAST, loadSets, NUMS, ready, setsFor, type Choice } from '../lib/sets'
import { LOCAL } from './ChallengeBar'
import { MonImage } from './Hidden'
import { Dialog, Empty, Title } from './ui'

const Type = ({ t }: { t: string }) => <span className="rounded-sm px-1.5 text-[13px] font-medium leading-5 text-white" style={{ background: TYPE_COLOR[t] }}>{t}</span>
type Local = { v: number; seed: number; teams: [Fighter[], Fighter[]]; names: [string, string]; acts: [string[], string[]] }
const loadLocal = (): Local | null => { try { const g = JSON.parse(localStorage.getItem(LOCAL) ?? 'null'); return g?.v === BATTLE_VERSION ? g : null } catch { return null } }
const saveLocal = (g: Local) => { try { localStorage.setItem(LOCAL, JSON.stringify(g)) } catch { /* the match still works, it just will not survive a reload */ } }
const forgetLocalBattle = () => { try { localStorage.removeItem(LOCAL) } catch { /* storage blocked */ } }
const newSeed = () => Math.floor(Math.random() * 2 ** 31), nameOf = (num: number) => speciesOf(num).name
const genOf = (n: number) => (n <= 151 ? 1 : n <= 251 ? 2 : n <= 386 ? 3 : n <= LAST ? 4 : 5)
const EV: Record<string, string> = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' }, STATUS: Record<string, string> = { brn: 'Burned', par: 'Paralyzed', slp: 'Asleep', frz: 'Frozen', psn: 'Poisoned', tox: 'Badly poisoned' }
const BOOST: Record<string, string> = { ...EV, accuracy: 'Acc', evasion: 'Eva' }
const toFighter = (num: number, c: Choice, shiny: boolean): Fighter => ({ num, shiny, moves: c.moves, item: c.item, ability: c.ability, nature: c.nature, evs: c.evs })

function SetCard({ num, c, onUse }: { num: number; c: Choice; onUse: () => void }) {
  return (
    <li className="sheet p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg">{c.name}</h3><p className="text-sm text-ink/75">{c.from}</p></div><button className="btn btn-main flex-none" onClick={onUse}>Use</button></div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">{c.moves.map(id => { const v = moveOf(id); return <li key={id} className="border-l-4 pl-2 leading-tight" style={{ borderColor: TYPE_COLOR[v.type] }}>{v.name}</li> })}</ul>
      <p className="mt-2 text-sm">{c.item || 'No item'}. {c.ability}. {c.nature} nature.</p>
      <p className="text-sm">Effort: {Object.entries(c.evs).filter(([, v]) => v).map(([k, v]) => `${v} ${EV[k]}`).join(', ')}</p>
      <dl className="num mt-2 grid grid-cols-6 text-center text-[13px]">{statsOf({ num, nature: c.nature, evs: c.evs }).map((v, i) => <div key={i}><dt className="text-ink/70">{Object.values(EV)[i]}</dt><dd className="font-medium">{v}</dd></div>)}</dl></li>
  )
}
export function Picker({ size, title, action, last, onPick, onBack }: { size: number; title: string; action: string; last?: Fighter[]; onPick: (t: Fighter[]) => void; onBack: () => void }) {
  const { data } = useApp(), [team, setTeam] = useState<Fighter[]>([]), [q, setQ] = useState(''), [type, setType] = useState(''), [gen, setGen] = useState(''), [open, setOpen] = useState<number | null>(null), [plain, setPlain] = useState(false), [ok, setOk] = useState(ready()), [bad, setBad] = useState(false)
  const shiny = useMemo(() => shinies(data.settings), [data.settings])
  const fetchSets = () => { setBad(false); loadSets().then(() => setOk(true), () => setBad(true)) }
  useEffect(fetchSets, [])
  const pool = useMemo(() => NUMS.filter(n => n <= LAST || shiny.has(n)), [shiny]), word = q.trim().toLowerCase()
  const shown = pool.filter(n => { const s = speciesOf(n); return (!word || s.name.toLowerCase().includes(word) || String(n) === word) && (!type || s.types.includes(type)) && (!gen || (gen === 'shiny' ? shiny.has(n) : genOf(n) === Number(gen))) })
  const add = (f: Fighter) => { setTeam(t => (t.length < size ? [...t, f] : t)); setOpen(null); setPlain(false) }
  const lucky = () => { const t = [...team]; while (t.length < size) { const n = pool[Math.floor(Math.random() * pool.length)], s = setsFor(n); if (s.length && !t.some(f => f.num === n)) t.push(toFighter(n, s[Math.floor(Math.random() * s.length)], shiny.has(n))) } setTeam(t) }
  if (!ok) return <Empty>{bad ? <>The battle sets need a connection the first time. <button className="link" onClick={fetchSets}>Try again</button> <button className="link" onClick={onBack}>Back</button></> : 'Loading the battle sets…'}</Empty>
  return (
    <section><h2 className="text-2xl">{title}</h2><p className="mb-3">Choose {size}. The first one goes in first.</p>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><input className="field col-span-2" type="search" placeholder="Search by name or number" aria-label="Search Pokémon" value={q} onChange={e => setQ(e.target.value)} />
        <select className="field" aria-label="Type" value={type} onChange={e => setType(e.target.value)}><option value="">Any type</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <select className="field" aria-label="Generation" value={gen} onChange={e => setGen(e.target.value)}><option value="">All generations</option>{[1, 2, 3, 4].map(g => <option key={g} value={g}>Generation {g}</option>)}<option value="shiny">Shinies we found</option></select></div>
      <div className="mb-3 flex flex-wrap gap-x-5"><button className="link" onClick={lucky} disabled={team.length >= size}>Fill with random picks</button>{!!last?.length && !team.length && <button className="link" onClick={() => setTeam(last.slice(0, size).map(f => ({ ...f, shiny: f.shiny && shiny.has(f.num) })))}>Use my last team</button>}</div>
      {!shown.length && <Empty>No Pokémon match. Clear a filter to see more.</Empty>}
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">{shown.map(n => { const on = team.some(f => f.num === n); return (
        <li key={n} className="[content-visibility:auto] [contain-intrinsic-size:auto_150px]"><button type="button" aria-pressed={on} disabled={on || team.length >= size} onClick={() => setOpen(n)} className={`sheet relative flex h-full w-full flex-col items-center px-1 pb-2 text-center ${on ? 'ring-2 ring-beni' : 'disabled:opacity-55'}`}>
          {shiny.has(n) && <span className="absolute right-1.5 top-1 text-[13px] font-medium text-[#6e5010]">★ Shiny</span>}<MonImage num={n} shiny={shiny.has(n)} className="size-20" /><span className="text-sm font-medium leading-tight">{nameOf(n)}</span><span className="mt-1 flex flex-wrap justify-center gap-1">{speciesOf(n).types.map(t => <Type key={t} t={t} />)}</span></button></li>) })}</ul>
      <div className="sticky bottom-14 z-10 -mx-4 mt-4 border-t border-line bg-paper px-4 py-2 md:bottom-0">
        <ul className="mb-1 flex min-h-12 items-center gap-1">{team.map((f, i) => <li key={f.num}><button aria-label={`Remove ${nameOf(f.num)}`} onClick={() => setTeam(team.filter((_, j) => j !== i))} className="sheet size-12"><MonImage num={f.num} shiny={f.shiny} className="size-full" /></button></li>)}{Array.from({ length: size - team.length }, (_, i) => <li key={'e' + i} className="size-12 rounded border border-dashed border-ink/40" />)}</ul>
        <div className="flex gap-3"><button className="btn" onClick={onBack}>Back</button><button className="btn btn-main flex-1 disabled:opacity-60" disabled={team.length < size} onClick={() => onPick(team)}>{team.length < size ? `${size - team.length} more to choose` : action}</button></div></div>
      <Dialog open={open != null} onClose={() => { setOpen(null); setPlain(false) }} title={open != null ? nameOf(open) : ''}>{open != null && <>
        <div className="mb-3 flex items-center gap-3"><MonImage num={open} shiny={shiny.has(open) && !plain} className="size-24" /><div><p className="flex gap-1">{speciesOf(open).types.map(t => <Type key={t} t={t} />)}</p>{open > LAST ? <p className="mt-1 text-sm">A guest from a later generation, unlocked by finding it.</p> : shiny.has(open) ? <label className="mt-1 flex min-h-11 items-center gap-2"><input type="checkbox" className="tick" checked={!plain} onChange={e => setPlain(!e.target.checked)} />Shiny</label> : null}</div></div>
        <ul className="space-y-3">{setsFor(open).map(c => <SetCard key={c.name + c.from} num={open} c={c} onUse={() => add(toFighter(open, c, shiny.has(open) && !plain))} />)}</ul></>}</Dialog>
    </section>
  )
}
function Plate({ f, half, name, exact }: { f: Mon; half: Scene; name: string; exact: boolean }) {
  const k = f.hp / f.max, ups = Object.entries(f.boosts).filter(([, v]) => v)
  return (
    <div className="w-44 rounded border border-ink/25 bg-card/95 px-2.5 py-1.5 sm:w-56"><p className="flex items-baseline justify-between gap-2 text-[13px] leading-5"><span className="truncate">{name}</span><span role="img" aria-label={`${half.left} of ${half.size} left`} className="flex gap-1">{Array.from({ length: half.size }, (_, i) => <i key={i} className={`size-2 rounded-full border border-beni ${i < half.left ? 'bg-beni' : ''}`} />)}</span></p>
      <p className="truncate font-medium leading-tight">{f.name}</p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${k * 100}%`, background: k > 0.5 ? '#2f5242' : k > 0.2 ? '#a67c2d' : '#a63429' }} /></div>
      <p className="num flex justify-between text-[13px] leading-5"><span className="font-medium text-beni">{STATUS[f.status]}</span><span>{exact ? `${f.hp}/${f.max}` : `${f.hp ? Math.max(1, Math.round(k * 100)) : 0}%`}</span></p>
      {ups.length > 0 && <p className="num flex flex-wrap gap-x-2 text-[13px] leading-4">{ups.map(([s, v]) => <span key={s}>{BOOST[s]} {v > 0 ? '+' : '−'}{Math.abs(v)}</span>)}</p>}</div>
  )
}
/** Shows a match from one side. New events play one line at a time; a tap moves on faster. */
export function Arena({ seed, teams, names, acts, quit, view, asking, onAct, waiting, cover, onOver, onLeave, again, art, end, pause }: { seed: number; teams: [Fighter[], Fighter[]]; names: [string, string]; acts: [string[], string[]]; quit?: [boolean, boolean]; view: Side; asking: boolean; onAct: (a: string) => void; waiting?: string; cover?: React.ReactNode; onOver?: (w: Side | 'draw') => void; onLeave: () => void; again?: () => void; /** The opponent's portrait, for trainers. */ art?: string; /** Replaces the usual ending. */ end?: React.ReactNode; /** Leaving only pauses the match. */ pause?: boolean }) {
  const { ask, say } = useApp(), key = JSON.stringify([acts, quit, view])
  const g = useMemo(() => play(seed, teams, acts, names, view, quit), [seed, key]) // eslint-disable-line
  const [at, setAt] = useState(() => (acts[0].length + acts[1].length ? g.beats.length - 1 : 0)), [swap, setSwap] = useState(false)
  const last = g.beats.length - 1, i = Math.min(at, last), beat = g.beats[i], playing = i < last
  useEffect(() => { if (!playing) return; const t = setTimeout(() => setAt(i + 1), 1250); return () => clearTimeout(t) }, [i, playing])
  useEffect(() => { if (g.winner != null) onOver?.(g.winner) }, [g.winner]) // eslint-disable-line
  const foe = (1 - view) as Side, T = beat.scene[view], F = beat.scene[foe], over = !playing && g.winner != null, my = g.ask[view]
  const choose = (a: string) => { const no = g.check(view, a); if (no) return say(no); setSwap(false); onAct(a) }
  const fighter = (f: Mon | null, s: Side) => f && <div key={`${s}-${f.num}`} className={`transition duration-500 ${f.hp <= 0 ? 'translate-y-10 opacity-0' : ''}`}><div key={i} className={beat.hit === s ? 'hurt' : beat.act === s ? (s === view ? 'lunge' : 'lunge-back') : ''}><MonImage num={f.num} shiny={f.shiny} className={`size-32 sm:size-44 ${s === view ? '-scale-x-100' : ''}`} /></div></div>
  const finished = over && !!end
  useEffect(() => { scrollTo(0, 0) }, [finished])
  if (finished) return <section aria-label="Result" className="mx-auto max-w-2xl py-4">{end}</section>
  const field = [beat.weather, T.field.length ? `Your side: ${T.field.join(', ')}` : '', F.field.length ? `Their side: ${F.field.join(', ')}` : ''].filter(Boolean).join('. ')
  return (
    <section aria-label="Battle" className="mx-auto max-w-2xl">
      <div className="relative h-72 overflow-hidden rounded border border-line bg-[#dfe6e2] sm:h-96">
        <svg aria-hidden viewBox="0 0 400 320" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full"><circle cx="318" cy="62" r="26" fill="#a63429" opacity=".85" /><path d="M20 196 150 84q14-10 28 0l130 112z" fill="#8ea3a6" /><path d="M118 112l32-28q14-10 28 0l32 28-14 9-12-9-14 13-13-13-13 12-12-11z" fill="#fffaf0" /><path d="M0 186q90-26 190-4t210-10v148H0z" fill="#a9b99c" /><path d="M0 232q120-24 230-6t170-8v102H0z" fill="#93a886" /><ellipse cx="296" cy="188" rx="78" ry="15" fill="#c8cfae" /><ellipse cx="98" cy="288" rx="92" ry="19" fill="#c8cfae" /></svg>
        {beat.weather && <div aria-hidden className="absolute inset-0" style={{ background: { Rain: '#2d64a840', Sun: '#e0a02a38', Sandstorm: '#8a6a2a48', Hail: '#ffffff70' }[beat.weather] }} />}
        <div className="absolute right-[8%] top-9 sm:right-[10%]">{fighter(F.on, foe)}</div><div className="absolute bottom-3 left-[5%] sm:bottom-2">{fighter(T.on, view)}</div>
        {F.on && <div className="absolute left-3 top-3"><Plate f={F.on} half={F} name={names[foe]} exact={false} /></div>}{art && !F.on && <img src={art} crossOrigin="anonymous" alt="" className="absolute right-[14%] top-10 h-36 [image-rendering:pixelated]" />}{T.on && <div className="absolute bottom-3 right-3"><Plate f={T.on} half={T} name={names[view]} exact /></div>}
        {cover && !playing && !over && <div className="absolute inset-0 grid place-items-center bg-ink p-6 text-center text-paper">{cover}</div>}
      </div>
      <button type="button" onClick={() => setAt(Math.min(i + 1, last))} className="mt-3 flex min-h-16 w-full items-center justify-between gap-3 rounded border-2 border-ink bg-card px-4 py-2 text-left text-lg leading-snug"><span aria-live="polite">{beat.text}</span>{playing && <span aria-hidden className="text-beni">▼</span>}</button>
      {field && <p className="mt-1.5 text-sm">{field}</p>}
      {over ? <div className="mt-4 text-center"><p className="mb-3 font-display text-3xl font-semibold">{g.winner === 'draw' ? 'It’s a draw!' : `${names[g.winner as Side]} wins!`}</p><button className="btn btn-main" onClick={again}>Battle again</button></div>
        : playing || cover ? null
        : !asking || !my ? <p role="status" className="mt-4 text-center text-lg">{waiting}</p>
        : <div className="mt-3">
            {my.forced || swap ? <><p className="mb-2 font-medium">{my.forced ? 'Who goes in next?' : 'Switching uses your turn.'}</p><ul className="grid grid-cols-2 gap-2">{my.bench.filter(b => !b.active).map(b => <li key={b.n}><button className="btn h-full w-full justify-start gap-2 bg-card text-left disabled:opacity-50" disabled={b.hp <= 0} onClick={() => choose(`switch ${b.n}`)}><MonImage num={b.num} shiny={b.shiny} className="size-12" /><span className="min-w-0 leading-tight">{b.name}<span className="num block text-sm font-normal">{b.hp > 0 ? `${b.hp}/${b.max} ${STATUS[b.status] ?? ''}` : 'Fainted'}</span></span></button></li>)}</ul>{!my.forced && <button className="link" onClick={() => setSwap(false)}>Back to moves</button>}</>
              : <><ul className="grid grid-cols-2 gap-2">{my.moves.map(v => { const x = v.category === 'Status' || !F.on ? 1 : matchup(v.type, F.on.num); return <li key={v.n}><button title={v.about} className="btn h-full min-h-16 w-full flex-col items-start gap-0.5 bg-card text-left disabled:opacity-50" style={{ borderLeft: `6px solid ${TYPE_COLOR[v.type]}` }} disabled={v.off} onClick={() => choose(`move ${v.n}`)}><span className="flex w-full justify-between gap-1 leading-tight"><span>{v.name}</span><span className="num text-[13px] font-normal">{v.pp}</span></span><span className="text-[13px] font-normal leading-tight">{v.type}. {x === 0 ? 'No effect' : x > 1 ? 'Super effective' : x < 1 ? 'Not very effective' : v.category === 'Status' ? 'Status' : v.power ? `Power ${v.power}` : 'Damage varies'}</span></button></li> })}</ul>
                <div className="mt-2 flex items-center gap-3">{my.bench.some(b => !b.active && b.hp > 0) && <button className="btn flex-1 disabled:opacity-50" disabled={my.stuck} onClick={() => setSwap(true)}>{my.stuck ? 'Trapped, can’t switch' : 'Switch Pokémon'}</button>}<p className="flex-1 text-sm leading-tight">{my.ability}<br />{my.item === 'None' ? 'No item' : my.item}</p></div></>}
          </div>}
      <button className="link mt-3 text-sm" onClick={() => (over || pause ? onLeave() : ask('Leave this battle? It will end the match.', 'Leave battle', onLeave))}>{over ? 'Back to the lobby' : pause ? 'Save and leave' : 'Leave battle'}</button>
    </section>
  )
}
function LocalBattle({ start, onDone, onAgain }: { start: Local; onDone: () => void; onAgain: () => void }) {
  const [g, setG] = useState(start), [on, setOn] = useState<Side | null>(null), view = useRef<Side>(0)
  const m = useMemo(() => play(g.seed, g.teams, g.acts, g.names), [g])
  const turn = ([0, 1] as Side[]).find(s => m.need[s] && g.acts[s].length === m.used[s])
  if (on != null) view.current = on
  const act = (a: string) => { const next = { ...g, acts: g.acts.map((l, s) => (s === turn ? [...l, a] : l)) as Local['acts'] }; saveLocal(next); setG(next); setOn(null) }
  return <Arena {...g} view={view.current} asking={on === turn} onAct={act} onLeave={() => { forgetLocalBattle(); onDone() }} again={() => { forgetLocalBattle(); onAgain() }}
    cover={turn != null && on !== turn && <div><p className="mb-1 font-display text-3xl font-semibold">{g.names[turn]}’s turn</p><p className="mb-5">Pass the phone, and no peeking.</p><button className="btn btn-main" onClick={() => setOn(turn)}>I’m {g.names[turn]}</button></div>} />
}
export default function Battle() {
  const { data, store, settings, me, now, sync, say } = useApp(), shared = sync !== 'device', unlocked = shinies(data.settings).size, saved = useOffline()
  const mine = shared ? myGame(data, me) : undefined, rival = mine && rivalOf(data, mine), dare = shared ? challenge(data, me, now) : undefined, tally = score(data, me)
  const [local, setLocal] = useState(loadLocal), [step, setStep] = useState<'' | 'host' | 'join' | 'one' | 'two'>(''), [name, setName] = useState(() => lastName(data, me)), [name2, setName2] = useState(''), [first, setFirst] = useState<Fighter[]>([]), [size, setSize] = useState(3)
  const live = !!(mine || dare || step === 'host')
  // The live connection usually brings the other phone's choice at once. This catches up after a tunnel.
  useEffect(() => { if (!shared) return; const go = () => { if (document.visibilityState === 'visible') void store.catchUp('games') }; go(); const t = setInterval(go, live ? 4000 : 10000); return () => clearInterval(t) }, [store, shared, live])
  const n1 = name.trim() || (shared ? 'Trainer' : 'Player 1'), n2 = name2.trim() || 'Player 2'
  const wrap = (body: React.ReactNode, sub?: React.ReactNode) => <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub={sub}>Pokémon battle</Title>{body}</main>

  if (local) return <main className="px-4 py-4 sm:px-8"><LocalBattle key={local.seed} start={local} onDone={() => setLocal(null)} onAgain={() => { setLocal(null); setStep('one') }} /></main>
  if (mine) {
    const leave = () => store.patch('games', mine.id, { closed: true, quit: !mine.result })
    if (mine.v !== BATTLE_VERSION || (rival && rival.v !== BATTLE_VERSION)) return wrap(<Empty>One of your phones has a different version of the game. Close and reopen the site on both, then start again. <button className="link" onClick={leave}>Leave this battle</button></Empty>)
    if (!rival) {
      if (!mine.host) return wrap(<Empty>That challenge is gone. <button className="link" onClick={leave}>Back to the lobby</button></Empty>)
      return wrap(<div className="sheet p-6 text-center"><div className="flex flex-wrap justify-center">{mine.team.map(f => <MonImage key={f.num} num={f.num} shiny={f.shiny} className="size-24" />)}</div><p role="status" className="mt-2 font-display text-2xl font-semibold">Waiting for your rival</p><p className="mt-1">Ask them to open <b>More, Pokémon battle</b> on their phone{sync === 'offline' || sync === 'error' ? '. No signal right now, so this will send when it returns' : ''}.</p>
        {dare && <p className="mt-4">{dare.name} sent a challenge too. <button className="btn btn-main" onClick={() => { store.remove('games', mine.id); setStep('join') }}>Take theirs instead</button></p>}<button className="link mt-3" onClick={() => store.remove('games', mine.id)}>Cancel the challenge</button></div>)
    }
    const s = sideOf(mine), pair = <T,>(a: T, b: T) => (s === 0 ? [a, b] : [b, a]) as [T, T], raw = pair(mine.name, rival.name), names = (raw[0] === raw[1] ? [raw[0], raw[1] + ' 2'] : raw) as [string, string]
    return <main className="px-4 py-4 sm:px-8"><Online key={mine.game} seed={s === 0 ? mine.seed : rival.seed} teams={pair(mine.team, rival.team)} names={names} acts={pair(mine.acts, rival.acts)} quit={pair(!!mine.quit, !!rival.quit)} view={s} onAct={a => store.patch('games', mine.id, { acts: [...mine.acts, a] })}
      waiting={sync === 'offline' || sync === 'error' ? 'No signal. Your move is saved and will send by itself.' : `Waiting for ${rival.name}`} onOver={w => { if (!mine.result) store.patch('games', mine.id, { result: w === 'draw' ? 'draw' : w === s ? 'won' : 'lost' }) }} onLeave={leave} again={() => { leave(); setStep('host') }} /></main>
  }
  if (step === 'join' && !dare) return wrap(<Empty>That challenge is gone. <button className="link" onClick={() => setStep('')}>Back to the lobby</button></Empty>)
  if (step === 'host' || step === 'join') return wrap(<Picker key={step} size={step === 'join' ? dare!.size : size} last={lastTeam(data, me)} title="Your team" action={step === 'join' ? 'Start the battle' : 'Send the challenge'} onBack={() => setStep('')} onPick={t => {
    if (step === 'join' && dare!.v !== BATTLE_VERSION) return say('Your phones have different versions. Reopen the site on both.')
    store.put('games', newHalf(me, n1, t, step === 'join' ? dare : undefined)); setStep('') }} />)
  if (step === 'one') return wrap(<Picker key="one" size={size} title={`${n1}’s team`} action={`Next, ${n2}`} onBack={() => setStep('')} onPick={t => { setFirst(t); setStep('two') }} />)
  if (step === 'two') return wrap(<Picker key="two" size={size} title={`${n2}’s team`} action="Start the battle" onBack={() => setStep('one')} onPick={t => { const g: Local = { v: BATTLE_VERSION, seed: newSeed(), teams: [first, t], names: [n1, n1 === n2 ? n2 + ' 2' : n2], acts: [[], []] }; saveLocal(g); setLocal(g); setStep('') }} />)
  return wrap(
    <div className="grid gap-5 md:grid-cols-2">
      <div role="group" aria-label="Team size" className="flex items-center gap-2 md:col-span-2"><span>Team size</span>{[3, 6].map(n => <button key={n} aria-pressed={size === n} className={`btn ${size === n ? 'bg-ink text-paper hover:bg-ink' : ''}`} onClick={() => setSize(n)}>{n} each</button>)}</div>
      {shared && <section className="sheet p-5"><h2 className="text-2xl">Two phones</h2><p className="mb-4 mt-1">You each choose in secret, then watch the turn play out. If the signal drops, your move sends when it returns.</p><label className="block"><span className="text-sm">Your trainer name</span><input className="field mt-1" maxLength={12} value={name} onChange={e => setName(e.target.value)} /></label>
        {dare ? <div className="mt-4 border-t border-line pt-4"><p className="mb-2 text-lg font-medium">{dare.name} challenges you!</p><p className="mb-2">Teams of {dare.size}.</p><button className="btn btn-main w-full" onClick={() => setStep('join')}>Accept the challenge</button></div> : <button className="btn btn-main mt-4 w-full" onClick={() => setStep('host')}>Challenge the other phone</button>}
        {tally.won + tally.lost > 0 && <p className="num mt-3">Your record: {tally.won} won, {tally.lost} lost</p>}</section>}
      <section className="sheet p-5"><h2 className="text-2xl">One phone</h2><p className="mb-4 mt-1">Pass it back and forth. Works with no signal at all.</p><div className="grid grid-cols-2 gap-3"><label><span className="text-sm">First player</span><input className="field mt-1" maxLength={12} value={name} onChange={e => setName(e.target.value)} /></label><label><span className="text-sm">Second player</span><input className="field mt-1" maxLength={12} value={name2} onChange={e => setName2(e.target.value)} /></label></div><button className="btn mt-4 w-full" onClick={() => setStep('one')}>Play on this phone</button></section>
      <a href="#/gyms" className="sheet flex flex-wrap items-center justify-between gap-3 p-5 md:col-span-2"><span><span className="block font-display text-2xl font-semibold">Gym challenge</span>Play alone against the gym leaders and champions of four regions.</span><span className="link">Open</span></a>
      <div className="space-y-2 md:col-span-2"><p><a className="link" href="#/dex">Shinies unlocked: {unlocked}</a>. Each hidden Pokémon you find in the app unlocks its shiny.</p>
        {saved.total > 0 && <p role="status">{saved.done >= saved.total ? 'Saved on this phone for playing with no signal.' : saved.running ? `Saving for no signal: ${saved.done} of ${saved.total}. Keep this open for a moment.` : `Partly saved for no signal: ${saved.done} of ${saved.total}. Reopen the site with a connection to finish.`}</p>}
        <p className="text-sm text-ink/75">Generation 4 rules at level 100 with perfect IVs, run by the open-source Pokémon Showdown simulator. Sets are © Smogon and its contributors, read from the pkmn collection. Sprites from PokéAPI. Pokémon is © Nintendo, Creatures and GAME FREAK. A private fan extra for {settings.heading}, not an official product.</p></div>
    </div>, 'Every Pokémon from generations 1 to 4, with real stats and competitive sets.')
}
function Online(p: Omit<React.ComponentProps<typeof Arena>, 'asking'>) {
  const m = useMemo(() => play(p.seed, p.teams, p.acts, p.names, p.view, p.quit), [p.seed, JSON.stringify([p.acts, p.quit])]) // eslint-disable-line
  return <Arena {...p} asking={m.need[p.view] && p.acts[p.view].length === m.used[p.view]} />
}
