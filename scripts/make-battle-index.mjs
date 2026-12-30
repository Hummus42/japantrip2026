/**
 * Chooses three sets for every Pokémon from generations 1 to 4 and writes src/data/battle-index.json.
 * Smogon's analysis sets are copyrighted by Smogon and its contributors, so the file holds only pointers to them:
 * which generation, tier, set name and which of the listed options is legal. The app loads the sets themselves
 * from the public pkmn/smogon collection. Where fewer than three legal sets exist, a set is built here.
 * Run: node scripts/make-battle-index.mjs <commit>
 */
import { writeFileSync } from 'node:fs'
import { Dex, TeamValidator } from '@pkmn/sim'
import { GUESTS } from './battle-guests.mjs'

const SHA = process.argv[2] // a commit of github.com/pkmn/smogon: git ls-remote https://github.com/pkmn/smogon main
const GENS = [4, 3, 5], data = {}
await Promise.all(GENS.map(async g => { data[g] = await (await fetch(`https://raw.githubusercontent.com/pkmn/smogon/${SHA}/data/sets/gen${g}.json`)).json() }))
const dex = Dex.forGen(4), judge = new TeamValidator('gen4anythinggoes', Dex), STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const opts = x => (Array.isArray(x) ? x : x == null ? [] : [x]), evs = e => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...e }), ivs = v => Object.fromEntries(STATS.map(s => [s, v?.[s] ?? 31]))
const HP = /^Hidden Power \[?(\w+)\]?$/i
function legal(species, set) {
  if (new Set(set.moves.map(m => dex.moves.get(m).id)).size !== set.moves.length || set.moves.some(m => { const v = dex.moves.get(m); return !v.exists || v.isNonstandard === 'Future' })) return false
  if (set.item && dex.items.get(set.item).isNonstandard) return false
  // Hidden Power is checked with the IVs it would need; the game itself gives everyone perfect IVs.
  const hp = set.moves.map(m => HP.exec(m)?.[1] ?? /^hiddenpower(\w+)$/.exec(dex.moves.get(m).id)?.[1]).find(Boolean)
  const problems = judge.validateSet({ name: '', species: species.name, item: set.item ?? '', ability: set.ability, moves: [...set.moves], nature: set.nature, evs: evs(set.evs), ivs: ivs(hp && dex.types.get(hp).HPivs), level: 100, gender: '' }, {})
  return !problems?.length
}
const SKIP = /vgc|doubles|1v1|anythinggoes|battlestadium|monotype/, ORDER = ['ou', 'uu', 'nu', 'pu', 'zu', 'ubers', 'lc'], TIER = { OU: 'ou', UUBL: 'ou', UU: 'uu', NUBL: 'uu', NU: 'nu', PUBL: 'nu', PU: 'pu', ZU: 'zu', ZUBL: 'pu', Uber: 'ubers', LC: 'lc', NFE: 'nu' }
const FLAT = ['Oran Berry', 'Berry Juice', 'Eviolite'] // little use at level 100, or not in generation 4
function* options(species, s) {
  const abilities = opts(s.ability).length ? opts(s.ability).map((_, i) => i) : Object.values(species.abilities).map(a => '=' + a), items = opts(s.item).length ? opts(s.item).map((x, i) => (FLAT.includes(x) ? (x === 'Eviolite' ? '=Leftovers' : '=Sitrus Berry') : i)) : ['=Leftovers']
  const slots = s.moves.map(opts), idx = slots.map(() => 0)
  for (let n = 0; n < 400; n++) {
    for (const ability of abilities) for (const item of items) yield { m: [...idx], item, ability }
    let k = slots.length - 1; while (k >= 0 && ++idx[k] >= slots[k].length) idx[k--] = 0
    if (k < 0) return
  }
}
const take = (v, i) => (typeof i === 'string' ? i.slice(1) : opts(v)[i])
const print = s => [...s.moves].map(m => dex.moves.get(m).id).sort().join() + '|' + s.item

/** Sets of our own, from moves the Pokémon can really learn by generation 4. */
function build(species) {
  const learn = {}; for (let s = species; s?.exists; s = s.prevo ? dex.species.get(s.prevo) : null) for (const [m, from] of Object.entries(dex.species.getLearnsetData(s.id).learnset ?? {})) if (from.some(f => /^[34][LMTE]/.test(f))) learn[m] = 1
  const moves = Object.keys(learn).map(m => dex.moves.get(m)).filter(m => m.exists && !m.isNonstandard), b = species.baseStats, has = id => moves.some(m => m.id === id)
  const bad = new Set('hyperbeam gigaimpact blastburn hydrocannon frenzyplant roaroftime rockwrecker solarbeam razorwind skyattack skullbash focuspunch dreameater snore lastresort selfdestruct explosion fly dig dive bounce shadowforce futuresight doomdesire naturalgift fling suckerpunch falseswipe secretpower synchronoise spitup beatup overheat dracometeor leafstorm psychoboost uproar rollout iceball furycutter eruption waterspout present magnitude trumpcard frustration punishment'.split(' '))
  const worth = (m, kind) => { if (!m.basePower || bad.has(m.id) || m.id.startsWith('hiddenpower')) return 0; const c = m.category === 'Physical' ? b.atk : b.spa; return (m.id === 'return' ? 102 : m.basePower) * (Array.isArray(m.multihit) ? 3 : m.multihit ?? 1) * (m.accuracy === true ? 1 : m.accuracy / 100) * (species.types.includes(m.type) ? 1.5 : 1) * c * (kind && m.category !== kind ? 0.55 : 1) * (m.recoil ? 0.9 : 1) * (m.priority < 0 ? 0.6 : 1) }
  const top = kind => moves.filter(m => m.category === kind).map(m => worth(m, kind)).sort((x, y) => y - x).slice(0, 2).reduce((x, y) => x + y, 0), phys = top('Physical') >= top('Special')
  const attacks = (n, kind) => { const out = []; for (const m of moves.filter(m => worth(m, kind)).sort((x, y) => worth(y, kind) - worth(x, kind))) if (out.length < n && !out.some(o => o.type === m.type)) out.push(m); for (const m of moves.filter(m => m.basePower && !bad.has(m.id) && !m.id.startsWith('hiddenpower')).sort((x, y) => worth(y, kind) - worth(x, kind))) if (out.length < n && !out.includes(m)) out.push(m); return out.map(m => m.id) }
  const first = (...ids) => ids.find(has), fill = list => { const l = [...new Set(list.filter(Boolean))]; for (const m of [...attacks(4, main), ...'toxic protect rest substitute thunderwave willowisp irondefense harden stringshot splash'.split(' ').filter(has), ...moves.filter(m => m.category === 'Status' && !bad.has(m.id)).map(m => m.id), ...moves.map(m => m.id)]) if (l.length < 4 && !l.includes(m) && has(m)) l.push(m); return l.slice(0, 4) }
  const main = phys ? 'Physical' : 'Special', fast = b.spe >= 45, spe = fast ? { spe: 252 } : { hp: 252 }, big = phys ? 'atk' : 'spa', ability = species.abilities[0], up = phys ? first('swordsdance', 'dragondance', 'bulkup', 'curse', 'howl', 'agility', 'rockpolish') : first('nastyplot', 'calmmind', 'tailglow', 'growth', 'agility', 'workup'), heal = first('recover', 'softboiled', 'roost', 'slackoff', 'milkdrink', 'synthesis', 'moonlight', 'morningsun', 'wish', 'rest')
  const hurt = first('toxic', 'willowisp', 'thunderwave', 'leechseed', 'stunspore', 'yawn', 'sleeppowder'), wall = b.def >= b.spd ? 'def' : 'spd', boost = phys ? (fast ? 'Jolly' : 'Adamant') : fast ? 'Timid' : 'Modest'
  const list = [
    { name: 'Attacker', moves: fill(attacks(4, main)), item: 'Life Orb', nature: boost, evs: { [big]: 252, ...spe, [wall]: 4 } },
    { name: 'Bulky', moves: fill([heal, heal === 'rest' ? first('sleeptalk') : 'protect' && first('protect'), hurt, ...attacks(2, main)]), item: heal === 'rest' && !has('sleeptalk') ? 'Chesto Berry' : 'Leftovers', nature: phys ? (wall === 'def' ? 'Impish' : 'Careful') : wall === 'def' ? 'Bold' : 'Calm', evs: { hp: 252, [wall]: 252, [big]: 4 } },
    { name: up ? 'Setup' : 'All-out', moves: fill([up, ...attacks(up ? 3 : 4, main)]), item: up ? 'Focus Sash' : phys ? 'Choice Band' : 'Choice Specs', nature: phys ? 'Adamant' : 'Modest', evs: { [big]: 252, ...spe, [wall]: 4 } },
    { name: 'Survivor', moves: fill([first('substitute', 'protect', 'endure', 'irondefense', 'harden'), first('reversal', 'flail'), ...attacks(3, main)]), item: 'Sitrus Berry', nature: 'Hardy', evs: { hp: 252, [big]: 252, [wall]: 4 } },
  ]
  if (species.name === 'Arceus') return [
    { name: 'Swords Dance', moves: ['swordsdance', 'extremespeed', 'shadowclaw', 'recover'], item: 'Life Orb', nature: 'Adamant', evs: { atk: 252, spe: 252, hp: 4 }, ability },
    { name: 'Calm Mind', moves: ['calmmind', 'judgment', 'recover', 'willowisp'], item: 'Leftovers', nature: 'Bold', evs: { hp: 252, def: 160, spe: 96 }, ability },
    { name: 'Support', moves: ['stealthrock', 'willowisp', 'judgment', 'recover'], item: 'Leftovers', nature: 'Calm', evs: { hp: 252, spd: 252, def: 4 }, ability },
  ]
  const forced = species.name === 'Unown' ? ['hiddenpowerpsychic', 'hiddenpowerfighting', 'hiddenpowerghost', 'hiddenpowerfire'] : null
  return list.map((s, i) => ({ ...s, moves: forced ? [forced[i]] : s.moves, ability })).map(s => { if (legal(species, s)) return s; for (let k = s.moves.length - 1; k >= 0; k--) { const t = { ...s, moves: s.moves.filter((_, j) => j !== k) }; if (t.moves.length && legal(species, t)) return t } return null }).filter(Boolean)
}
const out = {}, count = {}, thin = []
for (const species of dex.species.all().filter(s => s.num > 0 && s.num <= 493 && !s.forme && !s.isNonstandard).sort((a, b) => a.num - b.num)) {
  const picked = [], seen = new Set(), add = (ref, set, from) => { const p = print(set); if (picked.length >= 3 || seen.has(p)) return; seen.add(p); picked.push(ref); count[from] = (count[from] ?? 0) + 1 }
  for (const g of GENS) {
    const e = data[g][species.name] ?? {}, own = TIER[species.tier], tiers = Object.keys(e).filter(t => !SKIP.test(t)).sort((a, b) => (b === own) - (a === own) || (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99)
    for (const t of tiers) for (const [name, s] of Object.entries(e[t])) {
      if (picked.length >= 3) break
      for (const o of options(species, s)) { const set = { moves: s.moves.map((m, i) => opts(m)[o.m[i]]), item: take(s.item, o.item), ability: take(s.ability, o.ability), nature: opts(s.nature)[0] ?? 'Hardy', evs: opts(s.evs)[0] ?? { hp: 252, atk: 252, spa: 4 } }; if (legal(species, set)) { add([g, t, name, o.m.join(''), o.item, o.ability], set, 'smogon gen ' + g); break } }
    }
  }
  if (picked.length < 3) for (const s of build(species)) add({ ...s, moves: s.moves.map(m => dex.moves.get(m).id) }, s, 'ours')
  if (picked.length < 3) thin.push(`${species.name}:${picked.length}`)
  out[species.num] = picked
}
for (const [num, sets] of Object.entries(GUESTS)) out[num] = sets
writeFileSync('src/data/battle-index.json', JSON.stringify({ sha: SHA, sets: out }).replace(/("\d+":\[)/g, '\n$1') + '\n')
console.log(Object.keys(out).length, 'Pokémon', count, 'fewer than three:', thin.join(' ') || 'none')
