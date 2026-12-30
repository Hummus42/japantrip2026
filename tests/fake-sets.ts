import index from '../src/data/battle-index.json' with { type: 'json' }
/** A stand-in for the Smogon collection, with made-up sets in every place the index points to. */
export function fakeSets(names: (num: number) => string) {
  const out: Record<number, any> = { 3: {}, 4: {}, 5: {} }, same = (x: string) => Array(8).fill(x)
  for (const [num, sets] of Object.entries(index.sets as Record<string, any[]>)) for (const p of sets) if (Array.isArray(p)) ((out[p[0]][names(Number(num))] ??= {})[p[1]] ??= {})[p[2]] = { moves: ['Surf', 'Flamethrower', 'Thunderbolt', 'Earthquake'].slice(0, p[3].length).map(same), item: same('Leftovers'), ability: same('Pressure'), nature: 'Hardy', evs: { atk: 252, spa: 252, hp: 4 } }
  return out
}
