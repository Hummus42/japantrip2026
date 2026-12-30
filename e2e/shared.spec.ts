import { expect, test, type BrowserContext } from '@playwright/test'
import sample from '../src/data/sample-trip.json' with { type: 'json' }
import { pick, stubSets } from './pokemon'
const URL_ = 'http://localhost:4174'
test.beforeEach(({ context }) => context.routeWebSocket(/supabase/, () => {}))
/** Stands in for Supabase so the sign-in and sync flows can be driven without an account. */
function backend(member = true) {
  const rows = new Map<string, any>(), files = new Map<string, Buffer>(), ctl = { filesDown: false, itemsDown: '' }
  for (const [collection, items] of Object.entries(sample.collections)) for (const d of items as any[]) rows.set(collection + d.id, { trip_id: 't', collection, id: d.id, data: d, deleted: false })
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
  const who = (q: any) => (q.postDataJSON().email.startsWith('second') ? 'u2' : 'u1')
  return { rows, files, ctl, attach: (c: BrowserContext, phone = '') => c.route('https://test.supabase.co/**', async r => {
    const q = r.request(), u = new URL(q.url()), json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, json: body })
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname.endsWith('/token')) return q.postDataJSON().password === 'right' ? json(200, { access_token: 'x.' + Buffer.from(JSON.stringify({ sub: who(q), exp: 4e9 })).toString('base64url') + '.x', token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user: { id: who(q), aud: 'authenticated', email: 'first@example.com' } }) : json(400, { code: 'invalid_credentials', message: 'Invalid login credentials' })
    if (u.pathname.endsWith('/trip_members')) return json(200, member ? [{ trip_id: 't' }] : [])
    if (u.pathname.endsWith('/items')) { if (phone && ctl.itemsDown === phone) return r.abort(); const only = u.searchParams.get('collection')?.slice(3); if (q.method() === 'GET') return json(200, [...rows.values()].filter(x => !only || x.collection === only)); for (const x of q.postDataJSON()) rows.set(x.collection + x.id, x); return r.fulfill({ status: 201, headers: cors }) }
    if (u.pathname.startsWith('/storage/')) {
      if (ctl.filesDown) return r.abort()
      if (q.method() === 'DELETE') { for (const p of q.postDataJSON().prefixes) files.delete(p); return json(200, []) }
      const path = u.pathname.split('trip-photos/')[1]
      if (q.method() === 'POST') { files.set(path, q.postDataBuffer() ?? Buffer.from('')); return json(200, { Id: '1', Key: path }) }
      return files.has(path) ? r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'image/jpeg' }, path: 'src/assets/photos/gion.jpg' }) : json(404, { message: 'not found' })
    }
    return json(200, {})
  }) }
}
async function signIn(c: BrowserContext, password = 'right', email = 'first@example.com') { const p = await c.newPage(); await p.goto(URL_); await p.getByLabel('Email').fill(email); await p.getByLabel('Password').fill(password); await p.getByRole('button', { name: 'Sign in' }).click(); return p }
test('signed-out visitors see only the sign-in page', async ({ context }) => { const b = backend(); await b.attach(context); const p = await signIn(context, 'wrong'); await expect(p.getByRole('alert')).toContainText('do not match'); expect(await p.content()).not.toContain('Example museum') })
test('an account that is not on the list sees nothing', async ({ context }) => { await backend(false).attach(context); const p = await signIn(context); await expect(p.getByText('not on the traveler list')).toBeVisible() })
test('two phones share changes, and signing out clears the device', async ({ browser }) => {
  const b = backend(), one = await browser.newContext(), two = await browser.newContext(); for (const c of [one, two]) { await c.routeWebSocket(/supabase/, () => {}); await b.attach(c) }
  const p = await signIn(one); await expect(p.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await p.goto(URL_ + '/#/shop'); await p.getByLabel('Purchased: Example teapot').check(); await expect.poll(() => b.rows.get('shoppings1').data.bought).toBe(true)
  const q = await signIn(two); await expect(q.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await q.goto(URL_ + '/#/shop'); await expect(q.getByLabel('Purchased: Example teapot')).toBeChecked()
  await p.goto(URL_ + '/#/backup'); await p.getByRole('button', { name: 'Sign out' }).click(); await expect(p.getByLabel('Password')).toBeVisible(); expect(await p.evaluate(() => JSON.stringify(localStorage))).not.toContain('teapot'); await one.close(); await two.close()
})
test('the saved trip opens with no signal after the sign-in has expired', async ({ context }) => {
  await backend().attach(context); const p = await signIn(context); await expect(p.getByRole('heading', { name: 'Stamp book' })).toBeVisible()
  await p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.endsWith('-auth-token'))!, v = JSON.parse(localStorage[k]); v.expires_at = 1; localStorage[k] = JSON.stringify(v) })
  await context.unroute('https://test.supabase.co/**'); await context.route('https://test.supabase.co/**', r => r.abort()); await p.reload(); await expect(p.getByRole('heading', { name: 'Stamp book' })).toBeVisible({ timeout: 3000 })
})
test('a photo taken with no signal uploads later and appears on the other phone', async ({ browser }) => {
  const b = backend(), one = await browser.newContext(), two = await browser.newContext(); for (const c of [one, two]) { await c.routeWebSocket(/supabase/, () => {}); await b.attach(c) }
  const p = await signIn(one); await expect(p.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await p.goto(URL_ + '/#/day/2'); b.ctl.filesDown = true
  await p.locator('#stop-a2 input[type=file]').setInputFiles('src/assets/photos/bamboo.jpg'); await expect(p.getByText('1 waiting for a connection')).toBeVisible(); expect([...b.rows.keys()].some(k => k.startsWith('photos'))).toBe(false)
  await p.reload(); await expect(p.locator('#stop-a2').getByRole('button', { name: 'Photo waiting to upload' })).toBeVisible()
  b.ctl.filesDown = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await expect(p.locator('#stop-a2').getByRole('button', { name: /^Open photo/ })).toBeVisible(); await expect.poll(() => b.files.size).toBe(2); expect([...b.files.keys()].every(k => k.startsWith('t/'))).toBe(true)
  const q = await signIn(two); await expect(q.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await q.goto(URL_ + '/#/photos'); await expect(q.locator('main img[src^=blob]')).toBeVisible()
  await q.getByRole('button', { name: /^Open photo/ }).click(); await q.getByRole('button', { name: 'Delete' }).click(); await q.getByRole('button', { name: 'Delete photo' }).click(); await expect.poll(() => b.files.size).toBe(0); await one.close(); await two.close()
})
test('two phones play a whole battle, through a tunnel, and agree on the winner', async ({ browser }) => {
  test.setTimeout(90000)
  const b = backend(), one = await browser.newContext(), two = await browser.newContext(); for (const id of [376, 255, 150, 94]) b.rows.set('settingsmon-' + id, { trip_id: 't', collection: 'settings', id: 'mon-' + id, data: { id: 'mon-' + id, found: '2030-01-01' }, deleted: false })
  for (const [c, n] of [[one, 'one'], [two, 'two']] as const) { await c.routeWebSocket(/supabase/, () => {}); await stubSets(c); await b.attach(c, n) }
  const p = await signIn(one), q = await signIn(two, 'right', 'second@example.com'); for (const x of [p, q]) { await expect(x.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await x.goto(URL_ + '/#/battle') }
  const team = async (x: typeof p, go: string) => { for (const n of ['Metagross', 'Torchic', 'Mewtwo']) await pick(x, n); await x.getByRole('button', { name: go }).click() }
  await p.getByLabel('Your trainer name').fill('Red'); await p.getByRole('button', { name: 'Challenge the other phone' }).click(); await team(p, 'Send the challenge'); await expect(p.getByText('Waiting for your rival')).toBeVisible()
  await q.getByLabel('Your trainer name').fill('Blue'); await expect(q.getByText('Red challenges you!')).toBeVisible({ timeout: 12000 }); await q.getByRole('button', { name: 'Accept the challenge' }).click(); await team(q, 'Start the battle')
  const story = (x: typeof p) => x.locator('section[aria-label=Battle] > button').first(), choose = async (x: typeof p) => { await x.evaluate(async () => { const box = () => document.querySelector('section[aria-label=Battle]'); for (let i = 0; i < 60; i++) { const more = box()?.querySelector('span.text-beni[aria-hidden]')?.parentElement; if (!more) break; more.click(); await new Promise(r => setTimeout(r)) } const all = [...(box()?.querySelectorAll<HTMLButtonElement>('ul button') ?? [])].filter(e => !e.disabled); all[Math.floor(Math.random() * all.length)]?.click() }) }
  await expect(story(p)).toBeVisible({ timeout: 10000 })
  // Phone one goes into a tunnel, chooses, reloads, and comes out again.
  b.ctl.itemsDown = 'one'; for (let i = 0; i < 4 && !(await p.getByText('No signal. Your move is saved').isVisible()); i++) { await choose(p); await p.waitForTimeout(300) } await expect(p.getByText('No signal. Your move is saved')).toBeVisible({ timeout: 8000 })
  expect([...b.rows.values()].find(r => r.collection === 'games' && r.data.name === 'Red').data.acts).toHaveLength(0); await p.reload(); await expect(p.getByText('No signal. Your move is saved')).toBeVisible({ timeout: 8000 }); b.ctl.itemsDown = ''
  await expect.poll(() => [...b.rows.values()].find(r => r.collection === 'games' && r.data.name === 'Red').data.acts.length, { timeout: 8000 }).toBe(1)
  const over = (x: typeof p) => x.getByRole('button', { name: 'Battle again' }).isVisible()
  // The live connection is stubbed out here, so nudge each phone to look for the other's move.
  for (let i = 0; i < 400 && !((await over(p)) && (await over(q))); i++) { for (const x of [p, q]) { await choose(x); await x.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))) } await p.waitForTimeout(30) }
  const says = await story(p).textContent(); expect(says).toMatch(/^(Red|Blue) won the battle!/); expect(await story(q).textContent()).toBe(says)
  await expect.poll(() => [...b.rows.values()].filter(r => r.collection === 'games').map(r => r.data.result).sort()).toEqual(['lost', 'won'])
  await p.getByRole('button', { name: 'Back to the lobby' }).click(); await expect(p.getByText(/Your record: (1 won, 0 lost|0 won, 1 lost)/)).toBeVisible(); await one.close(); await two.close()
})
test('a badge won with no signal survives a reload, then reaches the other devices', async ({ browser }) => {
  test.setTimeout(60000)
  const b = backend(), ctx = await Promise.all([0, 1, 2].map(() => browser.newContext())); for (const [i, c] of ctx.entries()) { await c.routeWebSocket(/supabase/, () => {}); await stubSets(c); await b.attach(c, 'phone' + i) }
  const p = await signIn(ctx[0]); await expect(p.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await p.goto(URL_ + '/#/gyms'); await expect(p.getByText('0 of 32 badges')).toBeVisible(); await expect(p.getByRole('button', { name: 'Misty, Gym Leader, locked' })).toBeDisabled(); b.ctl.itemsDown = 'phone0'
  await p.getByRole('button', { name: /^Brock/ }).click(); await p.getByRole('button', { name: 'Choose your team' }).click(); await pick(p, 'Kyogre'); await pick(p, 'Suicune'); await p.getByRole('button', { name: 'Battle Brock' }).click()
  const turn = () => p.evaluate(async () => { const box = () => document.querySelector('section[aria-label=Battle]'); for (let i = 0; i < 80; i++) { const more = box()?.querySelector('span.text-beni[aria-hidden]')?.parentElement; if (!more) break; more.click(); await new Promise(r => setTimeout(r)) } (box()?.querySelector('ul button:enabled') as HTMLElement | null)?.click() })
  await turn(); await p.getByRole('button', { name: 'Save and leave' }).click(); await p.reload(); await expect(p.getByText('Your battle with Brock is waiting')).toBeVisible(); await p.getByRole('button', { name: 'Continue' }).click()
  for (let i = 0; i < 60 && !(await p.getByText('You earned the Boulder Badge!').isVisible()); i++) { await turn(); await p.waitForTimeout(30) } await expect(p.getByText('You earned the Boulder Badge!')).toBeVisible()
  expect([...b.rows.keys()].some(k => k.startsWith('quest'))).toBe(false); await p.reload(); await expect(p.getByText('1 of 32 badges')).toBeVisible(); await expect(p.getByRole('button', { name: 'Misty, Gym Leader, ready to battle' })).toBeEnabled()
  b.ctl.itemsDown = ''; await p.evaluate(() => dispatchEvent(new Event('online'))); await expect.poll(() => [...b.rows.keys()].filter(k => k.includes(':win:'))).toEqual(['questu1:win:kanto-0'])
  const own = await signIn(ctx[1]), partner = await signIn(ctx[2], 'right', 'second@example.com'); for (const x of [own, partner]) { await expect(x.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await x.goto(URL_ + '/#/gyms') }
  await expect(own.getByText('1 of 32 badges')).toBeVisible(); await expect(partner.getByText('0 of 32 badges, 0 of 4 regions. Your')).toBeVisible(); await expect(partner.getByText('Your travel partner: 1 of 32 badges')).toBeVisible(); for (const c of ctx) await c.close()
})
