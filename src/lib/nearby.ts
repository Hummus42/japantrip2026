import type { Activity, Day, Food, Place } from './types'
import { sortActs } from './time'

export interface Pick { food: Food; metres: number; from: string }
const MAX = 1600, COUNT = 5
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

/** Lunches and dinners only. A meal with its own reservation already has a restaurant. */
export const isOpenMeal = (a: Activity) => a.cat === 'food' && !a.resId && !a.skipped && (/lunch|dinner/i.test(a.title) || a.start >= '11:30')

/**
 * Saved restaurants close to where we will be around a meal: the meal's own place, the stop before and the
 * stop after, but never across a journey. Dinner also counts
 * the hotel, unless we still have to travel afterwards. Distances are straight lines, so walks are longer.
 */
export function nearbyFood(meal: Activity, day: Activity[], places: Record<string, any>, foods: Food[], d?: Day): Pick[] {
  if (!isOpenMeal(meal)) return []
  const list = sortActs(day.filter(a => !a.skipped)), i = list.findIndex(a => a.id === meal.id)
  const at = (a: Activity) => (a.place && !a.transport ? (places[a.place] as Place | undefined) : undefined)
  // Look outwards only as far as the next journey: before a train we were somewhere else.
  const reach = (stops: Activity[]) => { const ride = stops.findIndex(a => a.transport); return (ride < 0 ? stops : stops.slice(0, ride)).map(at).find(placed) }
  const own = meal.place ? (places[meal.place] as Place | undefined) : undefined, before = reach(list.slice(0, i).reverse()), after = reach(list.slice(i + 1))
  const spots = [own, before, after]
  const evening = meal.start >= '17:00', ridesLater = list.slice(i + 1).some(a => a.transport)
  if (evening && !ridesLater && d?.hotel) spots.push(places[d.hotel])
  return foods.flatMap(food => {
    if (!placed(food)) return []
    const near = spots.filter(placed).map(p => ({ metres: metres(food as any, p as any), from: (p as any).name as string })).sort((x, y) => x.metres - y.metres)[0]
    return near && near.metres <= MAX ? [{ food, ...near }] : []
  }).sort((x, y) => rank(x.food) - rank(y.food) || x.metres - y.metres).slice(0, COUNT)
}
export const HALAL: Record<string, string> = { certified: 'Listed as certified halal', listed: 'Listed as halal', list: 'Saved as halal', check: 'Halal status to confirm', fish: 'Sushi or seafood, not certified halal', no: 'Not halal' }
