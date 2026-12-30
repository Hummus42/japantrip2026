/**
 * A small Pokémon battle. The whole match is worked out from a seed, two teams and each side's list of choices,
 * so both phones always reach the same result and a choice made without signal can simply arrive later.
 * Change BATTLE_VERSION whenever a rule or number changes, so two phones never play by different rules.
 */
export const BATTLE_VERSION = 1
export type Side = 0 | 1
export type Act = { t: 'move' | 'switch'; i: number }
type Stat = 'atk' | 'def' | 'spa' | 'spd' | 'spe'
type Status = '' | 'burn' | 'par'
export interface Move { name: string; type: string; power: number; acc: number; kind: 'phys' | 'spec' | 'status'; first?: boolean; heal?: boolean; drain?: boolean; recoil?: boolean; up?: Stat[]; gives?: Exclude<Status, ''>; chance?: number }

const CHART: Record<string, [strong: string, weak: string, none?: string]> = {
  Normal: ['', 'Rock Steel', 'Ghost'], Fire: ['Grass Ice Bug Steel', 'Fire Water Rock Dragon'], Water: ['Fire Ground Rock', 'Water Grass Dragon'], Electric: ['Water Flying', 'Electric Grass Dragon', 'Ground'],
  Grass: ['Water Ground Rock', 'Fire Grass Poison Flying Bug Dragon Steel'], Ice: ['Grass Ground Flying Dragon', 'Fire Water Ice Steel'], Fighting: ['Normal Ice Rock Dark Steel', 'Poison Flying Psychic Bug Fairy', 'Ghost'],
  Poison: ['Grass Fairy', 'Poison Ground Rock Ghost', 'Steel'], Ground: ['Fire Electric Poison Rock Steel', 'Grass Bug', 'Flying'], Flying: ['Grass Fighting Bug', 'Electric Rock Steel'], Psychic: ['Fighting Poison', 'Psychic Steel', 'Dark'],
  Bug: ['Grass Psychic Dark', 'Fire Fighting Poison Flying Ghost Steel Fairy'], Rock: ['Fire Ice Flying Bug', 'Fighting Ground Steel'], Ghost: ['Psychic Ghost', 'Dark', 'Normal'], Dragon: ['Dragon', 'Steel', 'Fairy'],
  Dark: ['Psychic Ghost', 'Fighting Dark Fairy'], Steel: ['Ice Rock Fairy', 'Fire Water Electric Steel'], Fairy: ['Fighting Dragon Dark', 'Fire Poison Steel'],
}
export const TYPE_COLOR: Record<string, string> = { Normal: '#6b675c', Fire: '#b5451b', Water: '#2d64a8', Electric: '#80640a', Grass: '#3b7431', Ice: '#2b7480', Fighting: '#96302a', Poison: '#7c3c86', Ground: '#85612a', Flying: '#5a62a6', Psychic: '#b53561', Bug: '#667214', Rock: '#75682e', Ghost: '#5b4a80', Dragon: '#5038b4', Dark: '#4f4038', Steel: '#5b6472', Fairy: '#a8477c' }
export const matchup = (type: string, against: string[]) => against.reduce((x, t) => { const [s, w, n = ''] = CHART[type]; return x * (s.split(' ').includes(t) ? 2 : w.split(' ').includes(t) ? 0.5 : n.split(' ').includes(t) ? 0 : 1) }, 1)

const m = (name: string, type: string, kind: Move['kind'], power = 0, acc = 100, more: Partial<Move> = {}): Move => ({ name, type, kind, power, acc, ...more })
const LIST: Move[] = [
  m('Quick Attack', 'Normal', 'phys', 40, 100, { first: true }), m('Hyper Voice', 'Normal', 'spec', 85), m('Body Slam', 'Normal', 'phys', 85, 100, { gives: 'par', chance: 30 }), m('Extreme Speed', 'Normal', 'phys', 65, 100, { first: true }), m('Recover', 'Normal', 'status', 0, 100, { heal: true }), m('Swords Dance', 'Normal', 'status', 0, 100, { up: ['atk', 'atk'] }), m('Swift', 'Normal', 'spec', 65),
  m('Flamethrower', 'Fire', 'spec', 90, 100, { gives: 'burn', chance: 10 }), m('Flare Blitz', 'Fire', 'phys', 110, 100, { recoil: true }), m('Will-O-Wisp', 'Fire', 'status', 0, 85, { gives: 'burn', chance: 100 }), m('V-create', 'Fire', 'phys', 120, 85), m('Blaze Kick', 'Fire', 'phys', 85, 95, { gives: 'burn', chance: 10 }), m('Fire Fang', 'Fire', 'phys', 70, 95, { gives: 'burn', chance: 10 }),
  m('Surf', 'Water', 'spec', 90), m('Hydro Pump', 'Water', 'spec', 110, 80), m('Waterfall', 'Water', 'phys', 85), m('Aqua Jet', 'Water', 'phys', 40, 100, { first: true }), m('Scald', 'Water', 'spec', 80, 100, { gives: 'burn', chance: 30 }), m('Origin Pulse', 'Water', 'spec', 110, 85),
  m('Thunderbolt', 'Electric', 'spec', 90, 100, { gives: 'par', chance: 10 }), m('Thunder Wave', 'Electric', 'status', 0, 90, { gives: 'par', chance: 100 }), m('Thunder', 'Electric', 'spec', 110, 75, { gives: 'par', chance: 30 }), m('Thunder Punch', 'Electric', 'phys', 75, 100, { gives: 'par', chance: 10 }),
  m('Energy Ball', 'Grass', 'spec', 90), m('Giga Drain', 'Grass', 'spec', 75, 100, { drain: true }), m('Leaf Blade', 'Grass', 'phys', 90), m('Seed Flare', 'Grass', 'spec', 110, 85), m('Seed Bomb', 'Grass', 'phys', 80),
  m('Ice Beam', 'Ice', 'spec', 90), m('Ice Shard', 'Ice', 'phys', 40, 100, { first: true }), m('Blizzard', 'Ice', 'spec', 110, 75), m('Ice Punch', 'Ice', 'phys', 75), m('Present', 'Ice', 'phys', 95, 90),
  m('Close Combat', 'Fighting', 'phys', 110, 90), m('Aura Sphere', 'Fighting', 'spec', 85), m('Drain Punch', 'Fighting', 'phys', 75, 100, { drain: true }), m('Bulk Up', 'Fighting', 'status', 0, 100, { up: ['atk', 'def'] }), m('Brick Break', 'Fighting', 'phys', 75),
  m('Sludge Bomb', 'Poison', 'spec', 90), m('Poison Jab', 'Poison', 'phys', 80), m('Earthquake', 'Ground', 'phys', 100), m('Mud Shot', 'Ground', 'spec', 65), m('Earth Power', 'Ground', 'spec', 90),
  m('Air Slash', 'Flying', 'spec', 75, 95), m('Hurricane', 'Flying', 'spec', 110, 75), m('Brave Bird', 'Flying', 'phys', 110, 100, { recoil: true }), m('Dragon Ascent', 'Flying', 'phys', 110, 90), m('Drill Peck', 'Flying', 'phys', 80),
  m('Psychic', 'Psychic', 'spec', 90), m('Calm Mind', 'Psychic', 'status', 0, 100, { up: ['spa', 'spd'] }), m('Zen Headbutt', 'Psychic', 'phys', 80, 90), m('Psystrike', 'Psychic', 'spec', 95), m('Agility', 'Psychic', 'status', 0, 100, { up: ['spe', 'spe'] }),
  m('Bug Buzz', 'Bug', 'spec', 90), m('X-Scissor', 'Bug', 'phys', 80), m('Leech Life', 'Bug', 'phys', 80, 100, { drain: true }), m('Quiver Dance', 'Bug', 'status', 0, 100, { up: ['spa', 'spe'] }),
  m('Rock Slide', 'Rock', 'phys', 75, 90), m('Stone Edge', 'Rock', 'phys', 100, 80), m('Power Gem', 'Rock', 'spec', 80), m('Salt Cure', 'Rock', 'phys', 80, 100, { gives: 'burn', chance: 20 }),
  m('Shadow Ball', 'Ghost', 'spec', 85), m('Shadow Claw', 'Ghost', 'phys', 80), m('Shadow Sneak', 'Ghost', 'phys', 40, 100, { first: true }),
  m('Dragon Claw', 'Dragon', 'phys', 85), m('Dragon Pulse', 'Dragon', 'spec', 85), m('Dragon Dance', 'Dragon', 'status', 0, 100, { up: ['atk', 'spe'] }), m('Outrage', 'Dragon', 'phys', 105, 90),
  m('Dark Pulse', 'Dark', 'spec', 80), m('Crunch', 'Dark', 'phys', 80), m('Night Slash', 'Dark', 'phys', 75), m('Sucker Punch', 'Dark', 'phys', 50, 100, { first: true }),
  m('Meteor Mash', 'Steel', 'phys', 90, 90), m('Bullet Punch', 'Steel', 'phys', 40, 100, { first: true }), m('Flash Cannon', 'Steel', 'spec', 80), m('Iron Defense', 'Steel', 'status', 0, 100, { up: ['def', 'def'] }),
  m('Moonblast', 'Fairy', 'spec', 95), m('Play Rough', 'Fairy', 'phys', 90, 90), m('Dazzling Gleam', 'Fairy', 'spec', 80), m('Baby-Doll Eyes', 'Fairy', 'spec', 45, 100, { first: true }),
]
export const MOVES: Record<string, Move> = Object.fromEntries(LIST.map(x => [x.name, x]))

/** Types, then HP, Attack, Defense, Sp. Atk, Sp. Def and Speed, then four moves. */
const DEX: Record<number, [types: string, stats: number[], moves: string]> = {
  376: ['Steel Psychic', [80, 135, 130, 95, 90, 70], 'Meteor Mash,Zen Headbutt,Earthquake,Bullet Punch'], 382: ['Water', [100, 100, 90, 150, 140, 90], 'Origin Pulse,Ice Beam,Thunder,Calm Mind'],
  609: ['Ghost Fire', [60, 55, 90, 145, 90, 80], 'Shadow Ball,Flamethrower,Energy Ball,Will-O-Wisp'], 445: ['Dragon Ground', [108, 130, 95, 80, 85, 102], 'Earthquake,Dragon Claw,Stone Edge,Swords Dance'],
  471: ['Ice', [65, 60, 110, 130, 95, 65], 'Ice Beam,Shadow Ball,Ice Shard,Recover'], 10041: ['Water Dark', [95, 155, 109, 70, 130, 81], 'Waterfall,Crunch,Earthquake,Dragon Dance'],
  134: ['Water', [130, 65, 60, 110, 95, 65], 'Surf,Ice Beam,Scald,Recover'], 150: ['Psychic', [106, 110, 90, 154, 90, 130], 'Psystrike,Aura Sphere,Shadow Ball,Recover'],
  10079: ['Dragon Flying', [105, 180, 100, 180, 100, 115], 'Dragon Ascent,Dragon Claw,Extreme Speed,Dragon Dance'], 149: ['Dragon Flying', [91, 134, 95, 100, 100, 80], 'Outrage,Hurricane,Thunder Punch,Extreme Speed'],
  666: ['Bug Flying', [80, 52, 50, 90, 50, 89], 'Hurricane,Bug Buzz,Energy Ball,Quiver Dance'], 884: ['Steel Dragon', [70, 95, 115, 120, 50, 85], 'Flash Cannon,Dragon Pulse,Thunderbolt,Iron Defense'],
  94: ['Ghost Poison', [60, 65, 60, 130, 75, 110], 'Shadow Ball,Sludge Bomb,Thunderbolt,Will-O-Wisp'], 653: ['Fire', [40, 45, 40, 62, 60, 60], 'Flamethrower,Psychic,Quick Attack,Will-O-Wisp'],
  196: ['Psychic', [65, 65, 60, 130, 95, 110], 'Psychic,Shadow Ball,Dazzling Gleam,Calm Mind'], 722: ['Grass Flying', [68, 55, 55, 50, 50, 42], 'Leaf Blade,Brave Bird,Shadow Sneak,Swords Dance'],
  869: ['Fairy', [65, 60, 75, 110, 121, 64], 'Moonblast,Energy Ball,Calm Mind,Recover'], 794: ['Bug Fighting', [107, 139, 139, 53, 53, 79], 'Leech Life,Drain Punch,Ice Punch,Bulk Up'],
  133: ['Normal', [55, 55, 50, 45, 65, 55], 'Body Slam,Quick Attack,Shadow Claw,Swords Dance'], 492: ['Grass', [100, 100, 100, 100, 100, 100], 'Seed Flare,Earth Power,Dazzling Gleam,Recover'],
  197: ['Dark', [95, 65, 110, 60, 130, 65], 'Crunch,Sucker Punch,Thunder Wave,Recover'], 135: ['Electric', [65, 65, 60, 110, 95, 130], 'Thunderbolt,Shadow Ball,Quick Attack,Thunder Wave'],
  448: ['Fighting Steel', [70, 110, 70, 115, 70, 90], 'Close Combat,Meteor Mash,Extreme Speed,Swords Dance'], 282: ['Psychic Fairy', [68, 65, 65, 125, 115, 80], 'Moonblast,Psychic,Thunderbolt,Calm Mind'],
  359: ['Dark', [65, 130, 60, 75, 60, 75], 'Night Slash,Play Rough,Sucker Punch,Swords Dance'], 10253: ['Poison Ground', [55, 45, 45, 25, 25, 15], 'Earthquake,Poison Jab,Waterfall,Recover'],
  327: ['Normal', [60, 60, 60, 60, 60, 60], 'Body Slam,Zen Headbutt,Sucker Punch,Thunder Wave'], 10198: ['Bug Flying', [60, 45, 50, 90, 80, 70], 'Bug Buzz,Hurricane,Giga Drain,Quiver Dance'],
  396: ['Normal Flying', [40, 55, 30, 30, 30, 60], 'Brave Bird,Body Slam,Quick Attack,Close Combat'], 255: ['Fire', [45, 60, 40, 70, 50, 45], 'Flamethrower,Brick Break,Quick Attack,Will-O-Wisp'],
  248: ['Rock Dark', [100, 134, 110, 95, 100, 61], 'Stone Edge,Crunch,Earthquake,Dragon Dance'], 1009: ['Water Dragon', [99, 83, 91, 125, 83, 109], 'Hydro Pump,Dragon Pulse,Flamethrower,Aqua Jet'],
  257: ['Fire Fighting', [80, 120, 70, 110, 70, 80], 'Blaze Kick,Close Combat,Brave Bird,Bulk Up'], 251: ['Psychic Grass', [100, 100, 100, 100, 100, 100], 'Psychic,Giga Drain,Earth Power,Recover'],
  225: ['Ice Flying', [45, 55, 45, 65, 45, 75], 'Present,Drill Peck,Ice Shard,Recover'], 446: ['Normal', [135, 85, 40, 40, 85, 5], 'Body Slam,Crunch,Earthquake,Recover'],
  932: ['Rock', [55, 55, 75, 35, 35, 25], 'Salt Cure,Earthquake,Iron Defense,Recover'], 347: ['Rock Bug', [45, 95, 50, 40, 50, 75], 'X-Scissor,Rock Slide,Aqua Jet,Swords Dance'],
  494: ['Psychic Fire', [100, 100, 100, 100, 100, 100], 'V-create,Zen Headbutt,Thunder Punch,Quick Attack'], 778: ['Ghost Fairy', [55, 90, 80, 50, 105, 96], 'Play Rough,Shadow Claw,Shadow Sneak,Swords Dance'],
}
const EVEN = 560
/** Each Pokémon keeps its own shape, a fast one stays fast, but all totals are evened out so any favorite can win. */
export function profile(id: number) {
  const [types, base, moves] = DEX[id], k = EVEN / base.reduce((a, b) => a + b, 0), [hp, atk, def, spa, spd, spe] = base.map(b => Math.round(Math.min(170, Math.max(40, b * k))))
  const s = (b: number) => Math.floor((2 * b + 31) / 2) + 5
  return { types: types.split(' '), max: Math.floor((Math.floor((2 * hp + 31) / 2) + 60) * 1.35), stats: { atk: s(atk), def: s(def), spa: s(spa), spd: s(spd), spe: s(spe) } as Record<Stat, number>, moves: moves.split(',').map(n => MOVES[n]) }
}
export const HAS = (id: number) => id in DEX

export interface Fighter { id: number; hp: number; max: number; status: Status; up: Record<Stat, number>; heals: number }
export interface Team { mons: Fighter[]; on: number }
/** One line of the story, with the scene as it stands at that moment. */
export interface Beat { text: string; scene: [Team, Team]; hit?: Side; act?: Side }
export interface Match { beats: Beat[]; teams: [Team, Team]; need: [boolean, boolean]; used: [number, number]; winner: Side | null; turn: number }

export const HEALS = 2
const LIMIT = 60
const fresh = () => ({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0 })
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const WORDS: Record<Stat, string> = { atk: 'Attack', def: 'Defense', spa: 'Special Attack', spd: 'Special Defense', spe: 'Speed' }

export function canAct(teams: [Team, Team], side: Side, forced: boolean, act: Act) {
  const t = teams[side], f = t.mons[t.on]
  if (act.t === 'switch') return act.i !== t.on && (t.mons[act.i]?.hp ?? 0) > 0
  const move = !forced && profile(f.id).moves[act.i]
  return !!move && !(move.heal && f.heals < 1)
}
export function play(seed: number, picks: [number[], number[]], acts: [Act[], Act[]], names: [string, string], nameOf: (id: number) => string, quit: [boolean, boolean] = [false, false]): Match {
  const rnd = random(seed), beats: Beat[] = [], used: [number, number] = [0, 0]
  const teams = picks.map(ids => ({ on: 0, mons: ids.map(id => { const { max } = profile(id); return { id, hp: max, max, status: '', up: fresh(), heals: HEALS } as Fighter }) })) as [Team, Team]
  let need: [boolean, boolean] = [true, true], forced = false, winner: Side | null = null, turn = 1
  const cur = (s: Side) => teams[s].mons[teams[s].on], who = (s: Side) => `${names[s]}’s ${nameOf(cur(s).id)}`, other = (s: Side) => (1 - s) as Side
  const tell = (text: string, more: Partial<Beat> = {}) => beats.push({ text, scene: structuredClone(teams), ...more })
  const speed = (s: Side) => boosted(cur(s), 'spe') * (cur(s).status === 'par' ? 0.5 : 1)
  const boosted = (f: Fighter, k: Stat) => profile(f.id).stats[k] * (2 + f.up[k]) / 2
  const fell = (s: Side) => { if (cur(s).hp > 0) return false; tell(`${who(s)} fainted!`); if (winner == null && teams[s].mons.every(f => f.hp <= 0)) winner = other(s); return true }
  const swap = (s: Side, i: number) => { cur(s).up = fresh(); teams[s].on = i; tell(`${names[s]} sent out ${nameOf(cur(s).id)}!`, { act: s }) }
  function strike(s: Side, i: number) {
    const f = cur(s), foe = cur(other(s)), mine = profile(f.id), theirs = profile(foe.id), move = mine.moves[i]
    if (f.status === 'par' && rnd() < 0.25) return void tell(`${who(s)} is paralyzed and can’t move!`)
    tell(`${who(s)} used ${move.name}!`, { act: s })
    if (move.heal) { f.heals--; const gain = Math.min(f.max - f.hp, Math.floor(f.max / 2)); f.hp += gain; return void tell(gain ? `${who(s)} got some health back.` : 'But it was already at full health.') }
    if (move.up) { const kinds = [...new Set(move.up)]; for (const k of move.up) f.up[k] = Math.min(4, f.up[k] + 1); return void tell(`${who(s)}’s ${kinds.map(k => WORDS[k]).join(' and ')} rose!`) }
    if (rnd() * 100 >= move.acc) return void tell('It missed!')
    const x = matchup(move.type, theirs.types)
    if (!x) return void tell(`It doesn’t affect ${who(other(s))}.`)
    if (move.power) {
      const phys = move.kind === 'phys', crit = rnd() < 1 / 16, a = boosted(f, phys ? 'atk' : 'spa') * (phys && f.status === 'burn' ? 0.6 : 1), d = boosted(foe, phys ? 'def' : 'spd')
      const hurt = Math.min(foe.hp, Math.max(1, Math.floor((22 * move.power * a / d / 50 + 2) * x * (mine.types.includes(move.type) ? 1.5 : 1) * (crit ? 1.5 : 1) * (0.85 + rnd() * 0.15))))
      foe.hp -= hurt
      tell(`${crit ? 'A critical hit! ' : ''}${x > 1 ? 'It’s super effective!' : x < 1 ? 'It’s not very effective.' : crit ? '' : 'A solid hit.'}`.trim(), { hit: other(s) })
      const down = fell(other(s))
      if (move.drain && f.hp < f.max) { f.hp = Math.min(f.max, f.hp + Math.max(1, Math.floor(hurt / 2))); tell(`${who(s)} drained some health.`) }
      if (move.recoil) { f.hp = Math.max(0, f.hp - Math.max(1, Math.floor(hurt / 4))); tell(`${who(s)} was hurt by recoil.`, { hit: s }); fell(s) }
      if (down) return
    }
    if (move.gives) {
      const immune = theirs.types.includes(move.gives === 'burn' ? 'Fire' : 'Electric')
      if (!foe.status && !immune && (move.chance === 100 || rnd() * 100 < move.chance!)) { foe.status = move.gives; tell(`${who(other(s))} was ${move.gives === 'burn' ? 'burned' : 'paralyzed'}!`) }
      else if (!move.power) tell('But it had no effect.')
    }
  }
  tell(`${names[0]} sent out ${nameOf(cur(0).id)}!`, { act: 0 }); tell(`${names[1]} sent out ${nameOf(cur(1).id)}!`, { act: 1 })
  while (winner == null && ([0, 1] as Side[]).every(s => !need[s] || acts[s].length > used[s])) {
    const chose = ([0, 1] as Side[]).map(s => {
      if (!need[s]) return null
      const a = acts[s][used[s]++]
      if (canAct(teams, s, forced, a)) return a
      // A choice that makes no sense never stops the match: take the first one that does.
      return ([...[0, 1, 2, 3].map(i => ({ t: 'move', i })), ...teams[s].mons.map((_, i) => ({ t: 'switch', i }))] as Act[]).find(o => canAct(teams, s, forced, o))!
    })
    if (forced) { for (const s of [0, 1] as Side[]) if (chose[s]) swap(s, chose[s]!.i) }
    else {
      const rank = (s: Side) => (chose[s]!.t === 'switch' ? 2 : profile(cur(s).id).moves[chose[s]!.i].first ? 1 : 0), coin = rnd() < 0.5 ? 1 : -1
      const order = ([0, 1] as Side[]).sort((a, b) => rank(b) - rank(a) || speed(b) - speed(a) || (a - b) * coin)
      for (const s of order) if (winner == null && cur(s).hp > 0) { if (chose[s]!.t === 'switch') swap(s, chose[s]!.i); else if (cur(other(s)).hp > 0) strike(s, chose[s]!.i) }
      for (const s of order) if (winner == null && cur(s).hp > 0 && cur(s).status === 'burn') { cur(s).hp = Math.max(0, cur(s).hp - Math.floor(cur(s).max / 16)); tell(`${who(s)} is hurt by its burn.`, { hit: s }); fell(s) }
      turn++
      if (winner == null && turn > LIMIT) { const left = (s: Side) => teams[s].mons.reduce((n, f) => n + f.hp / f.max, 0); winner = left(0) >= left(1) ? 0 : 1; tell('Time! The healthier team takes it.') }
    }
    forced = cur(0).hp <= 0 || cur(1).hp <= 0
    need = forced ? [cur(0).hp <= 0, cur(1).hp <= 0] : [true, true]
  }
  if (winner == null && (quit[0] || quit[1])) { winner = quit[0] ? 1 : 0; tell(`${names[other(winner)]} left the battle.`) }
  if (winner != null) { need = [false, false]; tell(`${names[winner]} wins the battle!`) }
  return { beats, teams, need, used, winner, turn }
}
