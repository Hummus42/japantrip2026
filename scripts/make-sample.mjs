// Writes sample-trip.json: an invented trip used by the public tests and as a format reference.
import { writeFileSync } from 'node:fs'
const day = (n, date, city, title, hotel) => ({ id: date, n, date, city, title, subtitle: 'Sample day', hotel, notes: '' })
const act = (id, date, start, end, title, cat, o = {}) => ({ id, date, start, end, tz: 'JST', title, cat, desc: '', notes: '', done: false, skipped: false, order: 10, ...o })
const c = {
  settings: [{ id: 'trip', title: 'Sample trip', heading: 'Sample Winter Trip', dates: 'February 1 – 3, 2030', departure: '2030-02-01T12:00:00-05:00', returnLanding: '2030-02-04T09:00:00-05:00', rate: 150, rateNote: 'Example rate.' }],
  days: [day(1, '2030-02-01', 'transit', 'Departure', null), day(2, '2030-02-02', 'tokyo', 'City day', 'hotel-a'), day(3, '2030-02-03', 'kyoto', 'Temple day', 'hotel-a')],
  activities: [
    act('a1', '2030-02-01', '12:00', '', 'Example flight', 'travel', { tz: 'ET', transport: 'flight', resId: 'r1' }),
    act('a2', '2030-02-02', '09:00', '10:00', 'Example museum', 'sight', { desc: 'A made-up stop.', place: 'museum', resId: 'r2' }),
    act('a3', '2030-02-02', '12:00', '13:00', 'Lunch', 'food'), act('a4', '2030-02-02', '20:30', '00:15', 'Late show', 'experience'),
    act('a5', '2030-02-03', '09:00', '11:00', 'Example temple', 'temple', { transport: 'walk' }),
  ],
  reservations: [
    { id: 'r1', name: 'Example flight', type: 'Flight', date: '2030-02-01', time: '12:00', tz: 'ET', city: 'transit', travelers: 2, status: 'Booked', ppJpy: null, totalJpy: null, totalUsd: null, payment: 'Paid', cancel: '', deadline: '', ref: 'SAMPLE', url: '', notes: '' },
    { id: 'r2', name: 'Example museum tickets', type: 'Attraction', date: '2030-02-02', time: '09:00', city: 'tokyo', travelers: 2, status: 'Not booked', ppJpy: 1500, totalJpy: 3000, totalUsd: null, payment: 'Unpaid', cancel: '', deadline: '', ref: '', url: 'https://example.com', notes: '', tickets: [{ label: 'Adult 1', detail: 'SAMPLE-1', qr: 'SAMPLE-1' }, { label: 'Adult 2', detail: 'SAMPLE-2', qr: 'SAMPLE-2' }] },
  ],
  shopping: [{ id: 's1', item: 'Example teapot', store: 'Example store', location: 'Old town', city: 'kyoto', date: '2030-02-03', expected: 4500, actual: null, bought: false, url: '', photo: '', notes: '' }],
  expenses: [{ id: 'e1', label: 'Example flight', cat: 'Flights', planned: 1000, actual: 1000, cur: 'USD', date: '', notes: '' }],
  places: [{ id: 'hotel-a', name: 'Example Hotel', address: '1 Example Street', city: 'tokyo', kind: 'hotel' }, { id: 'museum', name: 'Example Museum', address: '2 Example Street', city: 'tokyo' }],
  checks: [{ id: 'k1', list: 'packing', text: 'Warm coat', done: false }, { id: 'k2', list: 'confirm', text: 'Museum opening hours', done: false, due: '2030-02-02' }], food: [], notes: [],
}
writeFileSync(new URL('../src/data/sample-trip.json', import.meta.url), JSON.stringify({ app: 'winter-escape', version: 1, exportedAt: '2030-01-01T00:00:00Z', collections: c }, null, 1) + '\n')
