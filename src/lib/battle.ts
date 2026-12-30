/**
 * Battles run on Pokémon Showdown's own simulator (@pkmn/sim, MIT) with generation 4 rules. A match is worked out from
 * a seed, two teams and each side's list of choices, so both phones always reach the same result and a choice made
 * without signal can simply arrive later. Raise BATTLE_VERSION (in games.ts) whenever the simulator or the rules change.
 */
import { Battle, Dex } from '@pkmn/sim'
import { LogFormatter } from '@pkmn/view'
import type { Fighter, Side } from './games'

export const dex = Dex.forGen(4)
export interface Mon { num: number; name: string; shiny: boolean; hp: number; max: number; status: string; boosts: Record<string, number> }
export interface Half { on: Mon | null; left: number; size: number; field: string[] }
/** One line of the story, with the scene as it stands at that moment. */
export interface Beat { text: string; scene: [Half, Half]; weather: string; turn: number; hit?: Side; act?: Side }
export interface MoveChoice { n: number; name: string; type: string; pp: number; max: number; off: boolean; power: number; accuracy: number | true; category: string; about: string }
export interface Bench { n: number; num: number; name: string; shiny: boolean; hp: number; max: number; status: string; active: boolean }
export interface Ask { forced: boolean; stuck: boolean; moves: MoveChoice[]; bench: Bench[]; item: string; ability: string }
export interface Match { beats: Beat[]; need: [boolean, boolean]; used: [number, number]; winner: Side | 'draw' | null; ask: [Ask | null, Ask | null]; /** Tests a choice before it is saved. Returns the reason when the rules forbid it. */ check(side: Side, act: string): string | null; battle: Battle }

const RULES = 'gen4customgame@@@Sleep Clause Mod,Freeze Clause Mod', IDS = ['p1', 'p2'] as const
const PERFECT = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }
export const TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy']
export const TYPE_COLOR: Record<string, string> = { Normal: '#6b675c', Fire: '#b5451b', Water: '#2d64a8', Electric: '#80640a', Grass: '#3b7431', Ice: '#2b7480', Fighting: '#96302a', Poison: '#7c3c86', Ground: '#85612a', Flying: '#5a62a6', Psychic: '#b53561', Bug: '#667214', Rock: '#75682e', Ghost: '#5b4a80', Dragon: '#5038b4', Dark: '#4f4038', Steel: '#5b6472', Fairy: '#a8477c', '???': '#6b675c' }
const byNum = new Map<number, string>(); for (const s of dex.species.all()) if (s.num > 0 && !s.forme && !byNum.has(s.num)) byNum.set(s.num, s.id)
export const speciesOf = (num: number) => dex.species.get(byNum.get(num))
/** The simulator files every Hidden Power under one id, which would lose its type. */
export const moveKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
export const moveOf = (id: string) => dex.moves.get(id)
const clean = (s: string) => s.replace(/[|,\n]/g, '').trim() || 'Trainer'
/** A typed Hidden Power keeps its listed type even with perfect IVs. */
const seedOf = (n: number) => [n & 0xffff, (n >>> 16) & 0xffff, (n * 7 + 1) & 0xffff, (n * 13 + 5) & 0xffff] as [number, number, number, number]
export const LEVEL = 100
export function statsOf(f: Pick<Fighter, 'num' | 'nature' | 'evs'>) {
  const b = speciesOf(f.num).baseStats, nature = dex.natures.get(f.nature)
  return (['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const).map(k => {
    const core = Math.floor((2 * b[k] + 31 + Math.floor((f.evs[k] ?? 0) / 4)) * LEVEL / 100)
    return k === 'hp' ? (f.num === 292 ? 1 : core + LEVEL + 10) : Math.floor((core + 5) * (nature.plus === k ? 1.1 : nature.minus === k ? 0.9 : 1))
  })
}
export const matchup = (type: string, num: number) => { const types = speciesOf(num).types; return dex.getImmunity(type, types) ? 2 ** dex.getEffectiveness(type, types) : 0 }

const WEATHER: Record<string, string> = { RainDance: 'Rain', SunnyDay: 'Sun', Sandstorm: 'Sandstorm', Hail: 'Hail' }
const QUIET = new Set(['', 't:', 'gametype', 'player', 'gen', 'tier', 'rule', 'raw', 'teamsize', 'start', 'upkeep', 'debug', 'inactive', 'rated', 'clearpoke', 'poke', 'teampreview'])
function parse(line: string) { const args: string[] = [], kw: Record<string, string | true> = {}; for (const x of line.split('|').slice(1)) { const m = args.length ? /^\[([a-z]+)\]\s?(.*)$/i.exec(x) : null; if (m) kw[m[1]] = m[2] || true; else args.push(x) } return { args, kw } }

/** Turns the simulator's log into lines to show, as seen from one side. */
function tell(log: { lines: string[]; sizes: number[] }, view: Side): Beat[] {
  const words = new LogFormatter(IDS[view]), beats: Beat[] = [], { lines, sizes } = log
  let scene: [Half, Half] = [0, 1].map(i => ({ on: null, left: sizes[i], size: sizes[i], field: [] })) as never, weather = '', turn = 0
  const side = (ident = ''): Side => (ident.startsWith('p2') ? 1 : 0), copy = () => structuredClone(scene)
  const hp = (m: Mon, cond: string) => { const [n, status = ''] = cond.split(' '), [a, b] = n.split('/'); m.hp = Number(a); if (b) m.max = Number(b); m.status = status === 'fnt' ? '' : status }
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    if (line.startsWith('|split|')) { line = lines[i + 1]; i += 2 } // the exact line, then the public one
    const { args, kw } = parse(line), [cmd, who, a, b] = args, s = side(who), half = scene[s], on = half?.on
    if (!cmd || QUIET.has(cmd)) continue
    if (cmd === 'turn') { turn = Number(who); continue }
    let hit: Side | undefined, act: Side | undefined
    if (cmd === 'switch' || cmd === 'drag' || cmd === 'replace') { const sp = dex.species.get(a.split(',')[0]); half.on = { num: sp.num, name: sp.baseSpecies || sp.name, shiny: /, shiny/.test(a), hp: 0, max: 1, status: '', boosts: {} }; if (b) hp(half.on, b); act = s }
    else if (cmd === '-damage' && on) { hp(on, a); hit = s }
    else if ((cmd === '-heal' || cmd === '-sethp') && on) hp(on, a)
    else if (cmd === 'move') act = s
    else if (cmd === 'faint' && on) { on.hp = 0; half.left-- }
    else if (cmd === '-status' && on) on.status = a
    else if (cmd === '-curestatus' && on && !/^p\d: /.test(who)) on.status = ''
    else if (cmd === '-cureteam' && on) on.status = ''
    else if (cmd === '-boost' && on) on.boosts[a] = Math.min(6, (on.boosts[a] ?? 0) + Number(b))
    else if (cmd === '-unboost' && on) on.boosts[a] = Math.max(-6, (on.boosts[a] ?? 0) - Number(b))
    else if (cmd === '-setboost' && on) on.boosts[a] = Number(b)
    else if (cmd === '-clearboost' && on) on.boosts = {}
    else if (cmd === '-clearallboost') scene.forEach(h => { if (h.on) h.on.boosts = {} })
    else if (cmd === '-clearnegativeboost' && on) on.boosts = Object.fromEntries(Object.entries(on.boosts).filter(([, v]) => v > 0))
    else if (cmd === '-clearpositiveboost' && on) on.boosts = Object.fromEntries(Object.entries(on.boosts).filter(([, v]) => v < 0))
    else if (cmd === '-invertboost' && on) on.boosts = Object.fromEntries(Object.entries(on.boosts).map(([k, v]) => [k, -v]))
    else if (cmd === '-copyboost' && on) on.boosts = { ...scene[side(a)].on?.boosts }
    else if (cmd === '-swapboost' && on) { const o = scene[side(a)].on!, keys = b ? b.split(', ') : ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion']; for (const k of keys) [on.boosts[k], o.boosts[k]] = [o.boosts[k] ?? 0, on.boosts[k] ?? 0] }
    else if (cmd === '-transform' && on) { const o = scene[side(a)].on!; on.num = o.num; on.shiny = o.shiny; on.boosts = { ...o.boosts } }
    else if (cmd === '-weather') weather = WEATHER[who] ?? ''
    else if (cmd === '-sidestart') half.field = [...half.field, a.replace(/^move: /, '')]
    else if (cmd === '-sideend') half.field = half.field.filter(x => x !== a.replace(/^move: /, ''))
    // Weather that simply carries on is shown above the scene instead of being told every turn.
    if (cmd === '-weather' && kw.upkeep) continue
    let text = ''
    try { text = words.formatText(args as never, kw as never) } catch { /* an event with no wording still moves the scene on */ }
    text = text.replace(/\*\*/g, '').split('\n').map(x => x.trim().replace(/^\((.*)\)$/, '$1').replace(/^\[(.*)\]$/, '$1:')).filter(x => x && !/^==/.test(x)).join(' ').replace(/:$/, '!')
    const last = beats.at(-1), plain = cmd === '-damage' && / was hurt!$/.test(text)
    // A plain hit belongs with the line before it, unless that line already showed one.
    if (last && (!text || plain)) { if (hit != null && last.hit == null && last.act != null) beats.push({ ...last, scene: copy(), act: undefined, hit }); else if (hit != null && last.hit == null) Object.assign(last, { scene: copy(), hit }); else Object.assign(last, { scene: copy(), weather }); continue }
    if (text) beats.push({ text, scene: copy(), weather, turn, hit, act })
  }
  return beats
}
function ask(battle: Battle, s: Side): Ask | null {
  const side = battle.sides[s], q = side.activeRequest as any
  if (!q || q.wait || battle.ended) return null
  const mine = side.active[0]
  return {
    forced: !!q.forceSwitch, stuck: !!q.active?.[0]?.trapped, item: mine?.item ? dex.items.get(mine.item).name : 'None', ability: mine ? dex.abilities.get(mine.ability).name : '',
    moves: (q.active?.[0]?.moves ?? []).map((m: any, i: number) => { const hidden = m.id === 'hiddenpower' && mine ? mine.hpType : '', d = dex.moves.get(m.id + hidden.toLowerCase()); return { n: i + 1, name: d.id === 'hiddenpower' ? d.name : m.move, type: d.id === 'judgment' && mine ? mine.types[0] : d.type, pp: m.pp ?? 1, max: m.maxpp ?? 1, off: !!m.disabled || m.pp === 0, power: d.basePower, accuracy: d.accuracy, category: d.category, about: d.shortDesc } }),
    bench: side.pokemon.map((p, i) => ({ n: i + 1, num: p.species.num, name: p.species.baseSpecies, shiny: !!p.set.shiny, hp: p.hp, max: p.maxhp, status: p.status, active: p.isActive })),
  }
}
export function play(seed: number, teams: [Fighter[], Fighter[]], acts: [string[], string[]], names: [string, string], view: Side = 0, quit: [boolean, boolean] = [false, false]): Match {
  const team = (t: Fighter[]) => t.map(f => ({ name: speciesOf(f.num).name, species: speciesOf(f.num).name, moves: [...f.moves], item: f.item, ability: f.ability, nature: f.nature, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...f.evs }, ivs: PERFECT, level: LEVEL, shiny: f.shiny, gender: '' }))
  const calls = names.map(clean) as [string, string]; if (calls[0] === calls[1]) calls[1] += ' 2'
  const battle = new Battle({ formatid: RULES as never, seed: seedOf(seed) as never, p1: { name: calls[0], team: team(teams[0]) }, p2: { name: calls[1], team: team(teams[1]) } })
  const used: [number, number] = [0, 0], open = (s: Side) => { const q = battle.sides[s].activeRequest as any; return !battle.ended && !!q && !q.wait && !battle.sides[s].isChoiceDone() }
  for (;;) {
    const turn = ([0, 1] as Side[]).filter(open)
    if (!turn.length || turn.some(s => acts[s].length <= used[s])) break
    // A choice that the rules refuse never stops the match: the simulator picks the first one that works.
    for (const s of turn) { const a = acts[s][used[s]++]; if (!battle.choose(IDS[s], a)) battle.choose(IDS[s], 'default') }
  }
  const need: [boolean, boolean] = [open(0), open(1)], asks: Match['ask'] = [ask(battle, 0), ask(battle, 1)]
  let left = '', story: Beat[] | undefined
  // Told only when shown, since the computer's side looks ahead many times without needing the words.
  const beats = () => { if (!story) { story = tell(log, view); if (left) story.push({ ...story.at(-1)!, text: left, hit: undefined, act: undefined }) } return story }
  let winner: Match['winner'] = battle.ended ? (battle.winner === calls[0] ? 0 : battle.winner === calls[1] ? 1 : 'draw') : null
  if (winner == null && (quit[0] || quit[1])) { const out: Side = quit[0] ? 0 : 1; winner = (1 - out) as Side; need[0] = need[1] = false; left = `${calls[out]} left the battle.` }
  const log = { lines: [...battle.log], sizes: battle.sides.map(s => s.pokemon.length) }
  return { get beats() { return beats() }, need, used, winner, ask: asks, battle, check: (s, act) => (battle.choose(IDS[s], act) ? null : battle.sides[s].choice.error.replace(/^\[[^\]]*\] /, '').replace(/^Can't \w+: /, '') || 'That is not possible right now.') }
}
