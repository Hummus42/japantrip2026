import type { Data } from './store'
import type { Item } from './types'

/** Both phones must agree on this to play each other. Kept apart from the simulator, which only loads on the battle page. */
export const BATTLE_VERSION = 2
export type Side = 0 | 1
/** The whole set travels with the match, so both phones always play with exactly the same team. */
export interface Fighter { num: number; shiny: boolean; moves: string[]; item: string; ability: string; nature: string; evs: Record<string, number> }

/** One player's half of a match. Each phone writes only its own row, so two phones can never overwrite each other. */
export interface Half extends Item { game: string; user: string; name: string; team: Fighter[]; size: number; acts: string[]; host: boolean; seed: number; at: string; v: number; quit?: boolean; closed?: boolean; result?: 'won' | 'lost' | 'draw' }
const DAY = 864e5
const halves = (d: Data) => Object.values(d.games) as Half[]
const newest = (a: Half, b: Half) => b.at.localeCompare(a.at)
export const rivalOf = (d: Data, h: Half) => halves(d).find(x => x.game === h.game && x.user !== h.user)
export const myGame = (d: Data, me: string) => halves(d).filter(h => h.user === me && !h.closed).sort(newest)[0] as Half | undefined
/** A challenge from the other traveler that nobody has taken up yet. */
export const challenge = (d: Data, me: string, now: number) => halves(d).filter(h => h.host && h.user !== me && !h.quit && !h.closed && !h.result && now - Date.parse(h.at) < DAY && !rivalOf(d, h)).sort(newest)[0] as Half | undefined
export const sideOf = (h: Half): Side => (h.host ? 0 : 1)
export const lastName = (d: Data, me: string) => halves(d).filter(h => h.user === me).sort(newest)[0]?.name ?? ''
export const lastTeam = (d: Data, me: string) => halves(d).filter(h => h.user === me && h.v === BATTLE_VERSION).sort(newest)[0]?.team
export const score = (d: Data, me: string) => { const r = halves(d).filter(h => h.user === me); return { won: r.filter(h => h.result === 'won').length, lost: r.filter(h => h.result === 'lost').length } }
export const newHalf = (me: string, name: string, team: Fighter[], from?: Half): Half => {
  const game = from?.game ?? crypto.randomUUID()
  return { id: `${game}:${me}`, game, user: me, name, team, size: from?.size ?? team.length, acts: [], host: !from, seed: from?.seed ?? Math.floor(Math.random() * 2 ** 31), at: new Date().toISOString(), v: BATTLE_VERSION }
}
