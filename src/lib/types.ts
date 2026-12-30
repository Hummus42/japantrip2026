export const COLLECTIONS = ['settings', 'days', 'activities', 'reservations', 'shopping', 'expenses', 'places', 'checks', 'food', 'notes', 'photos', 'games', 'quest'] as const
export type Coll = (typeof COLLECTIONS)[number]
export type Item = { id: string; [k: string]: any }

export interface Settings extends Item { title: string; heading: string; dates: string; departure: string; returnLanding: string; rate: number; rateNote?: string }
export interface Day extends Item { n: number; date: string; city: CityKey; title: string; subtitle: string; hotel: string | null; photo?: string; notes: string; alert?: string; links?: { label: string; url: string }[] }
export interface Activity extends Item {
  date: string; start: string; end: string; when?: string; tz: 'JST' | 'ET'; title: string; cat: CatKey; desc: string; notes: string
  done: boolean; skipped: boolean; order: number; place?: string; address?: string; photo?: string; resId?: string; url?: string
  transport?: string; cost?: number | null; costCur?: string; costNote?: string; flag?: string; optional?: boolean; priority?: boolean
}
export interface Ticket { label: string; detail?: string; qr: string }
export interface Reservation extends Item {
  tickets?: Ticket[]
  name: string; type: string; date: string; time: string; tz?: 'JST' | 'ET'; city: CityKey; travelers: number; status: Status; ppJpy: number | null; totalJpy: number | null
  totalUsd: number | null; payment: string; cancel: string; deadline: string; ref: string; url: string; notes: string; place?: string
}
export interface Shop extends Item { item: string; store: string; location: string; city: CityKey; date: string; expected: number | null; actual: number | null; bought: boolean; url: string; photo: string; notes: string }
export interface Expense extends Item { label: string; cat: string; planned: number | null; actual: number | null; cur: 'JPY' | 'USD'; date: string; notes: string }
export interface Place extends Item { name: string; address: string; city: CityKey; kind?: string; lat?: number | null; lng?: number | null; coordSource?: string; phone?: string }
/** `act` is empty when a photo belongs to the whole day. */
export interface Snap extends Item { date: string; act: string; taken: string; caption: string; w: number; h: number }
export interface Check extends Item { list: string; text: string; done: boolean; due?: string }
export interface Food extends Item { name: string; city: CityKey; cuisine: string; address: string; lat?: number | null; lng?: number | null; url: string; notes: string; visited: boolean; hours?: string; halal?: 'certified' | 'listed' | 'list' | 'check' | 'fish' | 'no' | ''; approx?: boolean; rating?: string; omakase?: boolean; meals?: string[] }

export const STATUSES = ['Not booked', 'Booked', 'Paid', 'Awaiting confirmation', 'Completed', 'Cancelled'] as const
export type Status = (typeof STATUSES)[number]
export type CityKey = 'transit' | 'tokyo' | 'kyoto' | 'osaka' | 'kamakura' | 'nara' | 'kanazawa' | 'fuji'
export type CatKey = 'travel' | 'shopping' | 'temple' | 'shrine' | 'nature' | 'sight' | 'food' | 'experience' | 'history' | 'rest'

export interface Backup { app: 'winter-escape'; version: 1; exportedAt: string; collections: Record<Coll, Item[]> }
