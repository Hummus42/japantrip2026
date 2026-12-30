import index from '../data/battle-index.json'
import { dex, speciesOf } from './battle'
import type { Fighter } from './games'
import { SET_GENS, setUrl } from './set-source'

/**
 * Smogon's analysis sets are copyrighted by Smogon and its contributors, so none are stored in this repository.
 * battle-index.json only points to them, and the phone reads them from the public pkmn/smogon collection at one fixed version.
 */
type Pointer = [gen: number, tier: string, name: string, moves: string, item: number | string, ability: number | string]
type Ours = { name: string; moves: string[]; item: string; ability: string; nature: string; evs: Record<string, number> }
export interface Choice extends Omit<Fighter, 'num' | 'shiny'> { name: string; from: string }
export const NUMS = Object.keys(index.sets).map(Number)
export const LAST = 493
const SETS = index.sets as unknown as Record<string, (Pointer | Ours)[]>, TIER: Record<string, string> = { ou: 'OU', uu: 'UU', nu: 'NU', pu: 'PU', zu: 'ZU', ubers: 'Ubers', lc: 'Little Cup' }
const list = (x: unknown): any[] => (Array.isArray(x) ? x : x == null ? [] : [x]), pick = (x: unknown, i: number | string) => (typeof i === 'string' ? i.slice(1) : list(x)[i])

let sheets: Record<number, any> | null = null, loading: Promise<void> | null = null
export const ready = () => !!sheets
export function loadSets(): Promise<void> {
  return (loading ??= Promise.all(SET_GENS.map(async g => { const r = await fetch(setUrl(g)); if (!r.ok) throw new Error('sets ' + r.status); return [g, await r.json()] as const })).then(all => { sheets = Object.fromEntries(all) }, e => { loading = null; throw e }))
}
export function setsFor(num: number): Choice[] {
  return (SETS[num] ?? []).flatMap((p): Choice[] => {
    if (!Array.isArray(p)) return [{ ...p, moves: p.moves, from: 'Made for this game' }]
    const [gen, tier, name, m, item, ability] = p, s = sheets?.[gen]?.[speciesOf(num).name]?.[tier]?.[name]
    if (!s) return []
    return [{ name, from: `Smogon ${TIER[tier] ?? tier.toUpperCase()}${gen === 4 ? '' : `, gen ${gen}`}`, moves: s.moves.map((x: unknown, i: number) => dex.moves.get(pick(x, Number(m[i]))).id), item: pick(s.item, item) ?? '', ability: pick(s.ability, ability), nature: list(s.nature)[0] ?? 'Hardy', evs: list(s.evs)[0] ?? { hp: 252, atk: 252, spa: 4 } }]
  })
}
