/**
 * A hidden Pokémon hunt. Each one waits on a photo or at the foot of a page that suits it.
 * The sprites load from PokéAPI's public collection, so no Pokémon artwork is stored in this repository.
 */
export interface Mon { key: string; name: string; id: number; shiny?: boolean; spot: string; line: string }
const list: [spot: string, name: string, id: number, line: string, shiny?: boolean][] = [
  ['photo:kappabashi', 'Metagross', 376, 'The real steel of Kitchen Street.', true],
  ['photo:kaiyukan', 'Kyogre', 382, 'The tank was never big enough.'],
  ['photo:yasaka-shrine', 'Chandelure', 609, 'Lighting the way into the new year.', true],
  ['photo:tokyo-bay', 'Garchomp', 445, 'Faster than any car on the bay.'],
  ['photo:kenrokuen', 'Glaceon', 471, 'Hoping for snow in the garden.'],
  ['photo:enoshima', 'Mega Gyarados', 10041, 'Came up for the sea breeze.'],
  ['photo:tempozan', 'Vaporeon', 134, 'Melted right into the harbor.'],
  ['photo:pokemon-shibuya', 'Mewtwo', 150, 'Escaped the tank.'],
  ['photo:chureito', 'Mega Rayquaza', 10079, 'Circling above Mount Fuji.', true],
  ['photo:kawaguchiko', 'Dragonite', 149, 'Delivering mail across the lake.'],
  ['photo:oishi-park', 'Vivillon', 666, 'Looking for the last flowers.'],
  ['photo:tokyo-tower', 'Duraludon', 884, 'Thinks the tower is a relative.'],
  ['photo:skytree', 'Gengar', 94, 'Only comes out at night.'],
  ['photo:fushimi-inari', 'Fennekin', 653, 'A fox among the foxes.'],
  ['photo:gion', 'Espeon', 196, 'Knew you would look here.'],
  ['photo:bamboo', 'Rowlet', 722, 'Asleep in the bamboo.'],
  ['photo:takeshita', 'Alcremie', 869, 'Mistaken for a crepe.'],
  ['photo:dotonbori', 'Buzzwole', 794, 'Practicing the Glico pose.'],
  ['photo:nara-deer', 'Eevee', 133, 'Also wants a deer cracker.'],
  ['photo:meiji-jingu', 'Shaymin', 492, 'Grateful for the forest.'],
  ['photo:shibuya-crossing', 'Umbreon', 197, 'Waiting for the lights to change.'],
  ['photo:akihabara', 'Jolteon', 135, 'Powering Electric Town.'],
  ['photo:osaka-castle', 'Lucario', 448, 'Guarding the keep.'],
  ['photo:kiyomizudera', 'Gardevoir', 282, 'Admiring the view from the stage.'],
  ['photo:yasaka-pagoda', 'Absol', 359, 'Just here to help, honestly.'],
  ['photo:togetsukyo', 'Paldean Wooper', 10253, 'Took a wrong turn at the river.'],
  ['photo:higashi-chaya', 'Spinda', 327, 'Dizzy from the narrow lanes.'],
  ['photo:umeda-sky', 'Gigantamax Butterfree', 10198, 'Needed a bigger building.'],
  ['photo:dulles', 'Starly', 396, 'Has its own wings, thanks.'],
  ['page:home', 'Torchic', 255, 'Has been following you since the start.'],
  ['page:days', 'Tyranitar', 248, 'Sat on the schedule.'],
  ['page:map', 'Walking Wake', 1009, 'Lost, but confident.'],
  ['page:bookings', 'Blaziken', 257, 'Kicked down the queue.'],
  ['page:hotels', 'Celebi', 251, 'Checked in last week, and next week.'],
  ['page:shop', 'Delibird', 225, 'Carrying your bags.'],
  ['page:food', 'Munchlax', 446, 'Already ate your leftovers.'],
  ['page:budget', 'Nacli', 932, 'Worth its salt.'],
  ['page:lists', 'Anorith', 347, 'Packed 300 million years ago.'],
  ['page:search', 'Victini', 494, 'You win.'],
  ['page:backup', 'Mimikyu', 778, 'Please do not look under the cloth.'],
]
/** Where each sprite's drawing starts and ends in its 80 px box, so they all peek out by the same amount. */
const BOX: Record<number, [top: number, bottom: number]> = { 94: [17, 63], 133: [18, 57], 134: [18, 62], 135: [18, 59], 149: [6, 72], 150: [15, 69], 196: [18, 62], 197: [18, 61], 225: [20, 62], 248: [8, 72], 251: [22, 55], 255: [22, 58], 257: [9, 72], 282: [9, 70], 327: [18, 60], 347: [20, 60], 359: [16, 64], 376: [18, 62], 382: [16, 63], 396: [23, 56], 445: [8, 72], 446: [21, 59], 448: [14, 67], 471: [18, 62], 492: [28, 53], 494: [18, 62], 609: [13, 67], 653: [22, 58], 666: [12, 68], 722: [25, 54], 778: [20, 60], 794: [0, 80], 869: [17, 62], 884: [8, 71], 932: [30, 56], 1009: [8, 76], 10041: [2, 77], 10079: [0, 80], 10198: [1, 78], 10253: [28, 54] }
export const MONS: Mon[] = list.map(([spot, name, id, line, shiny]) => ({ key: 'mon-' + id, name, id, line, spot, shiny }))
/** Finding one unlocks its shiny for battles. Special forms unlock the ordinary species. */
const SPECIES: Record<number, number> = { 10041: 130, 10079: 384, 10253: 194, 10198: 12 }
export const battleNum = (m: Mon) => SPECIES[m.id] ?? m.id
export const shinies = (settings: Record<string, unknown>) => new Set(MONS.filter(m => settings[m.key]).map(battleNum))
export const monAt = (spot: string) => MONS.find(m => m.spot === spot)
const WINDOW = 56, PEEK = 15
export const peekY = (m: Mon) => WINDOW - PEEK - BOX[m.id][0]
export const standY = (m: Mon) => WINDOW - BOX[m.id][1]
export const spriteFor = (num: number, shiny: boolean) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${shiny ? 'shiny/' : ''}${num}.png`
export const spriteUrl = (m: Mon) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${m.shiny ? 'shiny/' : ''}${m.id}.png`
