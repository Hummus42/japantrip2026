// Attraction names are allowed because photo credits name public sights; everything else about a booking is not.
// Fails if anything from the private trip file appears in tracked files or the public build.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
if (!existsSync('private/trip.json')) { console.log('No private/trip.json here, nothing to compare.'); process.exit(0) }
const c = JSON.parse(readFileSync('private/trip.json', 'utf8')).collections
const secrets = new Set([...c.reservations.flatMap(r => [...(r.tickets ?? []).flatMap(t => [t.qr, t.detail]), r.ref, r.type === 'Attraction' ? '' : r.name, ...(r.notes.match(/\b\d{8,}\b/g) ?? [])]), ...c.places.filter(p => p.kind === 'hotel').flatMap(p => [p.name, p.address, p.phone]), ...c.days.map(d => d.date), ...(process.env.PRIVACY_WORDS ?? '').split(',')].filter(s => s && s.length > 4))
const files = execSync('git ls-files -co --exclude-standard; [ -d dist ] && find dist -type f || true', { encoding: 'utf8' }).trim().split('\n').filter(f => !/\.(png|jpg|woff2?)$/.test(f) && existsSync(f))
let bad = 0
for (const f of files) { const t = readFileSync(f, 'utf8'); for (const s of secrets) if (t.includes(s)) { bad++; console.error(`${f} contains private text: ${s}`) } }
if (files.some(f => f.startsWith('private/'))) { bad++; console.error('private/ is tracked by git') }
console.log(bad ? `${bad} problems` : `Clean: ${files.length} files checked against ${secrets.size} private values.`); process.exit(bad ? 1 : 0)
