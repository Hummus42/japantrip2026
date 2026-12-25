import type { Activity, Day, Settings } from './types'
const OFFSET = { JST: '+09:00', ET: '-05:00' } as const // Both are constant for a December–January trip.
export const instant = (date: string, time: string, tz: 'JST' | 'ET' = 'JST') => Date.parse(`${date}T${time || '00:00'}:00${OFFSET[tz] ?? OFFSET.JST}`)
const DAY = 864e5
export const startOf = (a: Activity) => (a.start ? instant(a.date, a.start, a.tz) : null)
export function endOf(a: Activity) {
  const s = startOf(a)
  if (s == null || !a.end) return null
  const e = instant(a.date, a.end, a.tz)
  return e < s ? e + DAY : e // 20:30–00:15 ends the next day
}
const dateIn = (now: number, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
export const jstDate = (now: number) => dateIn(now, 'Asia/Tokyo')
export const jstClock = (now: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)

export type Phase = 'before' | 'during' | 'after'
export const phase = (s: Settings, now: number): Phase => (now < Date.parse(s.departure) ? 'before' : now < Date.parse(s.returnLanding) ? 'during' : 'after')

/**
 * The day to highlight. Japan's calendar decides once we are in the air. Before take-off the
 * departure day follows US Eastern time, because Japan is already on the next date by then.
 */
export function currentDay(days: Day[], s: Settings, now: number): Day | null {
  const p = phase(s, now)
  if (p === 'after') return null
  const date = p === 'before' ? dateIn(now, 'America/New_York') : jstDate(now)
  return days.find(d => d.date === date && (p === 'during' || d.n === 1)) ?? null
}

/** Timed stops in clock order; untimed ones ("Evening") sit where their order places them. */
export function sortActs(list: Activity[]): Activity[] {
  const timed = list.filter(a => a.start).sort((a, b) => startOf(a)! - startOf(b)! || a.order - b.order)
  const out = [...timed]
  for (const a of list.filter(a => !a.start).sort((x, y) => x.order - y.order)) {
    const i = out.findIndex(b => b.order > a.order)
    out.splice(i < 0 ? out.length : i, 0, a)
  }
  return out
}
export function countdown(target: number, now: number) {
  const s = Math.max(0, Math.floor((target - now) / 1000))
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }
}
export const longDate = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' })
export const shortDate = (d: string) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }) : 'No date')
