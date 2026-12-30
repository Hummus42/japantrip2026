import { beforeAll, describe, expect, it, vi } from 'vitest'
import index from '../src/data/battle-index.json'
import { dex, matchup, play, speciesOf, statsOf } from '../src/lib/battle'
import type { Fighter, Side } from '../src/lib/games'
import { battleNum, MONS, shinies } from '../src/lib/hidden'
import { SET_SHA } from '../src/lib/set-source'
import { LAST, loadSets, NUMS, setsFor } from '../src/lib/sets'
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
