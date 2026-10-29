import { useEffect, useState } from 'react'
import { sb, dmy } from '../supabase'
import { DataTable, StatusBadge } from './ui'
export type AmcRow = { id: string; amc_no: string; customer_id: string; customer_name: string; mobile: string; site: string | null; kva: number | null; mg_no: string | null; contract_no: number; start_date: string; expiry_date: string; total_visits: number; visits_done: number; visits_left: number; status: string }
// AMC contracts of one customer or one generator. Renders nothing when there are none.
export default function AmcList({ customerId, mgNo, onOpen }: { customerId?: string; mgNo?: string; onOpen: (id: string) => void }) {
  const [rows, setRows] = useState<AmcRow[]>([])
  useEffect(() => {
    let q = sb.from('amc_summary').select('*')
    q = customerId ? q.eq('customer_id', customerId) : q.eq('mg_no', mgNo ?? '')
    q.then(({ data }) => setRows((data as AmcRow[]) ?? []))
  }, [customerId, mgNo])
  if (!rows.length) return null
  return (<>
    <h3 className="font-bold mt-5 mb-2">AMC Contracts</h3>
    <DataTable head={['AMC', 'Customer', 'Site', 'MG No.', 'Renewal', 'Visits done', 'Left', 'Status']}>
      {rows.map(a => (
        <tr key={a.id}><td className="px-3 py-2"><button className="link font-semibold" onClick={() => onOpen(a.id)}>{a.amc_no}</button></td><td className="px-3 py-2">{a.customer_name}</td><td className="px-3 py-2">{a.site}</td>
          <td className="px-3 py-2">{a.mg_no}</td><td className="px-3 py-2 mono">{dmy(a.expiry_date)}</td><td className="px-3 py-2 mono">{a.visits_done}</td><td className="px-3 py-2 mono">{a.visits_left}</td><td className="px-3 py-2"><StatusBadge s={a.status} /></td></tr>))}
    </DataTable>
  </>)
}
