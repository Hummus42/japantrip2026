import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Coll } from './types'
import type { Op, Remote } from './store'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const apiKey = import.meta.env.VITE_SUPABASE_KEY as string | undefined
export const supabase: SupabaseClient | null = url && apiKey ? createClient(url, apiKey) : null

const PAGE = 1000
export function supabaseRemote(db: SupabaseClient, tripId: string): Remote {
  const toOp = (r: any): Op => ({ coll: r.collection as Coll, id: r.id, data: r.deleted ? null : r.data })
  return {
    async pull(only) {
      const out: Op[] = []
      for (let from = 0; ; from += PAGE) {
        const all = db.from('items').select('collection,id,data,deleted').eq('trip_id', tripId)
        const { data, error } = await (only ? all.eq('collection', only) : all).order('collection').order('id').range(from, from + PAGE - 1)
        if (error) throw error
        out.push(...data.map(toOp))
        if (data.length < PAGE) return out
      }
    },
    async push(ops) {
      const rows = ops.map(o => ({ trip_id: tripId, collection: o.coll, id: o.id, data: o.data ?? {}, deleted: !o.data }))
      const { error } = await db.from('items').upsert(rows, { onConflict: 'trip_id,collection,id' })
      if (error) throw error
    },
    subscribe(onOp) {
      const ch = db.channel('items-' + tripId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: `trip_id=eq.${tripId}` }, p => { if (p.new && 'id' in p.new) onOp(toOp(p.new)) })
        .subscribe()
      return () => { void db.removeChannel(ch) }
    },
  }
}
