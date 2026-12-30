import { createContext, useContext } from 'react'
import type { Data, Store, Sync } from './lib/store'
import type { Snaps } from './lib/snaps'
import type { Activity, Coll, Day, Item, Place, Reservation, Settings } from './lib/types'
export interface Ctx {
  store: Store; data: Data; settings: Settings; days: Day[]; now: number; route: string[]; sync: Sync; pending: number; storageFailed: boolean
  edit: (coll: Coll, item: Item, isNew?: boolean) => void
  say: (text: string, undo?: () => void) => void
  ask: (text: string, action: string, run: () => void) => void
  signOut?: () => void
  /** The signed-in traveler, or 'device' when the trip lives on this device only. */
  me: string
  snaps: Snaps
}
export const AppCtx = createContext<Ctx>(null!)
export const useApp = () => useContext(AppCtx)
export const list = <T extends Item>(m: Record<string, Item>) => Object.values(m) as T[]
export const reservationOf = (d: Data, a: Activity) => (a.resId ? (d.reservations[a.resId] as Reservation | undefined) : undefined)
export const placeOf = (d: Data, a: { place?: string }) => (a.place ? (d.places[a.place] as Place | undefined) : undefined)
/** An address typed on the stop itself wins over the saved place. */
export const queryOf = (d: Data, a: { place?: string; address?: string }) => { const p = placeOf(d, a); return a.address || (p ? `${p.name}, ${p.address}` : '') }
