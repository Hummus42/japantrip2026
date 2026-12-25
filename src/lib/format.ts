export const num = (v: unknown): number | null => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v))
export const yen = (v: number | null | undefined) => (v == null ? '—' : '¥' + Math.round(v).toLocaleString('en-US'))
export const usd = (v: number | null | undefined) => (v == null ? '—' : '$' + v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }))
export const toUsd = (jpy: number | null | undefined, rate: number) => (jpy == null || !(rate > 0) ? null : Math.round(jpy / rate))
/** Converts an amount to both currencies using yen per dollar. */
export function both(amount: number | null, cur: string, rate: number) {
  if (amount == null) return { jpy: null, usd: null }
  return cur === 'USD' ? { jpy: amount * rate, usd: amount } : { jpy: amount, usd: rate > 0 ? amount / rate : null }
}
/** Only web links are ever rendered, so imported data cannot smuggle in a script link. */
export const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : null)
export const mapsUrl = (q: string, mode?: 'walking' | 'transit') =>
  mode ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&travelmode=${mode}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
/** Reads 9:30, 0930 or 09.30 as 09:30. Returns null when it is not a 24-hour time. */
export function clock(v: string): string | null {
  const m = /^(\d{1,2})[:.]?(\d{2})$/.exec(v.trim())
  return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null
}
