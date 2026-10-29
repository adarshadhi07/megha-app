import { useEffect, useMemo, useState } from 'react'
import { sb } from '../supabase'

export const STATUSES = ['Available in Warehouse', 'Reserved', 'In Transit', 'With Customer', 'Under Maintenance']
export type Gen = { mg_no: string; kva: number; brand: string | null; model: string | null; engine: string | null; gen_type: 'Silent' | 'Open Type'; location: string; status: string; remarks: string | null }
const COLOR: Record<string, string> = { 'Available in Warehouse': 'text-green-700', 'With Customer': 'text-blue-700', 'Under Maintenance': 'text-red-700', Reserved: 'text-amber-700', 'In Transit': 'text-amber-700' }
const inp = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'
const blank = (n: string): Gen => ({ mg_no: n, kva: 0, brand: '', model: '', engine: '', gen_type: 'Silent', location: 'Warehouse', status: 'Available in Warehouse', remarks: '' })

export default function Generators({ initialQ = '' }: { initialQ?: string }) {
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
    setEdit(null); load()
  }
  const set = (k: keyof Gen, v: string) => setEdit(s => s && { ...s, g: { ...s.g, [k]: v } })
  return (
    <div>
      <h2 className="text-xl font-bold mb-3">Generators</h2>
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={inp + ' !w-40'} placeholder="Search MG No." value={q} onChange={e => setQ(e.target.value)} />
        <select className={inp + ' !w-32'} value={kva} onChange={e => setKva(e.target.value)}><option value="">All kVA</option>{kvas.map(k => <option key={k}>{k}</option>)}</select>
        <input className={inp + ' !w-36'} placeholder="Location" value={loc} onChange={e => setLoc(e.target.value)} />
        <select className={inp + ' !w-48'} value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <button className="rounded-lg bg-orange-700 text-white px-3 py-2 text-sm font-semibold" onClick={() => { setFormErr(''); setEdit({ g: blank(nextNo()), isNew: true }) }}>+ Add Generator</button>
      </div>
      {err && <p className="text-red-600 text-sm">{err}</p>}
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
        <table className="w-full text-sm"><thead className="text-left text-slate-500"><tr>{['MG No.', 'kVA', 'Brand / Model', 'Type', 'Location', 'Status', 'Remarks', ''].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.mg_no} className="border-t border-slate-100">
              <td className="px-3 py-2 font-semibold">{r.mg_no}</td><td className="px-3 py-2">{r.kva}</td><td className="px-3 py-2">{[r.brand, r.model].filter(Boolean).join(' ')}</td>
              <td className="px-3 py-2">{r.gen_type}</td><td className="px-3 py-2">{r.location}</td><td className={`px-3 py-2 ${COLOR[r.status] ?? ''}`}>{r.status}</td>
              <td className="px-3 py-2">{r.remarks}</td><td className="px-3 py-2"><button className="text-blue-700 underline" onClick={() => { setFormErr(''); setEdit({ g: r, isNew: false }) }}>Edit</button></td>
            </tr>))}</tbody></table>
        {!shown.length && <p className="p-4 text-sm text-slate-500">No generators found.</p>}
      </div>
      {edit && (
        <div className="fixed inset-0 bg-black/40 overflow-auto p-4 z-10">
          <form onSubmit={save} className="bg-white rounded-2xl p-5 max-w-xl mx-auto grid sm:grid-cols-2 gap-3">
            <h3 className="sm:col-span-2 font-bold">{edit.isNew ? 'Add Generator' : 'Edit ' + edit.g.mg_no}</h3>
            <label className="text-xs text-slate-500">MG No.*<input className={inp} value={edit.g.mg_no} disabled={!edit.isNew} onChange={e => set('mg_no', e.target.value)} required /></label>
            <label className="text-xs text-slate-500">Capacity (kVA, 1 to 1500)*<input className={inp} type="number" step="any" min="1" max="1500" value={edit.g.kva || ''} onChange={e => set('kva', e.target.value)} required /></label>
            <label className="text-xs text-slate-500">Brand<input className={inp} value={edit.g.brand ?? ''} onChange={e => set('brand', e.target.value)} /></label>
            <label className="text-xs text-slate-500">Model<input className={inp} value={edit.g.model ?? ''} onChange={e => set('model', e.target.value)} /></label>
            <label className="text-xs text-slate-500">Engine model and serial no.<input className={inp} value={edit.g.engine ?? ''} onChange={e => set('engine', e.target.value)} /></label>
            <label className="text-xs text-slate-500">Type<select className={inp} value={edit.g.gen_type} onChange={e => set('gen_type', e.target.value)}><option>Silent</option><option>Open Type</option></select></label>
            <label className="text-xs text-slate-500">Current location<input className={inp} value={edit.g.location} onChange={e => set('location', e.target.value)} /></label>
            <label className="text-xs text-slate-500">Status<select className={inp} value={edit.g.status} disabled={edit.g.status === 'With Customer'} onChange={e => set('status', e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
            <label className="sm:col-span-2 text-xs text-slate-500">Remarks<textarea className={inp} value={edit.g.remarks ?? ''} onChange={e => set('remarks', e.target.value)} /></label>
            {formErr && <p className="sm:col-span-2 text-sm text-red-600">{formErr}</p>}
            <div className="sm:col-span-2 flex gap-2"><button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold">Save</button><button type="button" className="rounded-lg border px-4 py-2" onClick={() => setEdit(null)}>Cancel</button></div>
          </form>
        </div>)}
    </div>)
}
