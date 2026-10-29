import { useEffect, useMemo, useState } from 'react'
import { sb, dmy, inr } from '../supabase'
import History from '../components/History'
import Modal, { inp, lbl } from '../components/Modal'
import ReturnModal from '../components/ReturnModal'
import { Rental, RENTAL_SELECT, daysBetween, isOpen, money, status, today } from '../lib/rentals'

const COLOR: Record<string, string> = { Active: 'text-green-700', 'Due Soon': 'text-amber-700', Overdue: 'text-red-700', Completed: 'text-slate-600' }
const PM = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other']
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
type Row = Rental & { customers: { id: string; name: string; mobile: string } }
type AG = { mg_no: string; kva: number; gen_type: string; status: string }
type Full = Omit<Rental, 'payments'> & {
  customers: { id: string; name: string; mobile: string }; original_return: string; transport_by: string | null; vehicle_no: string | null; channel_required: boolean; channel_qty: number | null
  transport_remarks: string | null; operator_req: string | null
  payments: { id: string; amount: number; paid_on: string; mode: string }[]; rental_extensions: { id: string; old_date: string; new_date: string; reason: string | null; created_at: string }[] }

function RentalForm({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [f, setF] = useState({ mobile: '', name: '', site: '', rental_type: 'Running', start_date: today(), dispatch_date: today(), days: '7', total_amount: '', advance: '', pay_mode: 'Cash', transport_by: 'Company', vehicle_no: '', channel_required: 'No', channel_qty: '', operator_req: '', transport_remarks: '', remarks: '' })
  const [gens, setGens] = useState<AG[]>([]), [pick, setPick] = useState<string[]>([]), [cust, setCust] = useState<{ id: string } | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const s = (k: string, v: string) => setF(x => ({ ...x, [k]: v }))
  const all = f.mobile.replace(/\D/g, ''), dg = all.slice(-10)
  useEffect(() => {
    sb.from('generators').select('mg_no,kva,gen_type,status').in('status', ['Available in Warehouse', 'Reserved'])
      .then(({ data }) => setGens(((data as AG[]) ?? []).sort((a, b) => a.mg_no.localeCompare(b.mg_no, undefined, { numeric: true }))))
  }, [])
  useEffect(() => {
    if (all.length < 10) { setCust(null); return }
    sb.from('customers').select('id,name,site_address').eq('mobile_key', dg).is('merged_into', null).maybeSingle().then(({ data }) => {
      setCust(data ? { id: data.id } : null)
      if (data) setF(x => ({ ...x, name: data.name, site: x.site || data.site_address || '' }))
    })
  }, [dg, all.length])
  const exp = addDays(f.dispatch_date, Math.max(1, +f.days || 1))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (all.length < 10) return setErr('Enter a valid 10-digit mobile number')
    if (!pick.length) return setErr('Select at least one generator')
    setBusy(true)
    const { data, error } = await sb.rpc('create_rental', { p: { mobile: f.mobile, name: f.name, site: f.site, mg_nos: pick, rental_type: f.rental_type, start_date: f.start_date, dispatch_date: f.dispatch_date, expected_return: exp, total_amount: f.total_amount, advance: f.advance, pay_mode: f.pay_mode, transport_by: f.transport_by, vehicle_no: f.vehicle_no, channel_required: f.channel_required === 'Yes', channel_qty: f.channel_qty, transport_remarks: f.transport_remarks, operator_req: f.operator_req, remarks: f.remarks } })
    setBusy(false); if (error) return setErr(error.message); onCreated(data as string)
  }
  return (
    <Modal title="New Rental / Dispatch" onClose={onClose} wide>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
        <label className={lbl}>Customer mobile number*<input className={inp} type="tel" value={f.mobile} onChange={e => s('mobile', e.target.value)} required autoFocus /></label>
        <label className={lbl}>Customer name*<input className={inp} value={f.name} onChange={e => s('name', e.target.value)} required /></label>
        <div className="sm:col-span-2">{all.length >= 10 && (cust ? <><p className="text-sm text-green-700 mb-1">Existing customer found. Earlier rentals:</p><History customerId={cust.id} /></> : <p className="text-sm text-slate-500">New customer: will be created when you save.</p>)}</div>
        <label className={`sm:col-span-2 ${lbl}`}>Delivery location / project site*<input className={inp} value={f.site} onChange={e => s('site', e.target.value)} required /></label>
        <div className="sm:col-span-2"><div className={lbl + ' mb-1'}>Generators* (only available ones are listed)</div>
          <div className="grid sm:grid-cols-2 gap-1 max-h-40 overflow-auto border border-slate-200 rounded-lg p-2">
            {gens.map(g => <label key={g.mg_no} className="text-sm flex gap-2 items-center"><input type="checkbox" checked={pick.includes(g.mg_no)} onChange={e => setPick(p => e.target.checked ? [...p, g.mg_no] : p.filter(x => x !== g.mg_no))} />{g.mg_no} · {g.kva} kVA · {g.gen_type}{g.status === 'Reserved' ? ' (reserved)' : ''}</label>)}
            {!gens.length && <span className="text-sm text-slate-500">No generators are available right now.</span>}</div></div>
        <label className={lbl}>Rental type<select className={inp} value={f.rental_type} onChange={e => s('rental_type', e.target.value)}><option>Running</option><option>Standby</option></select></label>
        <label className={lbl}>Rental start date<input className={inp} type="date" value={f.start_date} onChange={e => s('start_date', e.target.value)} required /></label>
        <label className={lbl}>Dispatch date<input className={inp} type="date" value={f.dispatch_date} onChange={e => s('dispatch_date', e.target.value)} required /></label>
        <label className={lbl}>Required duration (days)<input className={inp} type="number" min="1" value={f.days} onChange={e => s('days', e.target.value)} required /></label>
        <p className="sm:col-span-2 text-sm">Expected return date: <b>{dmy(exp)}</b></p>
        <label className={lbl}>Total rental amount (₹), if known<input className={inp} type="number" min="0" value={f.total_amount} onChange={e => s('total_amount', e.target.value)} /></label>
        <label className={lbl}>Advance received (₹)<input className={inp} type="number" min="0" value={f.advance} onChange={e => s('advance', e.target.value)} /></label>
        <label className={lbl}>Payment mode<select className={inp} value={f.pay_mode} onChange={e => s('pay_mode', e.target.value)}>{PM.map(m => <option key={m}>{m}</option>)}</select></label>
        <label className={lbl}>Transport arranged by<select className={inp} value={f.transport_by} onChange={e => s('transport_by', e.target.value)}><option>Company</option><option>Customer</option></select></label>
        <label className={lbl}>Vehicle number<input className={inp} value={f.vehicle_no} onChange={e => s('vehicle_no', e.target.value)} /></label>
        <label className={lbl}>Channel required for unloading<select className={inp} value={f.channel_required} onChange={e => s('channel_required', e.target.value)}><option>No</option><option>Yes</option></select></label>
        {f.channel_required === 'Yes' && <label className={lbl}>Channel quantity<input className={inp} type="number" min="1" value={f.channel_qty} onChange={e => s('channel_qty', e.target.value)} /></label>}
        <label className={lbl}>Operator requirement<input className={inp} value={f.operator_req} onChange={e => s('operator_req', e.target.value)} /></label>
        <label className={`sm:col-span-2 ${lbl}`}>Transport / unloading remarks<textarea className={inp} value={f.transport_remarks} onChange={e => s('transport_remarks', e.target.value)} /></label>
        <label className={`sm:col-span-2 ${lbl}`}>Remarks<textarea className={inp} value={f.remarks} onChange={e => s('remarks', e.target.value)} /></label>
        {err && <p className="sm:col-span-2 text-sm text-red-600">{err}</p>}
        <div className="sm:col-span-2"><button disabled={busy} className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold disabled:opacity-60">{busy ? 'Saving…' : 'Save & Dispatch'}</button></div>
      </form>
    </Modal>)
}

function Detail({ id, onBack, onCustomer, onGen }: { id: string; onBack: () => void; onCustomer: (id: string) => void; onGen: (mg: string) => void }) {
  const [r, setR] = useState<Full | null>(null), [m, setM] = useState<'' | 'pay' | 'ext' | 'tot' | { ret: string }>(''), [v, setV] = useState({ amt: '', d: today(), mode: 'Cash', exp: '', why: '', tot: '' }), [err, setErr] = useState('')
  const load = () => sb.from('rentals').select('*, customers(id,name,mobile), rental_items(id,mg_no,rental_type,returned_on,generators(kva)), payments(id,amount,paid_on,mode), rental_extensions(id,old_date,new_date,reason,created_at)').eq('id', id).single().then(({ data }) => setR(data as unknown as Full))
  useEffect(() => { load() }, [id])
  if (!r) return <p className="text-slate-500">Loading…</p>
  const mo = money(r as unknown as Rental), st = status(r as unknown as Rental), set = (k: string, x: string) => setV(o => ({ ...o, [k]: x }))
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { setErr(''); const { error } = await p; if (error) return setErr(error.message); setM(''); load() }
  const info: [string, React.ReactNode][] = [['Customer', <button className="text-blue-700 underline" onClick={() => onCustomer(r.customers.id)}>{r.customers.name}</button>], ['Mobile', r.customers.mobile], ['Site', r.site], ['Start', dmy(r.start_date)], ['Dispatch', dmy(r.dispatch_date)],
    ['Expected return', `${dmy(r.expected_return)}${isOpen(r as unknown as Rental) ? ` (${daysBetween(r.expected_return, today())} days)` : ''}`], ['Total amount', inr(r.total_amount)], ['Received', inr(mo.paid)], ['Outstanding', inr(mo.balance)],
    ['Transport by', r.transport_by], ['Vehicle', r.vehicle_no], ['Channel for unloading', r.channel_required ? `Yes${r.channel_qty ? ' × ' + r.channel_qty : ''}` : 'No'], ['Operator', r.operator_req], ['Transport remarks', r.transport_remarks], ['Remarks', r.remarks]]
  const th = 'px-3 py-2 font-medium text-left'
  return (
    <div>
      <button className="text-sm text-blue-700 underline mb-2" onClick={onBack}>← All rentals</button>
      <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-xl font-bold mr-2">{r.rental_no} <span className={`text-sm ${COLOR[st]}`}>{st}</span></h2>
        <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => { setErr(''); setM('pay') }}>+ Payment</button>
        {isOpen(r as unknown as Rental) && <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => { setErr(''); setV(o => ({ ...o, exp: r.expected_return })); setM('ext') }}>Extend</button>}
        <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => { setErr(''); setV(o => ({ ...o, tot: String(r.total_amount) })); setM('tot') }}>Edit total</button></div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 bg-white rounded-xl border border-slate-200 p-3">{info.map(([k, x]) => <div key={k}><div className="text-xs text-slate-500">{k}</div><div className="text-sm">{x || '—'}</div></div>)}</div>
      <h3 className="font-bold mt-4 mb-2">Generators</h3>
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="text-slate-500"><tr>{['MG No.', 'kVA', 'Type', 'Returned', ''].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{r.rental_items.map(i => <tr key={i.mg_no} className="border-t border-slate-100"><td className="px-3 py-2"><button className="text-blue-700 underline" onClick={() => onGen(i.mg_no)}>{i.mg_no}</button></td><td className="px-3 py-2">{i.generators?.kva}</td><td className="px-3 py-2">{i.rental_type}</td><td className="px-3 py-2">{dmy(i.returned_on)}</td>
          <td className="px-3 py-2">{!i.returned_on && <button className="rounded-lg bg-orange-700 text-white px-3 py-1 text-xs font-semibold" onClick={() => setM({ ret: i.mg_no })}>Return</button>}</td></tr>)}</tbody></table></div>
      <h3 className="font-bold mt-4 mb-2">Payments</h3>
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="text-slate-500"><tr>{['Date', 'Mode', 'Amount'].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{[...r.payments].sort((a, b) => a.paid_on.localeCompare(b.paid_on)).map(p => <tr key={p.id} className="border-t border-slate-100"><td className="px-3 py-2">{dmy(p.paid_on)}</td><td className="px-3 py-2">{p.mode}</td><td className="px-3 py-2">{inr(p.amount)}</td></tr>)}</tbody></table>
        {!r.payments.length && <p className="p-3 text-sm text-slate-500">No payments recorded.</p>}</div>
      <h3 className="font-bold mt-4 mb-2">Return date history</h3>
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="text-slate-500"><tr>{['Changed on', 'From', 'To', 'Reason'].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody><tr className="border-t border-slate-100"><td className="px-3 py-2">—</td><td className="px-3 py-2">Original</td><td className="px-3 py-2">{dmy(r.original_return)}</td><td></td></tr>
          {[...r.rental_extensions].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(e => <tr key={e.id} className="border-t border-slate-100"><td className="px-3 py-2">{dmy(e.created_at.slice(0, 10))}</td><td className="px-3 py-2">{dmy(e.old_date)}</td><td className="px-3 py-2">{dmy(e.new_date)}</td><td className="px-3 py-2">{e.reason}</td></tr>)}</tbody></table></div>
      {m === 'pay' && <Modal title="Add Payment" onClose={() => setM('')}><div className="space-y-3">
        <label className={lbl}>Amount (₹)*<input className={inp} type="number" min="1" value={v.amt} onChange={e => set('amt', e.target.value)} /></label>
        <label className={lbl}>Payment date<input className={inp} type="date" value={v.d} onChange={e => set('d', e.target.value)} /></label>
        <label className={lbl}>Mode<select className={inp} value={v.mode} onChange={e => set('mode', e.target.value)}>{PM.map(x => <option key={x}>{x}</option>)}</select></label>
        {err && <p className="text-sm text-red-600">{err}</p>}<button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold" onClick={() => +v.amt > 0 ? run(sb.from('payments').insert({ rental_id: id, amount: +v.amt, paid_on: v.d, mode: v.mode })) : setErr('Enter an amount above zero')}>Save</button></div></Modal>}
      {m === 'ext' && <Modal title="Extend Rental" onClose={() => setM('')}><div className="space-y-3">
        <label className={lbl}>New expected return date*<input className={inp} type="date" value={v.exp} onChange={e => set('exp', e.target.value)} /></label>
        <label className={lbl}>Reason<input className={inp} value={v.why} onChange={e => set('why', e.target.value)} /></label>
        {err && <p className="text-sm text-red-600">{err}</p>}<button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold" onClick={() => run(sb.from('rental_extensions').insert({ rental_id: id, new_date: v.exp, reason: v.why }))}>Save</button></div></Modal>}
      {m === 'tot' && <Modal title="Edit total rental amount" onClose={() => setM('')}><div className="space-y-3">
        <label className={lbl}>Total amount (₹)<input className={inp} type="number" min="0" value={v.tot} onChange={e => set('tot', e.target.value)} /></label>
        {err && <p className="text-sm text-red-600">{err}</p>}<button className="rounded-lg bg-orange-700 text-white px-4 py-2 font-semibold" onClick={() => run(sb.from('rentals').update({ total_amount: +v.tot || 0 }).eq('id', id))}>Save</button></div></Modal>}
      {typeof m === 'object' && <ReturnModal mg={m.ret} onClose={() => setM('')} onDone={() => { setM(''); load() }} />}
    </div>)
}

export default function Rentals({ openId, onOpen, onCustomer, onGen }: { openId: string | null; onOpen: (id: string | null) => void; onCustomer: (id: string) => void; onGen: (mg: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]), [q, setQ] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState<'' | 'new' | 'ret'>('')
  const load = () => sb.from('rentals').select(RENTAL_SELECT + ', customers(id,name,mobile)').then(({ data, error }) => error ? setErr(error.message) : setRows((data as unknown as Row[]).sort((a, b) => b.dispatch_date.localeCompare(a.dispatch_date))))
  useEffect(() => { load() }, [openId])
  const ql = q.toLowerCase(), qd = q.replace(/\D/g, '')
  const shown = useMemo(() => rows.filter(r => (!st || status(r) === st) && (!q || r.rental_no.toLowerCase().includes(ql) || r.customers.name.toLowerCase().includes(ql) || (qd.length >= 3 && r.customers.mobile.replace(/\D/g, '').includes(qd)) || r.rental_items.some(i => i.mg_no.toLowerCase().includes(ql)))), [rows, q, st])
  if (openId) return <Detail id={openId} onBack={() => onOpen(null)} onCustomer={onCustomer} onGen={onGen} />
  return (
    <div>
      <h2 className="text-xl font-bold mb-3">Rentals</h2>
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={inp + ' !w-64'} placeholder="Search rental no., customer, mobile or MG No." value={q} onChange={e => setQ(e.target.value)} />
        <select className={inp + ' !w-40'} value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option>{['Active', 'Due Soon', 'Overdue', 'Completed'].map(s => <option key={s}>{s}</option>)}</select>
        <button className="rounded-lg bg-orange-700 text-white px-3 py-2 text-sm font-semibold" onClick={() => setShow('new')}>+ New Rental / Dispatch</button>
        <button className="rounded-lg border px-3 py-2 text-sm font-semibold" onClick={() => setShow('ret')}>Return Generator</button></div>
      {err && <p className="text-red-600 text-sm">{err}</p>}
      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200"><table className="w-full text-sm whitespace-nowrap">
        <thead className="text-left text-slate-500"><tr>{['Rental', 'Customer', 'Mobile', 'Generators', 'Dispatch', 'Expected', 'Days left', 'Status', 'Balance'].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{shown.map(r => { const s = status(r), b = money(r).balance; return (
          <tr key={r.id} className="border-t border-slate-100"><td className="px-3 py-2"><button className="text-blue-700 underline font-semibold" onClick={() => onOpen(r.id)}>{r.rental_no}</button></td>
            <td className="px-3 py-2">{r.customers.name}</td><td className="px-3 py-2">{r.customers.mobile}</td><td className="px-3 py-2">{r.rental_items.map(i => i.mg_no).join(', ')}</td>
            <td className="px-3 py-2">{dmy(r.dispatch_date)}</td><td className="px-3 py-2">{dmy(r.expected_return)}</td><td className="px-3 py-2">{isOpen(r) ? daysBetween(r.expected_return, today()) : '—'}</td>
            <td className={`px-3 py-2 ${COLOR[s]}`}>{s}</td><td className={`px-3 py-2 ${b > 0 ? 'text-red-700' : ''}`}>{inr(b)}</td></tr>) })}</tbody></table>
        {!shown.length && <p className="p-4 text-sm text-slate-500">No rentals found.</p>}</div>
      {show === 'new' && <RentalForm onClose={() => setShow('')} onCreated={id => { setShow(''); onOpen(id) }} />}
      {show === 'ret' && <ReturnModal onClose={() => setShow('')} onDone={() => { setShow(''); load() }} />}
    </div>)
}
