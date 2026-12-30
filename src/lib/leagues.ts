/**
 * Gym leaders, the Elite Four and champions of the first four regions, with the teams they use in the games:
 * Kanto from Red and Blue, Johto from HeartGold and SoulSilver, Hoenn from Emerald with Ruby and Sapphire's finale, Sinnoh from Platinum.
 * Trainer art loads from Smogon's public sprite collection and badges from PokéAPI, so none of it is stored here.
 */
const ART = 'https://raw.githubusercontent.com/smogon/sprites/8d636d89123353cbb88ce23739f129889dcbe802/src/_uncategorized/canonical/trainers/'
export const badgeUrl = (n: number) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/badges/${n}.png`
export interface Foe { id: string; name: string; region: string; role: 'Gym Leader' | 'Elite Four' | 'Champion'; type: string; team: string[]; art: string; /** 0 to 7 for gyms, then 8 to 12 for the league. */ n: number; badge?: { name: string; img: string } }
export interface League { id: string; name: string; foes: Foe[] }
type Row = [name: string, type: string, team: string, badge?: string, art?: string]
const league = (id: string, name: string, art: string, firstBadge: number, rows: Row[]): League => ({
  id, name, foes: rows.map(([who, type, team, badge, file], n) => ({
    id: `${id}-${n}`, name: who, region: name, role: n < 8 ? 'Gym Leader' : n < 12 ? 'Elite Four' : 'Champion', type, team: team.split(', '), n, art: ART + (file ?? `${art}/${who.replace(/ /g, '_')}`) + '.png',
    badge: badge ? { name: `${badge} Badge`, img: badgeUrl(firstBadge + n) } : undefined,
  })),
})
export const LEAGUES: League[] = [
  league('kanto', 'Kanto', 'gen3/firered-leafgreen', 1, [
    ['Brock', 'Rock', 'Geodude, Onix', 'Boulder'], ['Misty', 'Water', 'Staryu, Starmie', 'Cascade'], ['Lt. Surge', 'Electric', 'Voltorb, Pikachu, Raichu', 'Thunder'], ['Erika', 'Grass', 'Victreebel, Tangela, Vileplume', 'Rainbow'],
    ['Koga', 'Poison', 'Koffing, Muk, Koffing, Weezing', 'Soul'], ['Sabrina', 'Psychic', 'Kadabra, Mr. Mime, Venomoth, Alakazam', 'Marsh'], ['Blaine', 'Fire', 'Growlithe, Ponyta, Rapidash, Arcanine', 'Volcano'], ['Giovanni', 'Ground', 'Rhyhorn, Dugtrio, Nidoqueen, Nidoking, Rhydon', 'Earth'],
    ['Lorelei', 'Ice', 'Dewgong, Cloyster, Slowbro, Jynx, Lapras'], ['Bruno', 'Fighting', 'Onix, Hitmonchan, Hitmonlee, Onix, Machamp'], ['Agatha', 'Ghost', 'Gengar, Golbat, Haunter, Arbok, Gengar'], ['Lance', 'Dragon', 'Gyarados, Dragonair, Dragonair, Aerodactyl, Dragonite'],
    ['Blue', 'Normal', 'Pidgeot, Alakazam, Rhydon, Exeggutor, Gyarados, Charizard', undefined, 'gen3/firered-leafgreen/Blue-Champion'],
  ]),
  league('johto', 'Johto', 'gen4/heartgold-soulsilver', 9, [
    ['Falkner', 'Flying', 'Pidgey, Pidgeotto', 'Zephyr'], ['Bugsy', 'Bug', 'Metapod, Kakuna, Scyther', 'Hive'], ['Whitney', 'Normal', 'Clefairy, Miltank', 'Plain'], ['Morty', 'Ghost', 'Gastly, Haunter, Haunter, Gengar', 'Fog'],
    ['Chuck', 'Fighting', 'Primeape, Poliwrath', 'Storm'], ['Jasmine', 'Steel', 'Magnemite, Magnemite, Steelix', 'Mineral'], ['Pryce', 'Ice', 'Seel, Dewgong, Piloswine', 'Glacier'], ['Clair', 'Dragon', 'Gyarados, Dragonair, Dragonair, Kingdra', 'Rising'],
    ['Will', 'Psychic', 'Xatu, Jynx, Exeggutor, Slowbro, Xatu'], ['Koga', 'Poison', 'Ariados, Venomoth, Forretress, Muk, Crobat'], ['Bruno', 'Fighting', 'Hitmontop, Hitmonlee, Hitmonchan, Onix, Machamp'], ['Karen', 'Dark', 'Umbreon, Vileplume, Gengar, Murkrow, Houndoom'],
    ['Lance', 'Dragon', 'Gyarados, Dragonite, Dragonite, Aerodactyl, Charizard, Dragonite'],
  ]),
  league('hoenn', 'Hoenn', 'gen3/ruby-sapphire', 17, [
    ['Roxanne', 'Rock', 'Geodude, Geodude, Nosepass', 'Stone'], ['Brawly', 'Fighting', 'Machop, Meditite, Makuhita', 'Knuckle'], ['Wattson', 'Electric', 'Voltorb, Electrike, Magneton, Manectric', 'Dynamo'], ['Flannery', 'Fire', 'Numel, Slugma, Camerupt, Torkoal', 'Heat'],
    ['Norman', 'Normal', 'Spinda, Vigoroth, Linoone, Slaking', 'Balance'], ['Winona', 'Flying', 'Swablu, Tropius, Pelipper, Skarmory, Altaria', 'Feather'], ['Tate and Liza', 'Psychic', 'Claydol, Xatu, Lunatone, Solrock', 'Mind'], ['Wallace', 'Water', 'Luvdisc, Whiscash, Sealeo, Seaking, Milotic', 'Rain'],
    ['Sidney', 'Dark', 'Mightyena, Shiftry, Cacturne, Crawdaunt, Absol'], ['Phoebe', 'Ghost', 'Dusclops, Banette, Sableye, Banette, Dusclops'], ['Glacia', 'Ice', 'Sealeo, Glalie, Sealeo, Glalie, Walrein'], ['Drake', 'Dragon', 'Shelgon, Altaria, Kingdra, Flygon, Salamence'],
    ['Steven', 'Steel', 'Skarmory, Claydol, Aggron, Cradily, Armaldo, Metagross'],
  ]),
  league('sinnoh', 'Sinnoh', 'gen4/diamond-pearl', 25, [
    ['Roark', 'Rock', 'Geodude, Onix, Cranidos', 'Coal'], ['Gardenia', 'Grass', 'Turtwig, Cherrim, Roserade', 'Forest'], ['Maylene', 'Fighting', 'Meditite, Machoke, Lucario', 'Cobble'], ['Crasher Wake', 'Water', 'Gyarados, Quagsire, Floatzel', 'Fen'],
    ['Fantina', 'Ghost', 'Duskull, Haunter, Mismagius', 'Relic'], ['Byron', 'Steel', 'Magneton, Steelix, Bastiodon', 'Mine'], ['Candice', 'Ice', 'Sneasel, Piloswine, Abomasnow, Froslass', 'Icicle'], ['Volkner', 'Electric', 'Jolteon, Raichu, Luxray, Electivire', 'Beacon'],
    ['Aaron', 'Bug', 'Yanmega, Scizor, Vespiquen, Heracross, Drapion'], ['Bertha', 'Ground', 'Whiscash, Gliscor, Hippowdon, Golem, Rhyperior'], ['Flint', 'Fire', 'Houndoom, Flareon, Rapidash, Infernape, Magmortar'], ['Lucian', 'Psychic', 'Mr. Mime, Espeon, Bronzong, Alakazam, Gallade'],
    ['Cynthia', 'Dragon', 'Spiritomb, Roserade, Togekiss, Lucario, Milotic, Garchomp'],
  ]),
]
export const FOES = LEAGUES.flatMap(l => l.foes)
export const foeOf = (id: string) => FOES.find(f => f.id === id)
export const questArt = [...new Set(FOES.flatMap(f => [f.art, ...(f.badge ? [f.badge.img] : [])]))]
