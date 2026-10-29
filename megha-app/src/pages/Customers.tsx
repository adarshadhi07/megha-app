import { useEffect, useState } from 'react'
import { sb } from '../supabase'
import History from '../components/History'

export type Customer = { id: string; name: string; contact_person: string | null; mobile: string; alt_mobile: string | null; email: string | null; billing_address: string | null; site_address: string | null; gst: string | null; remarks: string | null }
const inp = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'
const digits = (s: string) => s.replace(/\D/g, '')
const blank: Customer = { id: '', name: '', contact_person: '', mobile: '', alt_mobile: '', email: '', billing_address: '', site_address: '', gst: '', remarks: '' }
type Row = Customer & { rental_items?: never }

export default function Customers({ role, openId, onOpen, onOpenRental }: { role: 'owner' | 'staff'; openId: string | null; onOpen: (id: string | null) => void; onOpenRental: (id: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]), [counts, setCounts] = useState<Record<string, [number, number]>>({}), [q, setQ] = useState(''), [err, setErr] = useState('')
  const [cur, setCur] = useState<Customer | null>(null), [edit, setEdit] = useState<{ c: Customer; isNew: boolean } | null>(null), [formErr, setFormErr] = useState('')
  const [dupOf, setDupOf] = useState<Customer | null>(null), [merge, setMerge] = useState<string | null>(null), [mergeTo, setMergeTo] = useState('')
  const loadList = async () => {
    const [c, r] = await Promise.all([
      sb.from('customers').select('*').is('merged_into', null).order('name'),
      sb.from('rentals').select('customer_id, rental_items(returned_on)')])
    if (c.error) return setErr(c.error.message)
    setRows(c.data as Row[])
    const m: Record<string, [number, number]> = {}
    ;(r.data as unknown as { customer_id: string; rental_items: { returned_on: string | null }[] }[] ?? []).forEach(x => {
      const e = m[x.customer_id] ?? [0, 0]; e[1]++; if (x.rental_items.some(i => !i.returned_on)) e[0]++; m[x.customer_id] = e })
    setCounts(m)
  }
  const loadOne = async (id: string) => { const { data } = await sb.from('customers').select('*').eq('id', id).single(); setCur(data as Customer) }
  useEffect(() => { loadList() }, [])
  useEffect(() => { if (openId) loadOne(openId); else setCur(null) }, [openId])

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!edit) return; setFormErr(''); setDupOf(null)
    const { id, ...c } = edit.c
    if (digits(c.mobile).length < 10) return setFormErr('Enter a valid 10-digit mobile number')
    const { error } = edit.isNew ? await sb.from('customers').insert(c) : await sb.from('customers').update(c).eq('id', id)
    if (error) {
      if (/duplicate|customers_mobile_uq/i.test(error.message)) {
        const { data } = await sb.from('customers').select('*').eq('mobile_key', digits(c.mobile).slice(-10)).is('merged_into', null).maybeSingle()
        setDupOf(data as Customer | null); return setFormErr('A customer with this mobile number already exists.')
      }
      return setFormErr(error.message)
    }
    setEdit(null); loadList(); if (!edit.isNew) loadOne(id)
  }
  const doMerge = async () => {
    if (!cur || !mergeTo || !confirm('Move all rentals and AMCs of this customer to the selected one? This cannot be undone.')) return
    const { error } = await sb.rpc('merge_customers', { dup: cur.id, keep: mergeTo })
    if (error) return alert(error.message)
    setMerge(null); loadList(); onOpen(mergeTo)
  }
  const set = (k: keyof Customer, v: string) => setEdit(s => s && { ...s, c: { ...s.c, [k]: v } })
  const ql = q.toLowerCase(), qd = digits(q)
  const shown = rows.filter(r => !q || r.name.toLowerCase().includes(ql) || (r.contact_person ?? '').toLowerCase().includes(ql) || (qd.length >= 3 && (digits(r.mobile).includes(qd) || digits(r.alt_mobile ?? '').includes(qd))))

  const form = edit && (
    <div className="fixed inset-0 bg-black/40 overflow-auto p-4 z-30">
      <form onSubmit={save} className="bg-white rounded-2xl p-5 max-w-xl mx-auto grid sm:grid-cols-2 gap-3">
        <h3 className="sm:col-span-2 font-bold">{edit.isNew ? 'Add Customer' : 'Edit Customer'}</h3>
        <label className="sm:col-span-2 text-xs text-slate-500">Customer / Company name*<input className={inp} value={edit.c.name} onChange={e => set('name', e.target.value)} required /></label>
        <label className="text-xs text-slate-500">Mobile number*<input className={inp} type="tel" value={edit.c.mobile} disabled={!edit.isNew && role !== 'owner'} onChange={e => set('mobile', e.target.value)} required /></label>
        <label className="text-xs text-slate-500">Contact person<input className={inp} value={edit.c.contact_person ?? ''} onChange={e => set('contact_person', e.target.value)} /></label>
        <label className="text-xs text-slate-500">Alternate number<input className={inp} type="tel" value={edit.c.alt_mobile ?? ''} onChange={e => set('alt_mobile', e.target.value)} /></label>
        <label className="text-xs text-slate-500">Email<input className={inp} type="email" value={edit.c.email ?? ''} onChange={e => set('email', e.target.value)} /></label>
        <label className="text-xs text-slate-500">GST number<input className={inp} value={edit.c.gst ?? ''} onChange={e => set('gst', e.target.value)} /></label>
        <label className="sm:col-span-2 text-xs text-slate-500">Billing address<textarea className={inp} value={edit.c.billing_address ?? ''} onChange={e => set('billing_address', e.target.value)} /></label>
        <label className="sm:col-span-2 text-xs text-slate-500">Delivery / site address<textarea className={inp} value={edit.c.site_address ?? ''} onChange={e => set('site_address', e.target.value)} /></label>
        <label className="sm:col-span-2 text-xs text-slate-500">Remarks<textarea className={inp} value={edit.c.remarks ?? ''} onChange={e => set('remarks', e.target.value)} /></label>
        {formErr && <p className="sm:col-span-2 text-sm text-red-600">{formErr} {dupOf && <button type="button" className="underline text-blue-700" onClick={() => { setEdit(null); onOpen(dupOf.id) }}>Open {dupOf.name}</button>}</p>}
        <div className="sm:col-span-2 flex gap-2"><button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold">Save</button><button type="button" className="rounded-lg border px-4 py-2" onClick={() => setEdit(null)}>Cancel</button></div>
      </form>
    </div>)

  if (openId) {
    if (!cur) return <p className="text-slate-500">Loading…</p>
    const info: [string, string | null][] = [['Mobile', cur.mobile], ['Alternate', cur.alt_mobile], ['Contact person', cur.contact_person], ['Email', cur.email], ['GST', cur.gst], ['Billing address', cur.billing_address], ['Site address', cur.site_address], ['Remarks', cur.remarks]]
    return (
      <div>
        <button className="text-sm text-blue-700 underline mb-2" onClick={() => onOpen(null)}>← All customers</button>
        <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-xl font-bold mr-2">{cur.name}</h2>
          <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => { setFormErr(''); setDupOf(null); setEdit({ c: cur, isNew: false }) }}>Edit</button>
          {role === 'owner' && <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => { setMerge(cur.id); setMergeTo('') }}>Merge duplicate</button>}</div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 bg-white rounded-xl border border-slate-200 p-3">
          {info.map(([k, v]) => <div key={k}><div className="text-xs text-slate-500">{k}</div><div className="text-sm whitespace-pre-line">{v || '—'}</div></div>)}</div>
        <History customerId={cur.id} onOpenRental={onOpenRental} />
        {merge && (
          <div className="fixed inset-0 bg-black/40 p-4 z-30 overflow-auto"><div className="bg-white rounded-2xl p-5 max-w-md mx-auto space-y-3">
            <h3 className="font-bold">Merge “{cur.name}” into…</h3>
            <p className="text-xs text-slate-500">All rentals and AMCs move to the customer you keep. Nothing is deleted.</p>
            <select className={inp} value={mergeTo} onChange={e => setMergeTo(e.target.value)}><option value="">Choose customer to keep</option>{rows.filter(r => r.id !== cur.id).map(r => <option key={r.id} value={r.id}>{r.name} · {r.mobile}</option>)}</select>
            <div className="flex gap-2"><button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold disabled:opacity-50" disabled={!mergeTo} onClick={doMerge}>Merge</button><button className="rounded-lg border px-4 py-2" onClick={() => setMerge(null)}>Cancel</button></div></div></div>)}
        {form}
      </div>)
  }
  return (
    <div>
      <h2 className="text-xl font-bold mb-3">Customers</h2>
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={inp + ' !w-64'} placeholder="Search name or mobile number" value={q} onChange={e => setQ(e.target.value)} />
        <button className="rounded-lg bg-orange-700 text-white px-3 py-2 text-sm font-semibold" onClick={() => { setFormErr(''); setDupOf(null); setEdit({ c: { ...blank, mobile: qd.length >= 10 ? q : '' }, isNew: true }) }}>+ Add Customer</button></div>
      {err && <p className="text-red-600 text-sm">{err}</p>}
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm">
        <thead className="text-left text-slate-500"><tr>{['Customer', 'Contact person', 'Mobile', 'Site', 'With us now', 'Total rentals'].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{shown.map(r => (
          <tr key={r.id} className="border-t border-slate-100"><td className="px-3 py-2"><button className="text-blue-700 underline font-semibold text-left" onClick={() => onOpen(r.id)}>{r.name}</button></td>
            <td className="px-3 py-2">{r.contact_person}</td><td className="px-3 py-2">{r.mobile}</td><td className="px-3 py-2">{r.site_address}</td>
            <td className="px-3 py-2">{counts[r.id]?.[0] ?? 0}</td><td className="px-3 py-2">{counts[r.id]?.[1] ?? 0}</td></tr>))}</tbody></table>
        {!shown.length && <p className="p-4 text-sm text-slate-500">{q && qd.length >= 10 ? 'Number not found. Use + Add Customer to create it.' : 'No customers found.'}</p>}</div>
      {form}
    </div>)
}
