import type { Activity, Day, Food, Place, Reservation } from './types'
import { sortActs } from './time'

/** `from` is empty for a place chosen by hand for this meal that is not near our stops. */
export interface Pick { food: Food; metres: number; from: string }
const MAX = 1600, HALAL_COUNT = 4, SUSHI_COUNT = 3
const rad = (d: number) => (d * Math.PI) / 180
type Point = { lat?: number | null; lng?: number | null }
const placed = (p?: Point | null): p is { lat: number; lng: number } => p != null && p.lat != null && p.lng != null && Number.isFinite(+p.lat) && Number.isFinite(+p.lng)
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}
export const away = (m: number) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`)

/** Halal places first, then sushi and seafood, then anything marked not halal. */
const rank = (f: Food) => (f.halal === 'no' ? 2 : f.halal === 'fish' ? 1 : 0)

const isSushi = (f: Food) => !!f.omakase || rank(f) > 0

/** Lunches and dinners only. */
export const isOpenMeal = (a: Activity) => a.cat === 'food' && !a.skipped && (/lunch|dinner/i.test(a.title) || a.start >= '11:30')
const settled = (r?: Reservation) => !!r && !['Not booked', 'Cancelled'].includes(r.status)

/**
 * Saved restaurants close to where we will be around a meal: the meal's own place, the stop before and the
 * stop after, but never across a journey. Dinner also counts
 * the hotel, unless we still have to travel afterwards. Distances are straight lines, so walks are longer.
 * A restaurant can also name meals it suits in `meals`. A meal with a reservation shows only omakase places, and
 * nothing once it is booked.
 */
export function nearbyFood(meal: Activity, day: Activity[], places: Record<string, any>, foods: Food[], d?: Day, res?: Reservation): Pick[] {
  if (!isOpenMeal(meal) || settled(res)) return []
  const list = sortActs(day.filter(a => !a.skipped)), i = list.findIndex(a => a.id === meal.id)
  const at = (a: Activity) => (a.place && !a.transport ? (places[a.place] as Place | undefined) : undefined)
  // Look outwards only as far as the next journey: before a train we were somewhere else.
  const reach = (stops: Activity[]) => { const ride = stops.findIndex(a => a.transport); return (ride < 0 ? stops : stops.slice(0, ride)).map(at).find(placed) }
  const own = meal.place ? (places[meal.place] as Place | undefined) : undefined, before = reach(list.slice(0, i).reverse()), after = reach(list.slice(i + 1))
  const spots = [own, before, after]
  const evening = meal.start >= '17:00', ridesLater = list.slice(i + 1).some(a => a.transport)
  if (evening && !ridesLater && d?.hotel) spots.push(places[d.hotel])
  const picks = foods.filter(f => !meal.resId || f.omakase).flatMap((food): Pick[] => {
    const near = placed(food) ? spots.filter(placed).map(p => ({ metres: metres(food as any, p as any), from: (p as any).name as string })).sort((x, y) => x.metres - y.metres)[0] : undefined
    if (near && near.metres <= MAX) return [{ food, ...near }]
    return food.meals?.includes(meal.id) ? [{ food, metres: Infinity, from: '' }] : []
  }).sort((x, y) => rank(x.food) - rank(y.food) || x.metres - y.metres)
  return [...picks.filter(p => !isSushi(p.food)).slice(0, HALAL_COUNT), ...picks.filter(p => isSushi(p.food)).slice(0, meal.resId ? 5 : SUSHI_COUNT)]
}
export const HALAL: Record<string, string> = { certified: 'Listed as certified halal', listed: 'Listed as halal', list: 'Saved as halal', check: 'Halal status to confirm', fish: 'Sushi or seafood, not certified halal', no: 'Not halal' }
