import { beforeAll, describe, expect, it, vi } from 'vitest'
import index from '../src/data/battle-index.json'
import { dex, matchup, play, speciesOf, statsOf } from '../src/lib/battle'
import type { Fighter, Side } from '../src/lib/games'
import { battleNum, MONS, shinies } from '../src/lib/hidden'
import { SET_SHA } from '../src/lib/set-source'
import { LAST, loadSets, NUMS, setsFor } from '../src/lib/sets'
import { FOES, LEAGUES } from '../src/lib/leagues'
import { badges, fameOf, runOf, settle, state, tally } from '../src/lib/quest'
import { answer, teamOf, type GymMatch } from '../src/lib/rival'
import { applyOps, emptyData } from '../src/lib/store'
import { fakeSets } from './fake-sets'
const who: [string, string] = ['Red', 'Blue'], rng = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647
const f = (num: number, moves: string, more: Partial<Fighter> = {}): Fighter => ({ num, shiny: false, moves: moves.split(' '), item: '', ability: speciesOf(num).abilities[0], nature: 'Hardy', evs: {}, ...more })
beforeAll(async () => { const all = fakeSets(n => speciesOf(n).name); vi.stubGlobal('fetch', async (u: string) => ({ ok: true, json: async () => all[Number(/gen(\d)/.exec(u)![1])] })); await loadSets() })
describe('battle sets', () => {
  it('has all 493 Pokémon and every hidden one, with three sets each', () => {
    expect(NUMS.filter(n => n <= LAST)).toHaveLength(493); for (const n of NUMS) expect(setsFor(n), speciesOf(n).name).toHaveLength(3)
    for (const m of MONS) expect(NUMS, m.name).toContain(battleNum(m)); expect(index.sha).toBe(SET_SHA)
  })
  it('stores none of Smogon’s set contents, only pointers and our own sets', () => { for (const s of Object.values(index.sets as Record<string, any[]>).flat()) if (Array.isArray(s)) { expect(s).toHaveLength(6); expect(s[3]).toMatch(/^\d{1,4}$/) } else for (const m of s.moves) expect(dex.moves.get(m).exists, m).toBe(true) })
  it('unlocks the shiny of the ordinary species for special forms', () => { expect([...shinies({ 'mon-10041': {}, 'mon-376': {} })].sort()).toEqual([130, 376]) })
})
describe('battles', () => {
  it('uses real level 100 stats with perfect IVs', () => { expect(statsOf({ num: 376, nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 } })).toEqual([364, 405, 296, 203, 217, 176]); expect(statsOf({ num: 292, nature: 'Hardy', evs: { hp: 252 } })[0]).toBe(1); expect(matchup('Ground', 94)).toBe(2); expect(matchup('Dragon', 869)).toBe(0) })
  it('always ends, tells it cleanly, and replays to the same story', () => {
    const r = rng(7), all = NUMS.flatMap(n => setsFor(n).map(c => ({ ...c, num: n, shiny: false })))
    for (let i = 0; i < 25; i++) {
      const teams = [0, 1].map(() => [0, 1, 2].map(() => all[Math.floor(r() * all.length)])) as unknown as [Fighter[], Fighter[]], acts: [string[], string[]] = [[], []]; let m = play(i, teams, acts, who), n = 0
      while (m.winner == null && n++ < 400) { for (const s of [0, 1] as Side[]) if (m.need[s]) { const a = m.ask[s]!, sw = a.bench.filter(b => !b.active && b.hp > 0).map(b => `switch ${b.n}`), mv = a.moves.filter(v => !v.off).map(v => `move ${v.n}`), ok = a.forced ? sw : r() < 0.1 && sw.length && !a.stuck ? sw : mv; acts[s].push(ok[Math.floor(r() * ok.length)]) } m = play(i, teams, acts, who) }
      expect(m.winner).not.toBeNull(); expect(play(i, teams, acts, who).beats).toEqual(m.beats); for (const b of m.beats) expect(b.text).not.toMatch(/undefined|\||NaN|\*\*/)
      const end = m.beats.at(-1)!.scene; for (const s of [0, 1] as Side[]) expect(end[s].on!.hp).toBe(m.battle.sides[s].active[0].hp)
    }
  })
  it('waits for both choices, and adding one never rewrites what was shown', () => {
    const t: [Fighter[], Fighter[]] = [[f(376, 'meteormash earthquake')], [f(248, 'crunch dragondance')]], one = play(3, t, [['move 1'], []], who); expect(one.used).toEqual([0, 0]); expect(one.need).toEqual([true, true])
    const two = play(3, t, [['move 1'], ['move 2']], who); expect(two.used).toEqual([1, 1]); expect(two.beats.slice(0, one.beats.length - 1)).toEqual(one.beats.slice(0, -1))
  })
  it('refuses an impossible choice, survives a bad saved one, and handles leaving', () => {
    const t: [Fighter[], Fighter[]] = [[f(376, 'meteormash'), f(255, 'ember')], [f(202, 'counter', { ability: 'Shadow Tag' })]], m = play(1, t, [[], []], who); expect(m.check(0, 'switch 2')).toMatch(/trapped/i)
    expect(play(1, t, [['switch 9'], ['move 9']], who).used).toEqual([1, 1]); const left = play(1, t, [[], []], who, 0, [true, false]); expect(left.winner).toBe(1); expect(left.beats.at(-1)!.text).toBe('Red left the battle.')
  })
  it('keeps two trainers with odd or equal names apart', () => { expect(play(1, [[f(1, 'tackle')], [f(4, 'ember')]], [[], []], ['A|b', 'A|b'], 0, [false, true]).beats.at(-1)!.text).toBe('Ab 2 left the battle.') })
})
describe('gym challenge', () => {
  const kanto = LEAGUES[0], team = [f(382, 'surf')]
  const apply = (d: any, me: string, i: number, win: boolean, l = kanto) => { const r = settle(d, me, l.foes[i], team, win, '2030-01-01T00:00:00Z'); return { d: applyOps(d, [...r.put.map(x => ({ coll: 'quest' as const, id: x.id, data: x })), ...r.drop.map(id => ({ coll: 'quest' as const, id, data: null }))]), prize: r.prize } }
  it('has 52 trainers with full, playable teams', () => { expect(FOES).toHaveLength(52); for (const l of LEAGUES) { expect(l.foes.filter(x => x.badge)).toHaveLength(8); expect(l.foes.filter(x => x.role === 'Elite Four')).toHaveLength(4) } for (const x of FOES) { const t = teamOf(x); expect(t.length).toBe(x.team.length); for (const m of t) { expect(m.num, x.name).toBeGreaterThan(0); expect(m.moves.length).toBeGreaterThan(0) } } })
  it('opens gyms in order, then the league, and a loss starts the league over', () => {
    let d: any = emptyData(); expect(state(d, 'a', kanto, kanto.foes[0])).toBe('open'); expect(state(d, 'a', kanto, kanto.foes[1])).toBe('locked')
    for (let i = 0; i < 8; i++) { expect(state(d, 'a', kanto, kanto.foes[8])).toBe('locked'); d = apply(d, 'a', i, i !== 3).d; if (i === 3) { expect(state(d, 'a', kanto, kanto.foes[3])).toBe('open'); d = apply(d, 'a', 3, true).d } }
    expect(badges(d, 'a', kanto)).toBe(8); expect(state(d, 'a', kanto, kanto.foes[8])).toBe('open'); d = apply(d, 'a', 8, true).d; d = apply(d, 'a', 9, true).d; expect(runOf(d, 'a', 'kanto')!.step).toBe(2); expect(state(d, 'a', kanto, kanto.foes[10])).toBe('open')
    d = apply(d, 'a', 10, false).d; expect(runOf(d, 'a', 'kanto')).toBeUndefined(); expect(state(d, 'a', kanto, kanto.foes[8])).toBe('open'); for (let i = 8; i < 13; i++) d = apply(d, 'a', i, true).d
    expect(fameOf(d, 'a', 'kanto')!.team).toEqual(team); expect(runOf(d, 'a', 'kanto')).toBeUndefined(); expect(tally(d, 'a')).toEqual({ badges: 8, leagues: 1 }); expect(tally(d, 'b')).toEqual({ badges: 0, leagues: 0 })
    for (const l of LEAGUES.slice(1)) for (let i = 0; i < 13; i++) { const r = apply(d, 'a', i, true, l); d = r.d; expect(!!r.prize!.master).toBe(l.id === 'sinnoh' && i === 12) }
  })
  it('counts a win again without losing the first date', () => { let d: any = apply(emptyData(), 'a', 0, true); expect(d.prize.first).toBe(true); d = apply(d.d, 'a', 0, true); expect(d.prize.first).toBe(false); expect(Object.values(d.d.quest)[0]).toMatchObject({ times: 2 }) })
  it('the computer always answers, never waits on itself, and is repeatable', () => {
    const r = rng(5); for (const x of [FOES[0], FOES[12], FOES[20], FOES[51]]) { let g: GymMatch = answer({ v: 2, foe: x.id, seed: 9, teams: [[f(382, 'surf icebeam'), f(376, 'meteormash earthquake')], teamOf(x)], acts: [[], []] }, x, who), m = play(9, g.teams, g.acts, who), n = 0
      while (m.winner == null && n++ < 300) { expect(m.need[0], x.name).toBe(true); const a = m.ask[0]!, o = a.forced ? a.bench.filter(b => !b.active && b.hp > 0).map(b => `switch ${b.n}`) : a.moves.filter(v => !v.off).map(v => `move ${v.n}`), pick = o[Math.floor(r() * o.length)]; g = answer({ ...g, acts: [[...g.acts[0], pick], g.acts[1]] }, x, who); expect(answer(g, x, who)).toBe(g); m = play(9, g.teams, g.acts, who) } expect(m.winner, x.name).not.toBeNull() }
  })
  it('keeps the type of Hidden Power', () => { const m = play(1, [[f(135, 'hiddenpowerice')], [f(149, 'agility')]], [['move 1'], ['move 1']], who); expect(m.beats.some(b => /super effective/.test(b.text))).toBe(true); expect(play(1, [[f(135, 'hiddenpowerice')], [f(149, 'agility')]], [[], []], who).ask[0]!.moves[0]).toMatchObject({ name: 'Hidden Power Ice', type: 'Ice' }) })
})
