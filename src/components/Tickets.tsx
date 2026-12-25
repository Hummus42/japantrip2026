import { useState } from 'react'
import { encode } from 'uqr'
import type { Reservation, Ticket } from '../lib/types'
import { Dialog } from './ui'

/** Drawn on the phone from the ticket's own code, so it is sharp at any size and works with no signal. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { size, data } = encode(text, { ecc: 'M', border: 4 })
  const path = data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  return <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR code: ${label}`} shapeRendering="crispEdges" className="mx-auto block w-full max-w-80 bg-white"><path d={path} fill="#000" /></svg>
}
export function Tickets({ r }: { r: Reservation }) {
  const [open, setOpen] = useState(false), list = (r.tickets ?? []).filter((t: Ticket) => t?.qr)
  if (!list.length) return null
  return (
    <>
      <button className="btn btn-main my-1" onClick={() => setOpen(true)}>Show {list.length > 1 ? `${list.length} tickets` : 'ticket'}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={r.name}>
        <ul className="space-y-5">{list.map(t => <li key={t.qr} className="rounded bg-white p-4 text-center text-black"><p className="text-lg font-medium">{t.label}</p><Qr text={t.qr} label={t.label} />{t.detail && <p className="num text-sm [overflow-wrap:anywhere]">{t.detail}</p>}</li>)}</ul>
        <p className="mt-4 text-sm">Turn your screen brightness up at the gate. Keep the original ticket handy as a backup.</p>
        <button className="btn mt-4 w-full" onClick={() => setOpen(false)}>Close</button>
      </Dialog>
    </>
  )
}
