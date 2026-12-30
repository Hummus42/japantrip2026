import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
const FILE = 'src/data/sample-trip.json'
import { pick, stubSets } from './pokemon'
test.beforeEach(async ({ context }) => { await context.route('https://tiles.openfreemap.org/**', r => r.abort()); await stubSets(context) })
async function open(page: Page, at = '2030-02-02T09:30:00+09:00') {
  await page.clock.install({ time: new Date(at) }); await page.goto('/')
  await page.setInputFiles('#import', FILE); await expect(page.getByRole('heading', { name: 'Stamp book' })).toBeVisible()
}
test('no trip is visible until a file is loaded', async ({ page }) => { await page.goto('/'); await expect(page.getByText('keeps everything on this device only')).toBeVisible(); await expect(page.getByText('Stamp book')).toHaveCount(0) })
test('home shows today in Japan and what is happening now', async ({ page }) => {
  await open(page); await expect(page.getByText(/Day 2 of 3/)).toBeVisible(); await expect(page.getByText('Happening now')).toBeVisible(); await expect(page.getByText('Example Hotel', { exact: true })).toBeVisible()
  await expect(page.locator('[aria-current=date]')).toHaveAttribute('href', '#/day/2')
})
test('countdown runs before departure', async ({ page }) => { await open(page, '2030-01-31T10:30:00-05:00'); const t = page.getByRole('timer'); await expect(t).toContainText('01'); const a = await t.textContent(); await page.clock.runFor(3000); expect(await t.textContent()).not.toBe(a) })
test('edit, complete, skip, add, move and undo survive a reload', async ({ page }) => {
  await open(page); await page.goto('/#/day/2')
  await page.getByLabel('Completed: Example museum').check()
  const stop = page.locator('#stop-a2'); await stop.getByText('Details and directions').click(); await stop.getByRole('button', { name: 'Edit or move' }).click()
  await page.getByLabel('Start', { exact: true }).fill('9 am'); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('alert')).toContainText('24-hour'); await page.getByLabel('Start', { exact: true }).fill('0915'); await page.getByRole('button', { name: 'Save' }).click(); await expect(stop).toContainText('09:15')
  const lunch = page.locator('#stop-a3'); await lunch.getByText('Details and directions').click(); await lunch.getByRole('button', { name: 'Skip' }).click(); await expect(lunch.getByText('Skipped')).toBeVisible()
  await page.getByRole('button', { name: 'Add a stop' }).click(); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('alert')).toContainText('Add a name')
  await page.getByLabel('Activity', { exact: true }).fill('New café'); await page.getByLabel('Start', { exact: true }).fill('15:00'); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('heading', { name: 'New café' })).toBeVisible()
  await page.reload(); await expect(page.getByRole('heading', { name: 'New café' })).toBeVisible(); await expect(page.getByLabel('Completed: Example museum')).toBeChecked(); await expect(stop).toContainText('09:15')
  const cafe = page.locator('li', { has: page.getByRole('heading', { name: 'New café' }) }); await cafe.getByText('Details and directions').click(); await cafe.getByRole('button', { name: 'Edit or move' }).click()
  await page.getByLabel('Day', { exact: true }).selectOption('2030-02-03'); await page.getByRole('button', { name: 'Save' }).click(); await expect(cafe).toHaveCount(0)
  await page.goto('/#/day/3'); await expect(page.getByRole('heading', { name: 'New café' })).toBeVisible()
  await page.locator('#stop-a5').getByText('Details and directions').click(); await page.locator('#stop-a5').getByRole('button', { name: 'Edit or move' }).click(); await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.locator('#stop-a5')).toHaveCount(0); await page.getByRole('button', { name: 'Undo' }).click(); await expect(page.locator('#stop-a5')).toBeVisible()
})
test('a booking status changes on the day as well', async ({ page }) => {
  await open(page); await page.goto('/#/bookings'); await page.getByRole('button', { name: 'Still to book' }).click(); await expect(page.getByRole('heading', { level: 2, name: /Example/ })).toHaveCount(1)
  await page.getByRole('listitem').getByLabel('Status').selectOption('Booked'); await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByLabel('Status').first().selectOption('Booked'); await expect(page.getByRole('heading', { level: 2, name: /Example/ })).toHaveCount(2)
  await page.getByRole('button', { name: 'Show reference' }).click(); await expect(page.getByText('SAMPLE', { exact: true })).toBeVisible()
  await page.goto('/#/day/2'); await expect(page.locator('#stop-a2').getByText('Booked', { exact: true })).toBeVisible()
})
test('shopping feeds the budget and the rate is editable', async ({ page }) => {
  await open(page); await page.goto('/#/shop'); await page.getByLabel('Purchased: Example teapot').check(); await page.getByRole('button', { name: 'Edit', exact: true }).click(); await page.getByLabel('Actual price (JPY)').fill('4,000'); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('alert')).toContainText('must be a number')
  await page.getByLabel('Actual price (JPY)').fill('4000'); await page.getByRole('button', { name: 'Save' }).click(); await page.goto('/#/budget'); await expect(page.getByRole('row', { name: /^Shopping/ })).toContainText('¥4,000')
  await page.getByRole('button', { name: 'Change rate' }).click(); await page.getByLabel('Yen per US dollar').fill('100'); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('row', { name: /^Shopping/ })).toContainText('$40')
})
test('search, lists, food and notes work', async ({ page }) => {
  await open(page); await page.goto('/#/search'); await page.locator('#search').fill('museum'); await expect(page.getByRole('status').filter({ hasText: 'found' })).toHaveText('2 found')
  await page.goto('/#/food'); await page.getByRole('button', { name: 'Add a restaurant' }).click(); await page.getByRole('textbox', { name: 'Restaurant' }).fill('Ramen bar'); await page.getByRole('button', { name: 'Save' }).click(); await expect(page.getByRole('heading', { name: 'Ramen bar' })).toBeVisible()
  await page.goto('/#/lists'); await page.getByLabel('Warm coat').first().check(); await page.reload(); await expect(page.getByLabel('Warm coat').first()).toBeChecked()
})
test('export and import give back the same trip', async ({ page }) => {
  await open(page); await page.goto('/#/backup'); const dl = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download backup' }).click(); const path = await (await dl).path(); const out = JSON.parse(readFileSync(path, 'utf8')); expect(out.collections.activities).toHaveLength(5)
  out.collections.settings[0].heading = 'Changed trip'; await page.setInputFiles('#import', { name: 't.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(out)) }); await page.getByRole('button', { name: 'Replace trip' }).click(); await expect(page.getByRole('link', { name: 'Changed trip' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(page.getByRole('link', { name: 'Sample Winter Trip' })).toBeVisible()
  await page.setInputFiles('#import', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await expect(page.getByRole('alert')).toContainText('not valid JSON')
})
test('every page fits the screen and has no errors', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await open(page)
  for (const w of [undefined, 360]) { if (w) await page.setViewportSize({ width: w, height: 740 }); for (const h of ['', 'days', 'day/2', 'bookings', 'hotels', 'shop', 'map', 'budget', 'lists', 'food', 'search', 'backup', 'print', 'dex', 'photos', 'battle', 'gyms']) { await page.goto('/#/' + h); await expect(page.locator('main, h1').first()).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), h).toBeLessThanOrEqual(0) } }
  expect(errors).toEqual([])
})
test('reloads with no connection', async ({ page, context }) => {
  await page.goto('/'); await page.evaluate(() => navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)); await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.setInputFiles('#import', FILE); await expect(page.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await context.setOffline(true); await page.reload(); await expect(page.getByRole('heading', { name: 'Stamp book' })).toBeVisible()
})
test('tickets open from the day and the booking, and survive an edit', async ({ page }) => {
  await open(page); await page.goto('/#/bookings'); const card = page.getByRole('listitem').filter({ hasText: 'Example museum tickets' })
  await card.getByRole('button', { name: 'Edit' }).click(); await page.getByRole('textbox', { name: 'Notes' }).fill('Edited'); await page.getByRole('button', { name: 'Save' }).click(); await expect(card).toContainText('Edited')
  await page.goto('/#/day/2'); await page.locator('#stop-a2').getByRole('button', { name: 'Show 2 tickets' }).click(); await expect(page.getByRole('img', { name: 'QR code: Adult 2' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click(); await expect(page.getByRole('img', { name: 'QR code: Adult 2' })).toHaveCount(0)
})
test('a hidden Pokémon can be found once and is remembered', async ({ page }) => {
  await open(page); await page.goto('/#/shop'); const spot = page.getByRole('button', { name: 'Something is hiding here' }); await spot.click()
  await expect(page.getByText('You found Delibird!')).toBeVisible(); await expect(spot).toHaveCount(0); await page.reload(); await expect(page.getByRole('button', { name: 'Delibird, found' })).toBeVisible()
  await page.getByRole('button', { name: 'More' }).click(); await page.getByRole('link', { name: 'Hidden Pokémon (1 of 40)' }).click(); await expect(page.getByText('Delibird', { exact: true })).toBeVisible(); await expect(page.getByText('???')).toHaveCount(39)
})
const JPG = ['src/assets/photos/gion.jpg', 'src/assets/photos/bamboo.jpg']
test('photos can be added to a stop and a day, viewed, captioned, moved and deleted', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await open(page); await page.goto('/#/day/2')
  await page.locator('#stop-a2 input[type=file]').setInputFiles(JPG); await expect(page.locator('#stop-a2').getByRole('button', { name: /^Open photo/ })).toHaveCount(2)
  await page.locator('input[data-act=day]').setInputFiles(JPG[0]); await expect(page.getByRole('heading', { name: 'Our photos 3' })).toBeVisible()
  await page.locator('input[data-act=day]').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') }); await expect(page.getByText('1 could not be read')).toBeVisible()
  await page.reload(); await expect(page.locator('#stop-a2 img[src^=blob]').first()).toBeVisible()
  await page.locator('#stop-a2').getByRole('button', { name: /^Open photo/ }).first().click(); const v = page.getByRole('dialog', { name: 'Photo' }); await expect(v.getByText('1 of 2')).toBeVisible(); await v.getByRole('button', { name: 'Next' }).click(); await expect(v.getByText('2 of 2')).toBeVisible()
  await v.getByRole('button', { name: 'Caption or move' }).click(); await v.getByLabel('Caption').fill('Gate at dusk'); await v.getByRole('button', { name: 'Done' }).click(); await expect(v.getByText('Gate at dusk')).toBeVisible()
  const dl = page.waitForEvent('download'); await v.getByRole('button', { name: 'Save to phone' }).click(); expect((await dl).suggestedFilename()).toMatch(/^japan-2030-02-02/)
  await v.getByRole('button', { name: 'Delete' }).click(); await v.getByRole('button', { name: 'Keep it' }).click(); await v.getByRole('button', { name: 'Caption or move' }).click(); await v.locator('#snap-day').selectOption('2030-02-03')
  await expect(page.locator('#stop-a2 li, #stop-a2').getByRole('button', { name: /^Open photo/ })).toHaveCount(1); await v.getByRole('button', { name: 'Close' }).click(); await page.goto('/#/photos'); await expect(page.getByRole('button', { name: 'Open photo: Gate at dusk' })).toBeVisible()
  await page.getByRole('button', { name: 'Open photo: Gate at dusk' }).click(); await v.getByRole('button', { name: 'Delete' }).click(); await v.getByRole('button', { name: 'Delete photo' }).click(); await expect(v).toHaveCount(0); await expect(page.getByText('2 photos')).toBeVisible(); expect(errors).toEqual([])
})
test('two people can battle on one phone, with shinies they found, and a reload keeps the match', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await open(page); await page.goto('/#/shop'); await page.getByRole('button', { name: 'Something is hiding here' }).click(); await expect(page.getByText('Its shiny is unlocked')).toBeVisible()
  await page.goto('/#/battle'); await expect(page.getByText('Shinies unlocked: 1')).toBeVisible(); await expect(page.getByText('Two phones')).toHaveCount(0); await page.getByLabel('First player').fill('Red'); await page.getByLabel('Second player').fill('Blue'); await page.getByRole('button', { name: 'Play on this phone' }).click()
  await page.getByLabel('Generation').selectOption('shiny'); await expect(page.locator('main ul button:has-text("Shiny")')).toHaveCount(1); await page.getByLabel('Generation').selectOption('')
  await page.getByLabel('Search Pokémon').fill('Delibird'); await page.getByRole('button', { name: /Delibird/ }).click(); const d = page.getByRole('dialog', { name: 'Delibird' }); await expect(d.getByLabel('Shiny')).toBeChecked(); await expect(d.getByRole('button', { name: 'Use' })).toHaveCount(3); await d.getByRole('button', { name: 'Use' }).first().click()
  await pick(page, 'Munchlax'); await pick(page, 'Kyogre'); await page.getByRole('button', { name: 'Next, Blue' }).click(); await page.getByRole('button', { name: 'Fill with random picks' }).click(); await page.getByRole('button', { name: 'Start the battle' }).click()
  const story = page.locator('section[aria-label=Battle] > button').first(), skip = async (to: string) => { for (let i = 0; i < 40 && !(await page.getByText(to).isVisible()); i++) { await story.click(); await page.waitForTimeout(20) } }
  await skip('Red’s turn'); await page.getByRole('button', { name: 'I’m Red' }).click(); await page.getByRole('button', { name: 'Switch Pokémon' }).click(); await page.getByRole('button', { name: /^Kyogre/ }).click(); await expect(page.getByText('Blue’s turn')).toBeVisible(); await page.reload(); await page.getByRole('button', { name: 'I’m Blue' }).click()
  await page.locator('section[aria-label=Battle] ul button:enabled').first().click(); await skip('Red’s turn'); await expect(page.getByText('Red’s turn')).toBeVisible(); await page.getByRole('button', { name: 'Leave battle' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Leave battle' }).click(); await expect(page.getByRole('button', { name: 'Play on this phone' })).toBeVisible(); expect(errors).toEqual([])
})
test('the offline copy installs, and the trip and battles open with no signal', async ({ page, context }) => {
  await open(page); expect(await page.evaluate(async () => { const r = await navigator.serviceWorker.register('./sw.js'), w = (r.installing ?? r.active)!; if (w.state !== 'activated') await new Promise<void>(ok => { w.onstatechange = () => { if (['activated', 'redundant'].includes(w.state)) ok() } }); return w.state })).toBe('activated')
  await page.reload(); await context.setOffline(true); await page.reload(); await expect(page.getByRole('heading', { name: 'Stamp book' })).toBeVisible(); await page.goto('/#/battle'); await expect(page.getByRole('button', { name: 'Play on this phone' })).toBeVisible()
})
