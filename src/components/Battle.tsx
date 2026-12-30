import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { BATTLE_VERSION, canAct, HEALS, matchup, play, profile, TYPE_COLOR, type Act, type Fighter, type Side, type Team } from '../lib/battle'
import { challenge, lastName, myGame, newHalf, rivalOf, score, sideOf } from '../lib/games'
import { MONS } from '../lib/hidden'
import { Sprite } from './Hidden'
import { Empty, Title } from './ui'

const mon = (id: number) => MONS.find(m => m.id === id)!, nameOf = (id: number) => mon(id).name
const Type = ({ t }: { t: string }) => <span className="rounded-sm px-1.5 text-[13px] font-medium leading-5 text-white" style={{ background: TYPE_COLOR[t] }}>{t}</span>
const LOCAL = 'winter-escape:local-battle'
type Local = { v: number; seed: number; teams: [number[], number[]]; names: [string, string]; acts: [Act[], Act[]] }
export const forgetLocalBattle = () => { try { localStorage.removeItem(LOCAL) } catch { /* storage blocked */ } }
const loadLocal = (): Local | null => { try { const g = JSON.parse(localStorage.getItem(LOCAL) ?? 'null'); return g?.v === BATTLE_VERSION ? g : null } catch { return null } }
const saveLocal = (g: Local) => { try { localStorage.setItem(LOCAL, JSON.stringify(g)) } catch { /* the match still works, it just will not survive a reload */ } }

function Picker({ found, size, title, action, onPick, onBack }: { found: number[]; size: number; title: string; action: string; onPick: (ids: number[]) => void; onBack: () => void }) {
  const [team, setTeam] = useState<number[]>([])
  const toggle = (id: number) => setTeam(t => (t.includes(id) ? t.filter(x => x !== id) : t.length < size ? [...t, id] : t))
  return (
    <section><h2 className="text-2xl">{title}</h2><p className="mb-4">Choose {size}. The first one you tap goes in first.</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">{found.map(id => { const n = team.indexOf(id), p = profile(id); return (
        <li key={id}><button type="button" aria-pressed={n >= 0} onClick={() => toggle(id)} className={`sheet relative flex h-full w-full flex-col items-center px-1 pb-2 text-center ${n >= 0 ? 'ring-2 ring-beni' : team.length >= size ? 'opacity-55' : ''}`}>
          {n >= 0 && <b className="num absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-beni text-sm text-white">{n + 1}</b>}<Sprite m={mon(id)} /><span className="text-sm font-medium leading-tight">{nameOf(id)}</span><span className="mt-1 flex flex-wrap justify-center gap-1">{p.types.map(t => <Type key={t} t={t} />)}</span></button></li>) })}</ul>
      <div className="sticky bottom-14 mt-4 flex gap-3 bg-paper py-3 md:bottom-0"><button className="btn" onClick={onBack}>Back</button><button className="btn btn-main flex-1" disabled={team.length < size} onClick={() => onPick(team)}>{team.length < size ? `${size - team.length} more to choose` : action}</button></div>
    </section>
  )
}
function Plate({ f, team, name }: { f: Fighter; team: Team; name: string }) {
  const k = f.hp / f.max
  return (
    <div className="w-44 rounded border border-ink/25 bg-card/95 px-2.5 py-1.5 sm:w-56"><p className="flex items-baseline justify-between gap-2 text-[13px] leading-5"><span className="truncate">{name}</span><span aria-label={`${team.mons.filter(x => x.hp > 0).length} of ${team.mons.length} left`} className="flex gap-1">{team.mons.map((x, i) => <i key={i} className={`size-2 rounded-full border border-beni ${x.hp > 0 ? 'bg-beni' : ''}`} />)}</span></p>
      <p className="truncate font-medium leading-tight">{nameOf(f.id)}</p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${k * 100}%`, background: k > 0.5 ? '#2f5242' : k > 0.2 ? '#a67c2d' : '#a63429' }} /></div>
      <p className="num flex justify-between text-[13px] leading-5"><span>{f.status === 'burn' ? 'Burned' : f.status === 'par' ? 'Paralyzed' : ''}</span><span>{f.hp}/{f.max}</span></p></div>
  )
}
/** Shows a match from one side. New events play one line at a time; a tap moves on faster. */
function Arena({ seed, teams, names, acts, quit, view, asking, onAct, waiting, cover, onOver, onLeave, again }: { seed: number; teams: [number[], number[]]; names: [string, string]; acts: [Act[], Act[]]; quit?: [boolean, boolean]; view: Side; asking: boolean; onAct: (a: Act) => void; waiting?: string; cover?: React.ReactNode; onOver?: (w: Side) => void; onLeave: () => void; again: () => void }) {
  const { ask } = useApp(), key = JSON.stringify([acts, quit])
  const g = useMemo(() => play(seed, teams, acts, names, nameOf, quit), [seed, key]) // eslint-disable-line
  const [at, setAt] = useState(() => (acts[0].length + acts[1].length ? g.beats.length - 1 : 0)), [swap, setSwap] = useState(false)
  const last = g.beats.length - 1, i = Math.min(at, last), beat = g.beats[i], playing = i < last
  useEffect(() => { if (!playing) return; const t = setTimeout(() => setAt(i + 1), 1400); return () => clearTimeout(t) }, [i, playing])
  useEffect(() => { if (g.winner != null) onOver?.(g.winner) }, [g.winner]) // eslint-disable-line
  const foe = (1 - view) as Side, T = beat.scene[view], F = beat.scene[foe], me = T.mons[T.on], they = F.mons[F.on], forced = me.hp <= 0, over = !playing && g.winner != null
  const p = profile(me.id), theirTypes = profile(they.id).types, choose = (a: Act) => { setSwap(false); onAct(a) }
  const fighter = (f: Fighter, s: Side) => <div key={`${s}-${f.id}-${beat.scene[s].on}`} className={`transition duration-500 ${f.hp <= 0 ? 'translate-y-10 opacity-0' : ''}`}><div key={i} className={beat.hit === s ? 'hurt' : beat.act === s ? (s === view ? 'lunge' : 'lunge-back') : ''}><Sprite m={mon(f.id)} className={`size-32 sm:size-44 ${s === view ? '-scale-x-100' : ''}`} /></div></div>
  return (
    <section aria-label="Battle" className="mx-auto max-w-2xl">
      <div className="relative h-72 overflow-hidden rounded border border-line bg-[#dfe6e2] sm:h-96">
        <svg aria-hidden viewBox="0 0 400 320" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full"><circle cx="318" cy="62" r="26" fill="#a63429" opacity=".85" /><path d="M20 196 150 84q14-10 28 0l130 112z" fill="#8ea3a6" /><path d="M118 112l32-28q14-10 28 0l32 28-14 9-12-9-14 13-13-13-13 12-12-11z" fill="#fffaf0" /><path d="M0 186q90-26 190-4t210-10v148H0z" fill="#a9b99c" /><path d="M0 232q120-24 230-6t170-8v102H0z" fill="#93a886" /><ellipse cx="296" cy="188" rx="78" ry="15" fill="#c8cfae" /><ellipse cx="98" cy="288" rx="92" ry="19" fill="#c8cfae" /></svg>
        <div className="absolute left-3 top-3"><Plate f={they} team={F} name={names[foe]} /></div><div className="absolute bottom-3 right-3"><Plate f={me} team={T} name={names[view]} /></div>
        <div className="absolute right-[8%] top-9 sm:right-[10%] sm:top-9">{fighter(they, foe)}</div><div className="absolute bottom-3 left-[5%] sm:bottom-2">{fighter(me, view)}</div>
        {cover && !playing && !over && <div className="absolute inset-0 grid place-items-center bg-ink p-6 text-center text-paper">{cover}</div>}
      </div>
      <button type="button" onClick={() => setAt(Math.min(i + 1, last))} className="mt-3 flex min-h-16 w-full items-center justify-between gap-3 rounded border-2 border-ink bg-card px-4 py-2 text-left text-lg"><span aria-live="polite">{beat.text}</span>{playing && <span aria-hidden className="text-beni">▼</span>}</button>
      {over ? <div className="mt-4 text-center"><p className="mb-3 font-display text-3xl font-semibold">{names[g.winner!]} wins!</p><div className="flex justify-center gap-3"><button className="btn btn-main" onClick={again}>Battle again</button></div></div>
        : playing || cover ? null
        : !asking ? <p role="status" className="mt-4 text-center text-lg">{waiting}</p>
        : <div className="mt-3">
            {forced || swap ? <><p className="mb-2 font-medium">{forced ? 'Who goes in next?' : 'Switching uses your turn.'}</p><ul className="grid grid-cols-2 gap-2">{T.mons.map((f, n) => n !== T.on && <li key={n}><button className="btn h-full w-full justify-start gap-2 bg-card text-left disabled:opacity-50" disabled={f.hp <= 0} onClick={() => choose({ t: 'switch', i: n })}><Sprite m={mon(f.id)} className="size-12" /><span className="min-w-0 leading-tight">{nameOf(f.id)}<span className="num block text-sm font-normal">{f.hp > 0 ? `${f.hp}/${f.max}` : 'Fainted'}</span></span></button></li>)}</ul>{!forced && <button className="link" onClick={() => setSwap(false)}>Back to moves</button>}</>
              : <><ul className="grid grid-cols-2 gap-2">{p.moves.map((v, n) => { const x = matchup(v.type, theirTypes); return <li key={v.name}><button className="btn h-full min-h-16 w-full flex-col items-start gap-0.5 bg-card text-left disabled:opacity-50" style={{ borderLeft: `6px solid ${TYPE_COLOR[v.type]}` }} disabled={!canAct(g.teams, view, false, { t: 'move', i: n })} onClick={() => choose({ t: 'move', i: n })}><span className="leading-tight">{v.name}</span><span className="text-[13px] font-normal leading-tight">{v.type}. {v.heal ? `${me.heals} of ${HEALS} left` : !v.power ? (v.up ? 'Powers you up' : v.gives === 'burn' ? 'Burns' : 'Paralyzes') : x === 0 ? 'No effect' : x > 1 ? 'Super effective' : x < 1 ? 'Not very effective' : v.first ? 'Goes first' : `Power ${v.power}`}</span></button></li> })}</ul>
                {T.mons.some((f, n) => n !== T.on && f.hp > 0) && <button className="btn mt-2 w-full" onClick={() => setSwap(true)}>Switch Pokémon</button>}</>}
          </div>}
      <button className="link mt-3 text-sm" onClick={() => (over ? onLeave() : ask('Leave this battle? It will end the match.', 'Leave battle', onLeave))}>{over ? 'Back to the lobby' : 'Leave battle'}</button>
    </section>
  )
}
function LocalBattle({ start, onDone, onAgain }: { start: Local; onDone: () => void; onAgain: () => void }) {
  const [g, setG] = useState(start), [ready, setReady] = useState<Side | null>(null)
  const m = useMemo(() => play(g.seed, g.teams, g.acts, g.names, nameOf), [g])
  const turn = ([0, 1] as Side[]).find(s => m.need[s] && g.acts[s].length === m.used[s]), view = useRef<Side>(0)
  if (ready != null) view.current = ready
  const act = (a: Act) => { const acts = g.acts.map((l, s) => (s === turn ? [...l, a] : l)) as Local['acts'], next = { ...g, acts }; saveLocal(next); setG(next); setReady(null) }
  return <Arena {...g} view={view.current} asking={ready === turn} onAct={act} onLeave={() => { forgetLocalBattle(); onDone() }} again={() => { forgetLocalBattle(); onAgain() }}
    cover={turn != null && ready !== turn && <div><p className="mb-1 font-display text-3xl font-semibold">{g.names[turn]}’s turn</p><p className="mb-5">Pass the phone, and no peeking.</p><button className="btn btn-main" onClick={() => setReady(turn)}>I’m {g.names[turn]}</button></div>} />
}
export default function Battle() {
  const { data, store, settings, me, now, sync, say } = useApp(), shared = sync !== 'device'
  const found = MONS.filter(m => data.settings[m.key]).map(m => m.id), size = Math.min(3, found.length)
  const mine = shared ? myGame(data, me) : undefined, rival = mine && rivalOf(data, mine), dare = shared ? challenge(data, me, now) : undefined, tally = score(data, me)
  const [local, setLocal] = useState(loadLocal), [step, setStep] = useState<'' | 'host' | 'join' | 'one' | 'two'>(''), [name, setName] = useState(() => lastName(data, me)), [name2, setName2] = useState(''), [first, setFirst] = useState<number[]>([])
  const live = !!(mine || dare || step === 'host')
  // The live connection usually brings the other phone's choice at once. This catches up after a tunnel.
  useEffect(() => { if (!shared) return; const go = () => { if (document.visibilityState === 'visible') void store.catchUp('games') }; go(); const t = setInterval(go, live ? 4000 : 10000); return () => clearInterval(t) }, [store, shared, live])
  const n1 = name.trim() || (shared ? 'Trainer' : 'Player 1'), n2 = name2.trim() || 'Player 2'
  const wrap = (body: React.ReactNode, sub?: React.ReactNode) => <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8"><Title sub={sub}>Pokémon battle</Title>{body}</main>

  if (local) return <main className="px-4 py-4 sm:px-8"><LocalBattle key={local.seed} start={local} onDone={() => setLocal(null)} onAgain={() => { setLocal(null); setStep('one') }} /></main>
  if (mine) {
    const leave = () => store.patch('games', mine.id, { closed: true, quit: !mine.result })
    if (!rival) {
      if (!mine.host) return wrap(<Empty>That challenge is gone. <button className="link" onClick={leave}>Back to the lobby</button></Empty>)
      return wrap(<div className="sheet p-6 text-center"><div className="flex justify-center">{mine.team.map(id => <Sprite key={id} m={mon(id)} className="size-24" />)}</div><p role="status" className="mt-2 font-display text-2xl font-semibold">Waiting for your rival</p><p className="mt-1">Ask them to open <b>More, Pokémon battle</b> on their phone{sync === 'offline' || sync === 'error' ? '. No signal right now, so this will send when it returns' : ''}.</p>
        {dare && <p className="mt-4">{dare.name} sent a challenge too. <button className="btn btn-main" onClick={() => { store.remove('games', mine.id); setStep('join') }}>Take theirs instead</button></p>}<button className="link mt-3" onClick={() => store.remove('games', mine.id)}>Cancel the challenge</button></div>)
    }
    if (rival.v !== BATTLE_VERSION || mine.v !== BATTLE_VERSION) return wrap(<Empty>One of your phones has an older version of the game. Close and reopen the site on both, then start again. <button className="link" onClick={leave}>Leave this battle</button></Empty>)
    const s = sideOf(mine), pair = <T,>(a: T, b: T) => (s === 0 ? [a, b] : [b, a]) as [T, T], names = pair(mine.name, rival.name === mine.name ? rival.name + ' 2' : rival.name)
    const acts = pair(mine.acts, rival.acts), teams = pair(mine.team, rival.team), quit = pair(!!mine.quit, !!rival.quit), seed = s === 0 ? mine.seed : rival.seed, m = play(seed, teams, acts, names, nameOf, quit)
    const asking = m.need[s] && mine.acts.length === m.used[s]
    return <main className="px-4 py-4 sm:px-8"><Arena key={mine.game} seed={seed} teams={teams} names={names} acts={acts} quit={quit} view={s} asking={asking} onAct={a => store.patch('games', mine.id, { acts: [...mine.acts, a] })}
      waiting={sync === 'offline' || sync === 'error' ? 'No signal. Your move is saved and will send by itself.' : `Waiting for ${rival.name}`} onOver={w => { if (!mine.result) store.patch('games', mine.id, { result: w === s ? 'won' : 'lost' }) }} onLeave={leave} again={() => { leave(); setStep('host') }} /></main>
  }
  if (!found.length) return wrap(<Empty>Find a hidden Pokémon first. Look along the bottom of the photos and at the end of each page.</Empty>)
  if (step === 'join' && !dare) return wrap(<Empty>That challenge is gone. <button className="link" onClick={() => setStep('')}>Back to the lobby</button></Empty>)
  if (step === 'host' || step === 'join') return wrap(<Picker key={step} found={found} size={step === 'join' ? Math.min(dare!.size, found.length) : size} title="Your team" action={step === 'join' ? 'Start the battle' : 'Send the challenge'} onBack={() => setStep('')} onPick={ids => {
    if (step === 'join' && dare!.v !== BATTLE_VERSION) return say('Your phones have different versions. Reopen the site on both.')
    store.put('games', newHalf(me, n1, ids, step === 'join' ? dare : undefined)); setStep('') }} />)
  if (step === 'one') return wrap(<Picker key="one" found={found} size={size} title={`${n1}’s team`} action={`Next, ${n2}`} onBack={() => setStep('')} onPick={ids => { setFirst(ids); setStep('two') }} />)
  if (step === 'two') return wrap(<Picker key="two" found={found} size={size} title={`${n2}’s team`} action="Start the battle" onBack={() => setStep('one')} onPick={ids => { const g: Local = { v: BATTLE_VERSION, seed: Math.floor(Math.random() * 2 ** 31), teams: [first, ids], names: [n1, n1 === n2 ? n2 + ' 2' : n2], acts: [[], []] }; saveLocal(g); setLocal(g); setStep('') }} />)
  return wrap(
    <div className="grid gap-5 md:grid-cols-2">
      {shared && <section className="sheet p-5"><h2 className="text-2xl">Two phones</h2><p className="mb-4 mt-1">You each choose in secret, then watch the turn play out. If the signal drops, your move sends when it returns.</p><label className="block"><span className="text-sm">Your trainer name</span><input className="field mt-1" maxLength={12} value={name} onChange={e => setName(e.target.value)} /></label>
        {dare ? <div className="mt-4 border-t border-line pt-4"><p className="mb-2 text-lg font-medium">{dare.name} challenges you!</p><button className="btn btn-main w-full" onClick={() => setStep('join')}>Accept the challenge</button></div> : <button className="btn btn-main mt-4 w-full" onClick={() => setStep('host')}>Challenge the other phone</button>}
        {tally.won + tally.lost > 0 && <p className="num mt-3">Your record: {tally.won} won, {tally.lost} lost</p>}</section>}
      <section className="sheet p-5"><h2 className="text-2xl">One phone</h2><p className="mb-4 mt-1">Pass it back and forth. Works with no signal at all.</p><div className="grid grid-cols-2 gap-3"><label><span className="text-sm">First player</span><input className="field mt-1" maxLength={12} value={name} onChange={e => setName(e.target.value)} /></label><label><span className="text-sm">Second player</span><input className="field mt-1" maxLength={12} value={name2} onChange={e => setName2(e.target.value)} /></label></div><button className="btn mt-4 w-full" onClick={() => setStep('one')}>Play on this phone</button></section>
      <p className="text-sm text-ink/75 md:col-span-2">You share every Pokémon either of you has found: {found.length} so far. Stats are evened out so any favorite can win. Sprites from PokéAPI. Pokémon is © Nintendo, Creatures and GAME FREAK. A private fan extra for {settings.heading}, not an official product.</p>
    </div>, 'Battle with the Pokémon you have found.')
}
export function ChallengeBar() {
  const { data, me, now, sync } = useApp(), d = sync === 'device' || myGame(data, me) ? undefined : challenge(data, me, now)
  return d ? <a href="#/battle" className="noprint block bg-beni px-4 py-2.5 text-center font-medium text-white underline underline-offset-4">{d.name} challenges you to a Pokémon battle</a> : null
}
