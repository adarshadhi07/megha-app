import { useEffect, useState } from 'react'
import { sb } from '../supabase'
import { today } from '../lib/rentals'
import Modal, { inp, lbl } from './Modal'
import { useToast } from './ui'
type Out = { mg_no: string; rentals: { rental_no: string; customers: { name: string; mobile: string } } }
// One confirmation: the generator goes straight back to Available in Warehouse.
export default function ReturnModal({ mg, onClose, onDone }: { mg?: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [out, setOut] = useState<Out[]>([]), [pick, setPick] = useState(mg ?? ''), [d, setD] = useState(today()), [f, setF] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => {
    sb.from('rental_items').select('mg_no, rentals(rental_no, customers(name, mobile))').is('returned_on', null)
      .then(({ data }) => setOut((data as unknown as Out[]) ?? []))
  }, [])
  const fl = f.toLowerCase(), fd = f.replace(/\D/g, '')
  const shown = out.filter(o => !f || o.mg_no.toLowerCase().includes(fl) || o.rentals.customers.name.toLowerCase().includes(fl) || (fd.length >= 3 && o.rentals.customers.mobile.replace(/\D/g, '').includes(fd)))
  const go = async () => {
    setBusy(true); setErr('')
    const { error } = await sb.rpc('return_generator', { p_mg: pick, p_date: d })
    setBusy(false); if (error) return setErr(error.message); toast.ok(`${pick} returned and available in warehouse`); onDone()
  }
  return (
    <Modal title={mg ? `Return ${mg}` : 'Return Generator'} onClose={onClose}>
      <div className="space-y-3">
        {!mg && <><label className={lbl}>Search by MG No., customer name or mobile<input className={inp} value={f} onChange={e => setF(e.target.value)} /></label>
          <label className={lbl}>Generator being returned<select className={inp} value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose…</option>
            {shown.map(o => <option key={o.mg_no} value={o.mg_no}>{o.mg_no} · {o.rentals.customers.name} · {o.rentals.customers.mobile}</option>)}</select></label></>}
        <label className={lbl}>Actual return date<input className={inp} type="date" value={d} onChange={e => setD(e.target.value)} /></label>
        {err && <p className="text-sm text-danger">{err}</p>}
        <button disabled={!pick || busy} onClick={go} className="btn btn-primary disabled:opacity-50">{busy ? 'Saving…' : 'Confirm Return'}</button>
      </div>
    </Modal>)
}
