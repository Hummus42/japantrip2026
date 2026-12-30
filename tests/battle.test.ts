import { describe, expect, it } from 'vitest'
import { HAS, MOVES, canAct, matchup, play, profile, type Act, type Side } from '../src/lib/battle'
import { MONS } from '../src/lib/hidden'
const name = (id: number) => MONS.find(m => m.id === id)!.name, who: [string, string] = ['A', 'B']
const rng = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647
/** Plays a whole match with a sensible or random chooser. */
function run(seed: number, a: number[], b: number[], smart = false) {
  const acts: [Act[], Act[]] = [[], []], r = rng(seed + 1); let m = play(seed, [a, b], acts, who, name), guard = 0
  while (m.winner == null && guard++ < 300) {
    for (const s of [0, 1] as Side[]) if (m.need[s]) {
      const forced = m.teams[s].mons[m.teams[s].on].hp <= 0
      let ok = ([...[0, 1, 2, 3].map(i => ({ t: 'move', i })), ...m.teams[s].mons.map((_, i) => ({ t: 'switch', i }))] as Act[]).filter(x => canAct(m.teams, s, forced, x))
      if (smart && !forced) { const f = profile(m.teams[s].mons[m.teams[s].on].id), foe = profile(m.teams[1 - s].mons[m.teams[1 - s].on].id), score = (x: Act) => { const v = f.moves[x.i]; return x.t === 'switch' ? 0 : v.power * v.acc * matchup(v.type, foe.types) * (f.types.includes(v.type) ? 1.5 : 1) * (v.kind === 'phys' ? f.stats.atk / foe.stats.def : f.stats.spa / foe.stats.spd) }; ok = [ok.sort((p, q) => score(q) - score(p))[0]] }
      acts[s].push(ok[Math.floor(r() * ok.length)])
    }
    m = play(seed, [a, b], acts, who, name)
  }
  return { m, acts }
}
describe('battles', () => {
  it('has a full entry for every hidden Pokémon', () => { for (const m of MONS) { expect(HAS(m.id), m.name).toBe(true); const p = profile(m.id); expect(p.moves.filter(Boolean), m.name).toHaveLength(4); expect(p.moves.some(v => v.power && p.types.includes(v.type)), m.name).toBe(true) } expect(Object.keys(MOVES).length).toBeGreaterThan(60) })
  it('knows its type chart', () => { expect(matchup('Water', ['Fire'])).toBe(2); expect(matchup('Electric', ['Water', 'Flying'])).toBe(4); expect(matchup('Ground', ['Dragon', 'Flying'])).toBe(0); expect(matchup('Dragon', ['Fairy'])).toBe(0); expect(matchup('Fire', ['Water', 'Dragon'])).toBe(0.25) })
  it('always ends, and gives both phones the same story', () => {
    const r = rng(7), pick = () => { const p = [...MONS]; return [0, 1, 2].map(() => p.splice(Math.floor(r() * p.length), 1)[0].id) }
    for (let i = 0; i < 60; i++) { const a = pick(), b = pick(), { m, acts } = run(i, a, b); expect(m.winner).not.toBeNull(); expect(play(i, [a, b], acts, who, name).beats).toEqual(m.beats); for (const beat of m.beats) for (const t of beat.scene) for (const f of t.mons) { expect(f.hp).toBeGreaterThanOrEqual(0); expect(f.hp).toBeLessThanOrEqual(f.max) } }
  })
  it('waits for both choices, and adding one never rewrites what was shown', () => {
    const p: [number[], number[]] = [[376, 255], [150, 94]], one = play(3, p, [[{ t: 'move', i: 0 }], []], who, name); expect(one.need).toEqual([true, true]); expect(one.used).toEqual([0, 0]); expect(one.beats).toHaveLength(2)
    const two = play(3, p, [[{ t: 'move', i: 0 }], [{ t: 'move', i: 1 }]], who, name); expect(two.used).toEqual([1, 1]); expect(two.beats.slice(0, 2)).toEqual(one.beats)
  })
  it('survives a nonsense choice and a player leaving', () => { const m = play(1, [[376], [150]], [[{ t: 'switch', i: 9 }], [{ t: 'move', i: 7 }]], who, name); expect(m.used).toEqual([1, 1]); expect(play(1, [[376], [150]], [[], []], who, name, [true, false]).winner).toBe(1) })
  it('gives every favorite a fair chance', () => {
    const rate = MONS.map((a, i) => { let w = 0, n = 0; MONS.forEach((b, j) => { if (i !== j) for (let k = 0; k < 2; k++) { n++; if (run(i * 1000 + j * 10 + k, [a.id], [b.id], true).m.winner === 0) w++ } }); return [a.name, Math.round((w / n) * 100)] as const }).sort((a, b) => a[1] - b[1])
    if (process.env.SHOW) console.log(rate.map(r => r.join(' ')).join(', '))
    expect(rate[0][1], rate[0][0]).toBeGreaterThanOrEqual(15); expect(rate.at(-1)![1], rate.at(-1)![0]).toBeLessThanOrEqual(85)
  }, 40000)
})
