import { expect, test, type BrowserContext } from '@playwright/test'
import sample from '../src/data/sample-trip.json' with { type: 'json' }
const URL_ = 'http://localhost:4174'
test.beforeEach(({ context }) => context.routeWebSocket(/supabase/, () => {}))
/** Stands in for Supabase so the sign-in and sync flows can be driven without an account. */
function backend(member = true) {
  const rows = new Map<string, any>(), files = new Map<string, Buffer>(), ctl = { filesDown: false }
  for (const [collection, items] of Object.entries(sample.collections)) for (const d of items as any[]) rows.set(collection + d.id, { trip_id: 't', collection, id: d.id, data: d, deleted: false })
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
  return { rows, files, ctl, attach: (c: BrowserContext) => c.route('https://test.supabase.co/**', async r => {
    const q = r.request(), u = new URL(q.url()), json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, json: body })
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname.endsWith('/token')) return q.postDataJSON().password === 'right' ? json(200, { access_token: 'x.' + Buffer.from(JSON.stringify({ sub: 'u1', exp: 4e9 })).toString('base64url') + '.x', token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user: { id: 'u1', aud: 'authenticated', email: 'first@example.com' } }) : json(400, { code: 'invalid_credentials', message: 'Invalid login credentials' })
    if (u.pathname.endsWith('/trip_members')) return json(200, member ? [{ trip_id: 't' }] : [])
    if (u.pathname.endsWith('/items')) { if (q.method() === 'GET') return json(200, [...rows.values()]); for (const x of q.postDataJSON()) rows.set(x.collection + x.id, x); return r.fulfill({ status: 201, headers: cors }) }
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
async function signIn(c: BrowserContext, password = 'right') { const p = await c.newPage(); await p.goto(URL_); await p.getByLabel('Email').fill('first@example.com'); await p.getByLabel('Password').fill(password); await p.getByRole('button', { name: 'Sign in' }).click(); return p }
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
