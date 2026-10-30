import { useEffect, useState } from 'react'
import { sb, dmy } from '../supabase'
import { daysBetween, today } from '../lib/rentals'
import { DataTable, MetricCard, PageHeading, StatusBadge } from '../components/ui'

type Tone = 'default' | 'ok' | 'warn' | 'danger' | 'info'
const CARDS: [string, string, Tone][] = [
  ['total_generators', 'Total Generators', 'default'], ['available', 'Available in Warehouse', 'ok'], ['with_customers', 'With Customers', 'info'],
  ['under_maintenance', 'Under Maintenance', 'warn'], ['active_rentals', 'Active Rentals', 'default'], ['due_soon', 'Rentals Due Soon', 'warn'],
  ['overdue', 'Overdue Rentals', 'danger'], ['active_amcs', 'Active AMCs', 'ok'], ['amc_due', 'AMC Renewals Due Soon', 'warn'], ['amc_expired', 'Expired AMCs', 'danger']]
type Out = { mg_no: string; generators: { kva: number } | null; rentals: { id: string; rental_no: string; dispatch_date: string; expected_return: string; site: string; customers: { id: string; name: string; mobile: string } } }
type Ren = { id: string; customer_name: string; mobile: string; expiry_date: string; visits_done: number; visits_left: number; status: string }
const stat = (e: string) => { const d = daysBetween(e, today()); return d < 0 ? 'Overdue' : d <= 7 ? 'Due Soon' : 'Active' }

export default function Dashboard({ onCustomer, onGen, onRental, onAmc }: { onCustomer: (id: string) => void; onGen: (mg: string) => void; onRental: (id: string) => void; onAmc: (id: string) => void }) {
  const [d, setD] = useState<Record<string, number> | null>(null), [err, setErr] = useState(''), [out, setOut] = useState<Out[]>([]), [ren, setRen] = useState<Ren[]>([])
  useEffect(() => {
    sb.from('amc_summary').select('id,customer_name,mobile,expiry_date,visits_done,visits_left,status').neq('status', 'Active').order('expiry_date').then(({ data }) => setRen((data as Ren[]) ?? []))
    sb.rpc('dashboard').then(({ data, error }) => error ? setErr(error.message) : setD(data))
    sb.from('rental_items').select('mg_no, generators(kva), rentals(id, rental_no, dispatch_date, expected_return, site, customers(id, name, mobile))').is('returned_on', null)
      .then(({ data }) => setOut(((data as unknown as Out[]) ?? []).sort((a, b) => a.rentals.expected_return.localeCompare(b.rentals.expected_return))))
  }, [])
  return (
    <div>
      <PageHeading title="Dashboard" subtitle="Where every generator is and what needs attention today" />
      {err && <p className="text-danger text-sm mb-2">{err}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
        {CARDS.map(([k, label, tone]) => <MetricCard key={k} label={label} tone={tone} value={d ? d[k] : '…'} />)}
      </div>
      <h3 className="font-bold mt-6 mb-2">Active Rentals</h3>
      <DataTable head={['MG No.', 'kVA', 'Customer', 'Contact', 'Site', 'Dispatch', 'Expected return', 'Status']} empty={out.length ? undefined : 'No generators are out on rent.'}>
        {out.map(o => (
          <tr key={o.mg_no}>
            <td className="px-3 py-2"><button className="link font-semibold" onClick={() => onGen(o.mg_no)}>{o.mg_no}</button></td><td className="px-3 py-2 mono">{o.generators?.kva}</td>
            <td className="px-3 py-2"><button className="link" onClick={() => onCustomer(o.rentals.customers.id)}>{o.rentals.customers.name}</button></td>
            <td className="px-3 py-2 mono">{o.rentals.customers.mobile}</td><td className="px-3 py-2">{o.rentals.site}</td>
            <td className="px-3 py-2 mono">{dmy(o.rentals.dispatch_date)}</td><td className="px-3 py-2 mono">{dmy(o.rentals.expected_return)}</td>
            <td className="px-3 py-2"><button onClick={() => onRental(o.rentals.id)}><StatusBadge s={stat(o.rentals.expected_return)} /></button></td>
          </tr>))}
      </DataTable>
      <h3 className="font-bold mt-6 mb-2">AMC Renewals</h3>
      <DataTable head={['Customer', 'Contact', 'Renewal date', 'Visits completed', 'Visits remaining', 'Status']} empty={ren.length ? undefined : 'No AMC renewals are due and none have expired.'}>
        {ren.map(a => (
          <tr key={a.id}><td className="px-3 py-2"><button className="link" onClick={() => onAmc(a.id)}>{a.customer_name}</button></td><td className="px-3 py-2 mono">{a.mobile}</td><td className="px-3 py-2 mono">{dmy(a.expiry_date)}</td>
            <td className="px-3 py-2 mono">{a.visits_done}</td><td className="px-3 py-2 mono">{a.visits_left}</td><td className="px-3 py-2"><StatusBadge s={a.status} /></td></tr>))}
      </DataTable>
    </div>)
}
