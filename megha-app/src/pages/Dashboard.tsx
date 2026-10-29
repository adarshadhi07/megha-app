import { useEffect, useState } from 'react'
import { sb } from '../supabase'
const CARDS: [string, string][] = [
  ['total_generators', 'Total Generators'], ['available', 'Available in Warehouse'], ['with_customers', 'With Customers'],
  ['under_maintenance', 'Under Maintenance'], ['active_rentals', 'Active Rentals'], ['due_soon', 'Rentals Due Soon'],
  ['overdue', 'Overdue Rentals'], ['active_amcs', 'Active AMCs'], ['amc_due', 'AMC Renewals Due Soon'], ['amc_expired', 'Expired AMCs']]
export default function Dashboard() {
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
    </div>)
}
