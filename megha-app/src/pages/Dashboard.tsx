import { useEffect, useState } from 'react'
import { sb, dmy } from '../supabase'
import { daysBetween, today } from '../lib/rentals'
const CARDS: [string, string][] = [
  ['total_generators', 'Total Generators'], ['available', 'Available in Warehouse'], ['with_customers', 'With Customers'],
  ['under_maintenance', 'Under Maintenance'], ['active_rentals', 'Active Rentals'], ['due_soon', 'Rentals Due Soon'],
  ['overdue', 'Overdue Rentals'], ['active_amcs', 'Active AMCs'], ['amc_due', 'AMC Renewals Due Soon'], ['amc_expired', 'Expired AMCs']]
type Out = { mg_no: string; generators: { kva: number } | null; rentals: { id: string; rental_no: string; dispatch_date: string; expected_return: string; site: string; customers: { id: string; name: string; mobile: string } } }
const stat = (e: string) => { const d = daysBetween(e, today()); return d < 0 ? ['Overdue', 'text-red-700'] : d <= 7 ? ['Due Soon', 'text-amber-700'] : ['Active', 'text-green-700'] }
export default function Dashboard({ onCustomer, onGen, onRental }: { onCustomer: (id: string) => void; onGen: (mg: string) => void; onRental: (id: string) => void }) {
  const [out, setOut] = useState<Out[]>([])
  useEffect(() => { sb.from('rental_items').select('mg_no, generators(kva), rentals(id, rental_no, dispatch_date, expected_return, site, customers(id, name, mobile))').is('returned_on', null).then(({ data }) => setOut(((data as unknown as Out[]) ?? []).sort((a, b) => a.rentals.expected_return.localeCompare(b.rentals.expected_return)))) }, [])
  const [d, setD] = useState<Record<string, number> | null>(null), [err, setErr] = useState('')
  useEffect(() => { sb.rpc('dashboard').then(({ data, error }) => error ? setErr(error.message) : setD(data)) }, [])
  return (
    <div>
      <h2 className="text-xl font-bold mb-3">Dashboard</h2>
      {err && <p className="text-red-600 text-sm mb-2">{err}</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {CARDS.map(([k, label]) => (
          <div key={k} className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-2xl font-bold">{d ? d[k] : '…'}</div><div className="text-xs text-slate-500">{label}</div>
          </div>))}
      </div>
      <h3 className="font-bold mt-5 mb-2">Active Rentals</h3>
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm whitespace-nowrap"><thead className="text-left text-slate-500"><tr>{['MG No.', 'kVA', 'Customer', 'Contact', 'Site', 'Dispatch', 'Expected return', 'Status'].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{out.map(o => { const [t, c] = stat(o.rentals.expected_return); return (
          <tr key={o.mg_no} className="border-t border-slate-100"><td className="px-3 py-2"><button className="text-blue-700 underline font-semibold" onClick={() => onGen(o.mg_no)}>{o.mg_no}</button></td><td className="px-3 py-2">{o.generators?.kva}</td>
            <td className="px-3 py-2"><button className="text-blue-700 underline" onClick={() => onCustomer(o.rentals.customers.id)}>{o.rentals.customers.name}</button></td><td className="px-3 py-2">{o.rentals.customers.mobile}</td><td className="px-3 py-2">{o.rentals.site}</td>
            <td className="px-3 py-2">{dmy(o.rentals.dispatch_date)}</td><td className="px-3 py-2">{dmy(o.rentals.expected_return)}</td><td className={`px-3 py-2 ${c}`}><button className="underline" onClick={() => onRental(o.rentals.id)}>{t}</button></td></tr>) })}</tbody></table>
        {!out.length && <p className="p-3 text-sm text-slate-500">No generators are out on rent.</p>}</div>
    </div>)
}
