import type { Fighter } from './games'
import { FOES, LEAGUES, type Foe, type League } from './leagues'
import type { Data } from './store'
import type { Item } from './types'

/**
 * Each win is its own row, named after the traveler and the opponent. Rows are saved on the phone at once and sent when
 * there is a signal, so wins from two phones or a long flight simply add up and nothing can overwrite them.
 */
export interface Win extends Item { kind: 'win'; user: string; foe: string; at: string; times: number }
/** A league attempt: one team, five battles in a row. */
export interface Run extends Item { kind: 'run'; user: string; region: string; step: number; team: Fighter[]; at: string }
export interface Fame extends Item { kind: 'fame'; user: string; region: string; at: string; times: number; team: Fighter[] }
export interface LastTeam extends Item { kind: 'team'; user: string; team: Fighter[] }
export type QuestRow = Win | Run | Fame | LastTeam
export const winId = (me: string, foe: string) => `${me}:win:${foe}`, runId = (me: string, r: string) => `${me}:run:${r}`, fameId = (me: string, r: string) => `${me}:fame:${r}`, teamId = (me: string) => `${me}:team`
const row = <T extends QuestRow>(d: Data, id: string) => d.quest[id] as T | undefined
export const won = (d: Data, me: string, foe: string) => row<Win>(d, winId(me, foe))
export const runOf = (d: Data, me: string, r: string) => row<Run>(d, runId(me, r))
export const fameOf = (d: Data, me: string, r: string) => row<Fame>(d, fameId(me, r))
export const usualTeam = (d: Data, me: string) => row<LastTeam>(d, teamId(me))?.team
export const badges = (d: Data, me: string, l: League) => l.foes.filter(f => f.badge && won(d, me, f.id)).length
export const tally = (d: Data, me: string) => ({ badges: LEAGUES.reduce((n, l) => n + badges(d, me, l), 0), leagues: LEAGUES.filter(l => fameOf(d, me, l.id)).length })
export const others = (d: Data, me: string) => [...new Set((Object.values(d.quest) as QuestRow[]).map(r => r.user))].filter(u => u && u !== me)
/** Gyms open one after another. The league opens with all eight badges, and an attempt always starts at its first battle. */
export function state(d: Data, me: string, l: League, f: Foe): 'done' | 'open' | 'locked' {
  if (f.n < 8) return won(d, me, f.id) ? 'done' : f.n === 0 || won(d, me, l.foes[f.n - 1].id) ? 'open' : 'locked'
  const at = 8 + (runOf(d, me, l.id)?.step ?? 0)
  return badges(d, me, l) < 8 ? 'locked' : f.n < at ? 'done' : f.n === at ? 'open' : 'locked'
}
export interface Prize { first: boolean; badge?: Foe['badge']; next?: Foe; champion?: boolean; master?: boolean }
/** The rows a finished battle changes, and what it earned. */
export function settle(d: Data, me: string, f: Foe, team: Fighter[], victory: boolean, at: string): { put: QuestRow[]; drop: string[]; prize: Prize | null } {
  const l = LEAGUES.find(x => x.foes.includes(f))!, old = won(d, me, f.id), league = f.n >= 8, run = runId(me, l.id)
  // A lost league battle ends the attempt. A gym can simply be tried again.
  if (!victory) return { put: [], drop: league && d.quest[run] ? [run] : [], prize: null }
  const put: QuestRow[] = [{ id: winId(me, f.id), kind: 'win', user: me, foe: f.id, at: old?.at ?? at, times: (old?.times ?? 0) + 1 }], prize: Prize = { first: !old, badge: f.badge }
  if (league && f.n < 12) { put.push({ id: run, kind: 'run', user: me, region: l.id, step: f.n - 7, team, at }); prize.next = l.foes[f.n + 1] }
  if (f.n !== 12) return { put, drop: [], prize }
  const fame = fameOf(d, me, l.id); put.push({ id: fameId(me, l.id), kind: 'fame', user: me, region: l.id, at: fame?.at ?? at, times: (fame?.times ?? 0) + 1, team })
  prize.champion = true; prize.master = !fame && LEAGUES.every(x => x === l || fameOf(d, me, x.id))
  return { put, drop: d.quest[run] ? [run] : [], prize }
}
export const remember = (d: Data, me: string, team: Fighter[]): LastTeam => ({ id: teamId(me), kind: 'team', user: me, team: [...team, ...(usualTeam(d, me) ?? []).filter(o => !team.some(t => t.num === o.num))].slice(0, 6) })
export const TOTAL = FOES.filter(f => f.badge).length
