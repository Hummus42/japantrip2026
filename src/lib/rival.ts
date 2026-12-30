import { dex, moveKey, play, speciesOf, type Match } from './battle'
import type { Fighter } from './games'
import type { Foe } from './leagues'
import { setsFor } from './sets'

/** The computer's side. It weighs each move with the simulator's own damage numbers, and never sees the player's choice. */
const byName = new Map<string, number>(); for (const s of dex.species.all()) if (s.num > 0 && !s.forme && !byName.has(s.name)) byName.set(s.name, s.num)
const SELFISH = /^(selfdestruct|explosion|memento|healingwish|lunardance|destinybond|finalgambit)$/, SLOW = /^(solarbeam|skullbash|razorwind|skyattack|fly|dig|dive|bounce|shadowforce|futuresight|doomdesire|focuspunch)$/, REST = /^(hyperbeam|gigaimpact|blastburn|hydrocannon|frenzyplant|rockwrecker|roaroftime)$/
export function teamOf(foe: Foe): Fighter[] {
  return foe.team.map((name, slot) => {
    const num = byName.get(name)!, sets = setsFor(num), hits = (m: string[]) => m.filter(id => dex.moves.get(id).basePower > 0 || /^(seismictoss|nightshade|return|frustration|gyroball|lowkick|grassknot|flail|reversal|counter|mirrorcoat|superfang|endeavor)$/.test(id)).length
    // Sets that mostly attack suit a computer best. A second copy of the same Pokémon brings a different one.
    const ranked = [...sets].sort((a, b) => Math.min(3, hits(b.moves)) - Math.min(3, hits(a.moves)) || Number(/Choice|Iron Ball/.test(a.item)) - Number(/Choice|Iron Ball/.test(b.item))), copy = foe.team.slice(0, slot).filter(x => x === name).length, s = ranked[copy % ranked.length]
    return { num, shiny: false, moves: s.moves, item: s.item, ability: s.ability, nature: s.nature, evs: s.evs }
  })
}
const roll = (n: number) => { let t = (n + 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const typeEdge = (a: number, b: number) => Math.max(...speciesOf(a).types.map(t => { const x = speciesOf(b).types; return dex.getImmunity(t, x) ? 2 ** dex.getEffectiveness(t, x) : 0 }))
/** How sharp a trainer is, from 0 to 1. */
export const skill = (foe: Foe) => (foe.n < 8 ? 0.45 + foe.n * 0.05 : foe.n < 12 ? 0.9 : 1)

export function decide(m: Match, sharp: number, salt: number): string {
  const q = m.ask[1]!, b = m.battle, me = b.sides[1].active[0], foe = b.sides[0].active[0], bench = q.bench.filter(x => !x.active && x.hp > 0)
  const damage = (from: typeof me, to: typeof me, id: string) => { try { const move = dex.moves.get(id), d = b.actions.getDamage(from, to, b.dex.getActiveMove(id), true); return typeof d === 'number' ? d * (Array.isArray(move.multihit) ? 3 : move.multihit ?? 1) : 0 } catch { return 0 } }
  const threat = foe && me && me.hp > 0 && foe.hp > 0 ? Math.max(0, ...foe.moveSlots.map(s => damage(foe, me, s.id === 'hiddenpower' ? s.id + foe.hpType.toLowerCase() : s.id))) / me.hp : 0
  const fit = (num: number, hp: number) => (foe ? typeEdge(num, foe.species.num) - typeEdge(foe.species.num, num) : 0) + hp * 0.5
  const best = [...bench].sort((x, y) => fit(y.num, y.hp / y.max) - fit(x.num, x.hp / x.max))[0]
  if (q.forced) return `switch ${(roll(salt) < sharp ? best : bench[Math.floor(roll(salt + 1) * bench.length)]).n}`
  const faster = me.getStat('spe') > foe.getStat('spe'), health = me.hp / me.maxhp, side = b.sides[0], left = side.pokemon.filter(p => p.hp > 0).length
  const worth = (id: string) => {
    const v = dex.moves.get(id), acc = v.accuracy === true ? 1 : v.accuracy / 100
    if (v.category !== 'Status') {
      const share = damage(me, foe, id) / foe.hp; let s = Math.min(share, 1.15) * acc
      if (share >= 1) s += 0.35 + (v.priority > 0 ? 0.25 : 0)
      if (SELFISH.test(id)) s = health < 0.35 && bench.length ? s * 0.8 : s * 0.15
      if (SLOW.test(id)) s *= 0.5; if (REST.test(id) && share < 1) s *= 0.6
      if (id === 'dreameater' && foe.status !== 'slp') s = 0; if (id === 'fakeout' && me.activeMoveActions > 0) s = 0
      return s
    }
    if (SELFISH.test(id)) return health < 0.25 && bench.length ? 0.35 : 0
    if (v.heal || /^(rest|synthesis|moonlight|morningsun|roost|wish|swallow)$/.test(id)) return health < 0.5 && threat < 0.9 ? 0.75 : 0
    if (id === 'sleeptalk') return me.status === 'slp' ? 0.8 : 0
    if (v.sideCondition && v.target === 'foeSide') return side.sideConditions[v.sideCondition as string] ? 0 : left > 1 ? 0.5 : 0
    if (v.status || id === 'yawn') return foe.status || !foe.runStatusImmunity(v.status ?? 'slp') || !foe.runImmunity(v.type) || foe.volatiles.substitute ? 0 : 0.5 * acc
    if (id === 'leechseed') return foe.volatiles.leechseed || foe.hasType('Grass') ? 0 : 0.45
    if (v.boosts && v.target === 'self') return health > 0.6 && threat < 0.55 && Object.keys(v.boosts).some(k => (me.boosts as any)[k] < 2) ? 0.55 : 0
    if (id === 'bellydrum') return health > 0.9 && threat < 0.4 && me.boosts.atk < 2 ? 0.6 : 0
    if (id === 'substitute') return health > 0.5 && !me.volatiles.substitute && threat < 0.6 ? 0.4 : 0
    if (/^(reflect|lightscreen|trickroom|tailwind)$/.test(id)) return b.sides[1].sideConditions[id] || b.field.pseudoWeather[id] || (id === 'trickroom' && faster) ? 0 : 0.35
    if (v.weather) return b.field.weather === (v.weather as string).toLowerCase() ? 0 : 0.35
    if (id === 'transform') return 1
    return 0.12
  }
  const spread = (1 - sharp) * 0.8, scored = q.moves.filter(v => !v.off).map((v, i) => { const id = moveKey(v.name); return { act: `move ${v.n}`, s: worth(id) + roll(salt + 11 * (i + 1)) * (spread + 0.04) } }).sort((x, y) => y.s - x.s)
  const top = scored[0] ?? { act: 'move 1', s: 0 }
  // Sharper trainers leave a hopeless matchup, but never twice in a row.
  if (best && !q.stuck && sharp > 0.7 && top.s < 0.3 && me.activeTurns > 0 && fit(best.num, best.hp / best.max) > fit(me.species.num, health) + 0.9 && roll(salt + 5) < sharp * 0.8) return `switch ${best.n}`
  return top.act
}
export interface GymMatch { v: number; foe: string; seed: number; teams: [Fighter[], Fighter[]]; acts: [string[], string[]] }
/** Lets the computer make every choice it owes, always before the player's next one is known. */
export function answer(g: GymMatch, foe: Foe, names: [string, string]): GymMatch {
  let acts = g.acts
  for (let i = 0; i < 20; i++) { const m = play(g.seed, g.teams, acts, names); if (m.winner != null || !m.need[1] || acts[1].length > m.used[1]) break; acts = [acts[0], [...acts[1], decide(m, skill(foe), g.seed + acts[1].length * 101)]] }
  return acts === g.acts ? g : { ...g, acts }
}
