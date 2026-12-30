/** Where the battle sets are read from: one fixed version of the public pkmn/smogon collection. */
export const SET_SHA = 'deb27db4afa684f94f32d967878cd11e4f8c5a4c'
export const SET_GENS = [4, 3, 5]
export const setUrl = (gen: number) => `https://raw.githubusercontent.com/pkmn/smogon/${SET_SHA}/data/sets/gen${gen}.json`
