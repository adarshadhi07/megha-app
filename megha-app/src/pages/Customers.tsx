import { useEffect, useState } from 'react'
import { StatusBadge, PageHeading, useToast, ConfirmDialog } from '../components/ui'
import { sb } from '../supabase'
import History from '../components/History'
import AmcList from '../components/AmcList'

export type Customer = { id: string; name: string; contact_person: string | null; mobile: string; alt_mobile: string | null; email: string | null; billing_address: string | null; site_address: string | null; gst: string | null; remarks: string | null }
const inp = 'w-full field'
const digits = (s: string) => s.replace(/\D/g, '')
const blank: Customer = { id: '', name: '', contact_person: '', mobile: '', alt_mobile: '', email: '', billing_address: '', site_address: '', gst: '', remarks: '' }
type Row = Customer & { rental_items?: never }

export default function Customers({ role, openId, onOpen, onOpenRental, onOpenAmc }: { role: 'owner' | 'staff'; openId: string | null; onOpen: (id: string | null) => void; onOpenRental: (id: string) => void; onOpenAmc: (id: string) => void }) {
  const toast = useToast()
  const [rows, setRows] = useState<Row[]>([]), [counts, setCounts] = useState<Record<string, [number, number]>>({}), [q, setQ] = useState(''), [err, setErr] = useState('')
  const [cur, setCur] = useState<Customer | null>(null), [edit, setEdit] = useState<{ c: Customer; isNew: boolean } | null>(null), [formErr, setFormErr] = useState('')
  const [dupOf, setDupOf] = useState<Customer | null>(null), [merge, setMerge] = useState<string | null>(null), [mergeTo, setMergeTo] = useState(''), [ask, setAsk] = useState(false)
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
    setEdit(null); loadList(); if (!edit.isNew) loadOne(id); toast.ok(edit.isNew ? 'Customer added' : 'Customer updated')
  }
  const doMerge = async () => {
    if (!cur || !mergeTo) return
    const { error } = await sb.rpc('merge_customers', { dup: cur.id, keep: mergeTo })
    if (error) return toast.err(error.message)
    setMerge(null); loadList(); onOpen(mergeTo); toast.ok('Customers merged')
  }
  const set = (k: keyof Customer, v: string) => setEdit(s => s && { ...s, c: { ...s.c, [k]: v } })
  const ql = q.toLowerCase(), qd = digits(q)
  const shown = rows.filter(r => !q || r.name.toLowerCase().includes(ql) || (r.contact_person ?? '').toLowerCase().includes(ql) || (qd.length >= 3 && (digits(r.mobile).includes(qd) || digits(r.alt_mobile ?? '').includes(qd))))

  const form = edit && (
    <div className="fixed inset-0 modal-back overflow-auto p-4 z-30">
      <form onSubmit={save} className="modal-box p-5 max-w-xl mx-auto grid sm:grid-cols-2 gap-3">
        <h3 className="sm:col-span-2 font-bold">{edit.isNew ? 'Add Customer' : 'Edit Customer'}</h3>
        <label className="sm:col-span-2 flabel">Customer / Company name*<input className={inp} value={edit.c.name} onChange={e => set('name', e.target.value)} required /></label>
        <label className="flabel">Mobile number*<input className={inp} type="tel" value={edit.c.mobile} disabled={!edit.isNew && role !== 'owner'} onChange={e => set('mobile', e.target.value)} required /></label>
        <label className="flabel">Contact person<input className={inp} value={edit.c.contact_person ?? ''} onChange={e => set('contact_person', e.target.value)} /></label>
        <label className="flabel">Alternate number<input className={inp} type="tel" value={edit.c.alt_mobile ?? ''} onChange={e => set('alt_mobile', e.target.value)} /></label>
        <label className="flabel">Email<input className={inp} type="email" value={edit.c.email ?? ''} onChange={e => set('email', e.target.value)} /></label>
        <label className="flabel">GST number<input className={inp} value={edit.c.gst ?? ''} onChange={e => set('gst', e.target.value)} /></label>
        <label className="sm:col-span-2 flabel">Billing address<textarea className={inp} value={edit.c.billing_address ?? ''} onChange={e => set('billing_address', e.target.value)} /></label>
        <label className="sm:col-span-2 flabel">Delivery / site address<textarea className={inp} value={edit.c.site_address ?? ''} onChange={e => set('site_address', e.target.value)} /></label>
        <label className="sm:col-span-2 flabel">Remarks<textarea className={inp} value={edit.c.remarks ?? ''} onChange={e => set('remarks', e.target.value)} /></label>
        {formErr && <p className="sm:col-span-2 text-sm text-danger">{formErr} {dupOf && <button type="button" className="underline text-info" onClick={() => { setEdit(null); onOpen(dupOf.id) }}>Open {dupOf.name}</button>}</p>}
        <div className="sm:col-span-2 flex gap-2"><button className="btn btn-primary">Save</button><button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>Cancel</button></div>
      </form>
    </div>)

  if (openId) {
    if (!cur) return <p className="text-muted">Loading…</p>
    const info: [string, string | null][] = [['Mobile', cur.mobile], ['Alternate', cur.alt_mobile], ['Contact person', cur.contact_person], ['Email', cur.email], ['GST', cur.gst], ['Billing address', cur.billing_address], ['Site address', cur.site_address], ['Remarks', cur.remarks]]
    return (
      <div>
        <button className="text-sm link mb-2" onClick={() => onOpen(null)}>← All customers</button>
        <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-xl font-bold mr-2">{cur.name}</h2>
          <button className="btn btn-secondary btn-sm" onClick={() => { setFormErr(''); setDupOf(null); setEdit({ c: cur, isNew: false }) }}>Edit</button>
          {role === 'owner' && <button className="btn btn-secondary btn-sm" onClick={() => { setMerge(cur.id); setMergeTo('') }}>Merge duplicate</button>}</div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 panel p-3">
          {info.map(([k, v]) => <div key={k}><div className="flabel">{k}</div><div className="text-sm whitespace-pre-line">{v || '—'}</div></div>)}</div>
        <History customerId={cur.id} onOpenRental={onOpenRental} />
        <AmcList customerId={cur.id} onOpen={onOpenAmc} />
        {merge && (
          <div className="fixed inset-0 modal-back p-4 z-30 overflow-auto"><div className="modal-box p-5 max-w-md mx-auto space-y-3">
            <h3 className="font-bold">Merge “{cur.name}” into…</h3>
            <p className="flabel">All rentals and AMCs move to the customer you keep. Nothing is deleted.</p>
            <select className={inp} value={mergeTo} onChange={e => setMergeTo(e.target.value)}><option value="">Choose customer to keep</option>{rows.filter(r => r.id !== cur.id).map(r => <option key={r.id} value={r.id}>{r.name} · {r.mobile}</option>)}</select>
            <div className="flex gap-2"><button className="btn btn-primary disabled:opacity-50" disabled={!mergeTo} onClick={() => setAsk(true)}>Merge</button><button className="btn btn-secondary" onClick={() => setMerge(null)}>Cancel</button></div></div></div>)}
        {ask && <ConfirmDialog title="Merge customers?" message="All rentals and AMCs of this customer move to the selected one. This cannot be undone." confirmLabel="Merge" onConfirm={() => { setAsk(false); doMerge() }} onCancel={() => setAsk(false)} />}
        {form}
      </div>)
  }
  return (
    <div>
      <PageHeading title="Customers" subtitle="One record per mobile number, with complete rental history" />
      <div className="filters flex flex-wrap gap-2 mb-3">
        <input className={inp + ' sm:w-64'} placeholder="Search name or mobile number" value={q} onChange={e => setQ(e.target.value)} />
        <button className="btn btn-primary" onClick={() => { setFormErr(''); setDupOf(null); setEdit({ c: { ...blank, mobile: qd.length >= 10 ? q : '' }, isNew: true }) }}>+ Add Customer</button></div>
      {err && <p className="text-danger text-sm">{err}</p>}
      <div className="panel overflow-x-auto"><table className="w-full text-sm">
        <thead className="text-left text-muted"><tr>{['Customer', 'Contact person', 'Mobile', 'Site', 'With us now', 'Total rentals'].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{shown.map(r => (
          <tr key={r.id} className=""><td className="px-3 py-2"><button className="link font-semibold text-left" onClick={() => onOpen(r.id)}>{r.name}</button></td>
            <td className="px-3 py-2">{r.contact_person}</td><td className="px-3 py-2">{r.mobile}</td><td className="px-3 py-2">{r.site_address}</td>
            <td className="px-3 py-2">{counts[r.id]?.[0] ?? 0}</td><td className="px-3 py-2">{counts[r.id]?.[1] ?? 0}</td></tr>))}</tbody></table>
        {!shown.length && <p className="p-4 text-sm text-muted">{q && qd.length >= 10 ? 'Number not found. Use + Add Customer to create it.' : 'No customers found.'}</p>}</div>
      {form}
    </div>)
}
