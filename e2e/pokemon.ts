import { Dex } from '@pkmn/sim'
import type { BrowserContext, Page } from '@playwright/test'
import { fakeSets } from '../tests/fake-sets'
const dex = Dex.forGen(4), name = new Map<number, string>(); for (const s of dex.species.all()) if (s.num > 0 && !s.forme && !name.has(s.num)) name.set(s.num, s.name)
const sets = fakeSets(n => name.get(n)!)
/** No sprites, and made-up sets in place of the real collection. */
export const stubSets = (c: BrowserContext) => c.route('https://raw.githubusercontent.com/**', r => { const g = /sets\/gen(\d)/.exec(r.request().url()); return g ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: sets[Number(g[1])] }) : r.abort() })
export async function pick(p: Page, n: string) { await p.getByLabel('Search Pokémon').fill(n); await p.getByRole('button', { name: new RegExp('^(★ Shiny ?)?' + n) }).first().click(); await p.getByRole('dialog', { name: n }).getByRole('button', { name: 'Use' }).first().click() }
