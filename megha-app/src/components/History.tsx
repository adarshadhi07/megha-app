import { useEffect, useState } from 'react'
import { sb, dmy, inr } from '../supabase'
import { Rental, RENTAL_SELECT, duration, isOpen, money, newestFirst, returnDate, status } from '../lib/rentals'

const COLOR: Record<string, string> = { Active: 'text-green-700', 'Due Soon': 'text-amber-700', Overdue: 'text-red-700', Completed: 'text-slate-600' }
const HEAD = ['Rental', 'Generators', 'Start', 'Dispatch', 'Return', 'Days', 'Site', 'Advance', 'Total', 'Additional', 'Balance', 'Status', 'Remarks']

function Table({ rows, onOpen }: { rows: Rental[]; onOpen?: (id: string) => void }) {
  if (!rows.length) return <p className="text-sm text-slate-500 mb-3">None.</p>
  return (
    <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 mb-4">
      <table className="w-full text-sm"><thead className="text-left text-slate-500"><tr>{HEAD.map(h => <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => { const m = money(r), s = status(r); return (
          <tr key={r.id} className="border-t border-slate-100 whitespace-nowrap">
            <td className="px-3 py-2 font-semibold">{onOpen ? <button className="text-blue-700 underline" onClick={() => onOpen(r.id)}>{r.rental_no}</button> : r.rental_no}</td>
            <td className="px-3 py-2">{r.rental_items.map(i => `${i.mg_no} (${i.generators?.kva ?? '?'} kVA)${i.returned_on ? '' : ' •'}`).join(', ')}</td>
            <td className="px-3 py-2">{dmy(r.start_date)}</td><td className="px-3 py-2">{dmy(r.dispatch_date)}</td><td className="px-3 py-2">{dmy(returnDate(r))}</td>
            <td className="px-3 py-2">{duration(r)}</td><td className="px-3 py-2">{r.site}</td><td className="px-3 py-2">{inr(m.advance)}</td>
            <td className="px-3 py-2">{inr(r.total_amount)}</td><td className="px-3 py-2">{inr(m.additional)}</td>
            <td className={`px-3 py-2 ${m.balance > 0 ? 'text-red-700 font-semibold' : ''}`}>{inr(m.balance)}</td>
            <td className={`px-3 py-2 ${COLOR[s]}`}>{s}</td><td className="px-3 py-2">{r.remarks}</td>
          </tr>) })}</tbody></table>
    </div>)
}

export default function History({ customerId, onOpenRental }: { customerId: string; onOpenRental?: (id: string) => void }) {
  const [rows, setRows] = useState<Rental[] | null>(null), [err, setErr] = useState('')
  useEffect(() => {
    setRows(null)
    sb.from('rentals').select(RENTAL_SELECT).eq('customer_id', customerId).then(({ data, error }) => error ? setErr(error.message) : setRows(newestFirst(data as unknown as Rental[])))
  }, [customerId])
  if (err) return <p className="text-sm text-red-600">{err}</p>
  if (!rows) return <p className="text-sm text-slate-500">Loading history…</p>
  return (<>
    <h3 className="font-bold mt-5 mb-2">Currently Rented</h3><Table rows={rows.filter(isOpen)} onOpen={onOpenRental} />
    <h3 className="font-bold mb-2">Completed Rentals</h3><Table rows={rows.filter(r => !isOpen(r))} onOpen={onOpenRental} />
    <p className="text-xs text-slate-500">Most recent first. • marks a generator still with the customer.</p>
  </>)
}
