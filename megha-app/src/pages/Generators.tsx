import { useEffect, useMemo, useState } from 'react'
import { StatusBadge, PageHeading, useToast, ConfirmDialog } from '../components/ui'
import { sb, dmy } from '../supabase'
import ReturnModal from '../components/ReturnModal'
import AmcList from '../components/AmcList'
import { daysBetween, today } from '../lib/rentals'

export const STATUSES = ['Available in Warehouse', 'Reserved', 'In Transit', 'With Customer', 'Under Maintenance']
export type Gen = { mg_no: string; kva: number; brand: string | null; model: string | null; engine: string | null; gen_type: 'Silent' | 'Open Type'; location: string; status: string; remarks: string | null }
const COLOR: Record<string, string> = { 'Available in Warehouse': 'text-ok', 'With Customer': 'text-info', 'Under Maintenance': 'text-danger', Reserved: 'text-warn', 'In Transit': 'text-warn' }
const inp = 'w-full field'
const blank = (n: string): Gen => ({ mg_no: n, kva: 0, brand: '', model: '', engine: '', gen_type: 'Silent', location: 'Warehouse', status: 'Available in Warehouse', remarks: '' })

type HRow = { returned_on: string | null; rentals: { id: string; rental_no: string; dispatch_date: string; site: string; customers: { id: string; name: string; mobile: string } } }
function GenDetail({ mg, onBack, onRental, onCustomer, onAmc }: { mg: string; onBack: () => void; onRental: (id: string) => void; onCustomer: (id: string) => void; onAmc: (id: string) => void }) {
  const [g, setG] = useState<Gen | null>(null), [h, setH] = useState<HRow[]>([]), [ret, setRet] = useState(false)
  const load = () => {
    sb.from('generators').select('*').eq('mg_no', mg).single().then(({ data }) => setG(data as Gen))
    sb.from('rental_items').select('returned_on, rentals(id, rental_no, dispatch_date, site, customers(id, name, mobile))').eq('mg_no', mg)
      .then(({ data }) => setH(((data as unknown as HRow[]) ?? []).sort((a, b) => b.rentals.dispatch_date.localeCompare(a.rentals.dispatch_date))))
  }
  useEffect(load, [mg])
  if (!g) return <p className="text-muted">Loading…</p>
  const info: [string, string | null][] = [['Current location', g.location], ['Brand / model', [g.brand, g.model].filter(Boolean).join(' ')], ['Engine', g.engine], ['Type', g.gen_type], ['Remarks', g.remarks]]
  return (
    <div>
      <button className="text-sm link mb-2" onClick={onBack}>← All generators</button>
      <div className="flex flex-wrap items-center gap-3 mb-3"><h2 className="text-xl font-bold">{g.mg_no} · {g.kva} kVA</h2><StatusBadge s={g.status} />
        {g.status === 'With Customer' && <button className="btn btn-primary btn-sm" onClick={() => setRet(true)}>Return</button>}</div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 panel p-3">{info.map(([k, v]) => <div key={k}><div className="flabel">{k}</div><div className="text-sm">{v || '—'}</div></div>)}</div>
      <h3 className="font-bold mt-4 mb-2">Rental History</h3>
      <div className="panel overflow-x-auto"><table className="w-full text-sm whitespace-nowrap"><thead className="text-left text-muted"><tr>{['Rental', 'Customer', 'Mobile', 'Dispatch', 'Return', 'Days', 'Site'].map(x => <th key={x} className="px-3 py-2 font-medium">{x}</th>)}</tr></thead>
        <tbody>{h.map(x => <tr key={x.rentals.id} className=""><td className="px-3 py-2"><button className="link" onClick={() => onRental(x.rentals.id)}>{x.rentals.rental_no}</button></td>
          <td className="px-3 py-2"><button className="link" onClick={() => onCustomer(x.rentals.customers.id)}>{x.rentals.customers.name}</button></td><td className="px-3 py-2">{x.rentals.customers.mobile}</td>
          <td className="px-3 py-2">{dmy(x.rentals.dispatch_date)}</td><td className="px-3 py-2">{x.returned_on ? dmy(x.returned_on) : 'With customer'}</td><td className="px-3 py-2">{daysBetween(x.returned_on ?? today(), x.rentals.dispatch_date)}</td><td className="px-3 py-2">{x.rentals.site}</td></tr>)}</tbody></table>
        {!h.length && <p className="p-3 text-sm text-muted">This generator has not been rented yet.</p>}</div>
      <AmcList mgNo={g.mg_no} onOpen={onAmc} />
      {ret && <ReturnModal mg={g.mg_no} onClose={() => setRet(false)} onDone={() => { setRet(false); load() }} />}
    </div>)
}

export default function Generators({ initialQ = '', openId = null, onOpen = () => {}, onRental = () => {}, onCustomer = () => {}, onAmc = () => {} }: { initialQ?: string; openId?: string | null; onOpen?: (id: string | null) => void; onRental?: (id: string) => void; onCustomer?: (id: string) => void; onAmc?: (id: string) => void }) {
  const toast = useToast()
  const [rows, setRows] = useState<Gen[]>([]), [err, setErr] = useState('')
  const [q, setQ] = useState(initialQ), [kva, setKva] = useState(''), [loc, setLoc] = useState(''), [st, setSt] = useState('')
  const [edit, setEdit] = useState<{ g: Gen; isNew: boolean } | null>(null), [formErr, setFormErr] = useState('')
  const load = async () => {
    const { data, error } = await sb.from('generators').select('*')
    if (error) setErr(error.message); else setRows((data as Gen[]).sort((a, b) => a.mg_no.localeCompare(b.mg_no, undefined, { numeric: true })))
  }
  useEffect(() => { load() }, [])
  const kvas = useMemo(() => [...new Set(rows.map(r => r.kva))].sort((a, b) => a - b), [rows])
  const shown = rows.filter(r => (!q || r.mg_no.toLowerCase().includes(q.toLowerCase())) && (!kva || String(r.kva) === kva) && (!loc || r.location.toLowerCase().includes(loc.toLowerCase())) && (!st || r.status === st))
  const nextNo = () => 'MG' + String(Math.max(0, ...rows.map(r => parseInt(r.mg_no.slice(2)) || 0)) + 1).padStart(3, '0')
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!edit) return; setFormErr('')
    const g = { ...edit.g, mg_no: edit.g.mg_no.trim().toUpperCase(), kva: Number(edit.g.kva) }
    const { error } = edit.isNew ? await sb.from('generators').insert(g) : await sb.from('generators').update(g).eq('mg_no', g.mg_no)
    if (error) return setFormErr(/duplicate/i.test(error.message) ? 'This MG No. already exists' : /kva/i.test(error.message) ? 'Capacity must be 1 to 1500 kVA' : /mg_no/i.test(error.message) ? 'MG No. must look like MG001' : error.message)
    setEdit(null); load(); toast.ok(edit.isNew ? 'Generator added' : 'Generator updated')
  }
  const set = (k: keyof Gen, v: string) => setEdit(s => s && { ...s, g: { ...s.g, [k]: v } })
  if (openId) return <GenDetail mg={openId} onBack={() => { onOpen(null); load() }} onRental={onRental} onCustomer={onCustomer} onAmc={onAmc} />
  return (
    <div>
      <PageHeading title="Generators" subtitle="Inventory, location and status of every generator" />
      <div className="filters flex flex-wrap gap-2 mb-3">
        <input className={inp + ' sm:w-40'} placeholder="Search MG No." value={q} onChange={e => setQ(e.target.value)} />
        <select className={inp + ' sm:w-32'} value={kva} onChange={e => setKva(e.target.value)}><option value="">All kVA</option>{kvas.map(k => <option key={k}>{k}</option>)}</select>
        <input className={inp + ' sm:w-36'} placeholder="Location" value={loc} onChange={e => setLoc(e.target.value)} />
        <select className={inp + ' sm:w-48'} value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <button className="btn btn-primary" onClick={() => { setFormErr(''); setEdit({ g: blank(nextNo()), isNew: true }) }}>+ Add Generator</button>
      </div>
      {err && <p className="text-danger text-sm">{err}</p>}
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm"><thead className="text-left text-muted"><tr>{['MG No.', 'kVA', 'Brand / Model', 'Type', 'Location', 'Status', 'Remarks', ''].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.mg_no} className="">
              <td className="px-3 py-2"><button className="link font-semibold" onClick={() => onOpen(r.mg_no)}>{r.mg_no}</button></td><td className="px-3 py-2">{r.kva}</td><td className="px-3 py-2">{[r.brand, r.model].filter(Boolean).join(' ')}</td>
              <td className="px-3 py-2">{r.gen_type}</td><td className="px-3 py-2">{r.location}</td><td className="px-3 py-2"><StatusBadge s={r.status} /></td>
              <td className="px-3 py-2">{r.remarks}</td><td className="px-3 py-2"><button className="link" onClick={() => { setFormErr(''); setEdit({ g: r, isNew: false }) }}>Edit</button></td>
            </tr>))}</tbody></table>
        {!shown.length && <p className="p-4 text-sm text-muted">No generators found.</p>}
      </div>
      {edit && (
        <div className="fixed inset-0 modal-back overflow-auto p-4 z-30">
          <form onSubmit={save} className="modal-box p-5 max-w-xl mx-auto grid sm:grid-cols-2 gap-3">
            <h3 className="sm:col-span-2 font-bold">{edit.isNew ? 'Add Generator' : 'Edit ' + edit.g.mg_no}</h3>
            <label className="flabel">MG No.*<input className={inp} value={edit.g.mg_no} disabled={!edit.isNew} onChange={e => set('mg_no', e.target.value)} required /></label>
            <label className="flabel">Capacity (kVA, 1 to 1500)*<input className={inp} type="number" step="any" min="1" max="1500" value={edit.g.kva || ''} onChange={e => set('kva', e.target.value)} required /></label>
            <label className="flabel">Brand<input className={inp} value={edit.g.brand ?? ''} onChange={e => set('brand', e.target.value)} /></label>
            <label className="flabel">Model<input className={inp} value={edit.g.model ?? ''} onChange={e => set('model', e.target.value)} /></label>
            <label className="flabel">Engine model and serial no.<input className={inp} value={edit.g.engine ?? ''} onChange={e => set('engine', e.target.value)} /></label>
            <label className="flabel">Type<select className={inp} value={edit.g.gen_type} onChange={e => set('gen_type', e.target.value)}><option>Silent</option><option>Open Type</option></select></label>
            <label className="flabel">Current location<input className={inp} value={edit.g.location} onChange={e => set('location', e.target.value)} /></label>
            <label className="flabel">Status<select className={inp} value={edit.g.status} disabled={edit.g.status === 'With Customer'} onChange={e => set('status', e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
            <label className="sm:col-span-2 flabel">Remarks<textarea className={inp} value={edit.g.remarks ?? ''} onChange={e => set('remarks', e.target.value)} /></label>
            {formErr && <p className="sm:col-span-2 text-sm text-danger">{formErr}</p>}
            <div className="sm:col-span-2 flex gap-2"><button className="btn btn-primary">Save</button><button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>Cancel</button></div>
          </form>
        </div>)}
    </div>)
}
