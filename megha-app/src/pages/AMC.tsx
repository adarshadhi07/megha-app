import { useEffect, useMemo, useState } from 'react'
import { sb, dmy } from '../supabase'
import Modal, { inp, lbl } from '../components/Modal'
import { AmcRow } from '../components/AmcList'
import { DataTable, MetricCard, PageHeading, Spinner, StatusBadge, useToast } from '../components/ui'
import { daysBetween, today } from '../lib/rentals'

type Up = { amc_id: string; amc_no: string; customer_name: string; mobile: string; site: string | null; mg_no: string | null; next_visit: string }
type Visit = { id: string; visit_date: string; purpose: string | null; work_done: string | null; next_visit: string | null }
type Contract = { id: string; seq: number; start_date: string; expiry_date: string; total_visits: number; amc_visits: Visit[] }
type Full = { id: string; amc_no: string; site: string | null; kva: number | null; mg_no: string | null; remarks: string | null; customers: { id: string; name: string; mobile: string }; amc_contracts: Contract[] }
const cstat = (exp: string) => { const d = daysBetween(exp, today()); return d < 0 ? 'Expired' : d <= 30 ? 'Renewal Due' : 'Active' }
const TABS = [['register', 'Register'], ['renewals', 'Renewals'], ['visits', 'Upcoming Visits']] as const

function AmcForm({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const toast = useToast()
  const [f, setF] = useState({ mobile: '', name: '', site: '', kva: '', mg_no: '', start_date: today(), expiry_date: '', total_visits: '', remarks: '' })
  const [mgs, setMgs] = useState<string[]>([]), [known, setKnown] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const s = (k: string, v: string) => setF(x => ({ ...x, [k]: v }))
  const all = f.mobile.replace(/\D/g, ''), dg = all.slice(-10)
  useEffect(() => { sb.from('generators').select('mg_no').then(({ data }) => setMgs(((data as { mg_no: string }[]) ?? []).map(g => g.mg_no))) }, [])
  useEffect(() => {
    if (all.length < 10) { setKnown(false); return }
    sb.from('customers').select('name,site_address').eq('mobile_key', dg).is('merged_into', null).maybeSingle().then(({ data }) => {
      setKnown(!!data); if (data) setF(x => ({ ...x, name: data.name, site: x.site || data.site_address || '' })) })
  }, [dg, all.length])
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (all.length < 10) return setErr('Enter a valid 10-digit mobile number')
    if (f.expiry_date <= f.start_date) return setErr('Renewal / expiry date must be after the start date')
    setBusy(true)
    const { data, error } = await sb.rpc('create_amc', { p: f })
    setBusy(false); if (error) return setErr(error.message)
    toast.ok('AMC created'); onCreated(data as string)
  }
  return (
    <Modal title="New AMC" onClose={onClose}>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
        <label className={lbl}>Customer mobile*<input className={inp} type="tel" value={f.mobile} onChange={e => s('mobile', e.target.value)} required autoFocus /></label>
        <label className={lbl}>Customer name*<input className={inp} value={f.name} onChange={e => s('name', e.target.value)} required /></label>
        {all.length >= 10 && <p className={`sm:col-span-2 text-sm ${known ? 'text-ok' : 'text-muted'}`}>{known ? 'Existing customer found.' : 'New customer: will be created when you save.'}</p>}
        <label className={`sm:col-span-2 ${lbl}`}>Site location<input className={inp} value={f.site} onChange={e => s('site', e.target.value)} /></label>
        <label className={lbl}>Generator capacity (kVA)<input className={inp} type="number" min="1" step="any" value={f.kva} onChange={e => s('kva', e.target.value)} /></label>
        <label className={lbl}>MG No. (if applicable)<input className={inp} list="mgs" value={f.mg_no} onChange={e => s('mg_no', e.target.value)} /><datalist id="mgs">{mgs.map(m => <option key={m} value={m} />)}</datalist></label>
        <label className={lbl}>AMC start date*<input className={inp} type="date" value={f.start_date} onChange={e => s('start_date', e.target.value)} required /></label>
        <label className={lbl}>Renewal / expiry date*<input className={inp} type="date" value={f.expiry_date} onChange={e => s('expiry_date', e.target.value)} required /></label>
        <label className={lbl}>Total visits included*<input className={inp} type="number" min="0" value={f.total_visits} onChange={e => s('total_visits', e.target.value)} required /></label>
        <label className={`sm:col-span-2 ${lbl}`}>Remarks<textarea className={inp} value={f.remarks} onChange={e => s('remarks', e.target.value)} /></label>
        {err && <p className="sm:col-span-2 text-sm text-danger">{err}</p>}
        <div className="sm:col-span-2"><button disabled={busy} className="btn btn-primary">{busy ? 'Saving…' : 'Save AMC'}</button></div>
      </form>
    </Modal>)
}

function Detail({ id, onBack, onCustomer, onGen }: { id: string; onBack: () => void; onCustomer: (id: string) => void; onGen: (mg: string) => void }) {
  const toast = useToast()
  const [a, setA] = useState<Full | null>(null), [m, setM] = useState<'' | 'visit' | 'renew'>(''), [err, setErr] = useState('')
  const [v, setV] = useState({ d: today(), p: '', w: '', n: '', s: '', e: '', t: '' })
  const load = () => sb.from('amcs').select('*, customers(id,name,mobile), amc_contracts(id,seq,start_date,expiry_date,total_visits, amc_visits(id,visit_date,purpose,work_done,next_visit))').eq('id', id).single().then(({ data }) => setA(data as unknown as Full))
  useEffect(() => { load() }, [id])
  if (!a) return <Spinner />
  const cs = [...a.amc_contracts].sort((x, y) => x.seq - y.seq), cur = cs[cs.length - 1], done = cur.amc_visits.length, left = Math.max(0, cur.total_visits - done), st = cstat(cur.expiry_date)
  const all = cs.flatMap(c => c.amc_visits.map(x => ({ ...x, seq: c.seq }))).sort((x, y) => y.visit_date.localeCompare(x.visit_date))
  const set = (k: string, x: string) => setV(o => ({ ...o, [k]: x }))
  const finish = (msg: string) => { setM(''); load(); toast.ok(msg) }
  const saveVisit = async () => {
    setErr(''); if (v.n && v.n < v.d) return setErr('Next visit date cannot be before the visit date')
    const { error } = await sb.from('amc_visits').insert({ contract_id: cur.id, visit_date: v.d, purpose: v.p, work_done: v.w, next_visit: v.n || null })
    error ? setErr(error.message) : finish('Visit recorded')
  }
  const renew = async () => {
    setErr(''); if (!v.s || !v.e || v.e <= v.s) return setErr('Enter valid new contract dates')
    const { error } = await sb.rpc('renew_amc', { p_amc: id, p_start: v.s, p_expiry: v.e, p_total: +v.t || 0 })
    error ? setErr(error.message) : finish('AMC renewed')
  }
  const info: [string, React.ReactNode][] = [['Customer', <button className="link" onClick={() => onCustomer(a.customers.id)}>{a.customers.name}</button>], ['Mobile', a.customers.mobile], ['Site', a.site],
    ['Generator', <>{a.kva ? a.kva + ' kVA ' : ''}{a.mg_no && <button className="link" onClick={() => onGen(a.mg_no!)}>{a.mg_no}</button>}</>],
    ['Current period', `${dmy(cur.start_date)} to ${dmy(cur.expiry_date)}`], ['Visits included', cur.total_visits], ['Completed', done], ['Remaining', left], ['Remarks', a.remarks]]
  return (
    <div>
      <button className="link text-sm mb-2" onClick={onBack}>← All AMCs</button>
      <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-xl font-bold mr-2">{a.amc_no} <StatusBadge s={st} /></h2>
        <button className="btn btn-primary btn-sm" onClick={() => { setErr(''); setV(o => ({ ...o, d: today(), p: '', w: '', n: '' })); setM('visit') }}>+ Add Visit</button>
        <button className="btn btn-secondary btn-sm" onClick={() => { setErr(''); setV(o => ({ ...o, s: cur.expiry_date, e: '', t: String(cur.total_visits) })); setM('renew') }}>Renew</button></div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 panel p-3">{info.map(([k, x]) => <div key={k}><div className="flabel">{k}</div><div className="text-sm">{x || '—'}</div></div>)}</div>
      <h3 className="font-bold mt-5 mb-2">Service Visits</h3>
      <DataTable head={['Contract', 'Visit date', 'Purpose', 'Work carried out', 'Next visit']} empty={all.length ? undefined : 'No visits recorded yet.'}>
        {all.map(x => <tr key={x.id}><td className="px-3 py-2 mono">#{x.seq}</td><td className="px-3 py-2 mono">{dmy(x.visit_date)}</td><td className="px-3 py-2">{x.purpose}</td><td className="px-3 py-2 whitespace-normal">{x.work_done}</td><td className="px-3 py-2 mono">{dmy(x.next_visit)}</td></tr>)}
      </DataTable>
      <h3 className="font-bold mt-5 mb-2">Contract Periods</h3>
      <DataTable head={['#', 'Start', 'Expiry', 'Visits included', 'Visits done', 'Status']}>
        {cs.map(c => <tr key={c.id}><td className="px-3 py-2 mono">{c.seq}</td><td className="px-3 py-2 mono">{dmy(c.start_date)}</td><td className="px-3 py-2 mono">{dmy(c.expiry_date)}</td><td className="px-3 py-2 mono">{c.total_visits}</td><td className="px-3 py-2 mono">{c.amc_visits.length}</td>
          <td className="px-3 py-2">{c.id === cur.id ? <StatusBadge s={st} /> : <span className="badge badge-neutral">Past period</span>}</td></tr>)}
      </DataTable>
      {m === 'visit' && <Modal title="Add Visit" onClose={() => setM('')}><div className="space-y-3">
        {left === 0 && <p className="text-sm text-warn">All {cur.total_visits} included visits are already recorded for this period.</p>}
        <label className={lbl}>Visit date*<input className={inp} type="date" value={v.d} onChange={e => set('d', e.target.value)} /></label>
        <label className={lbl}>Purpose of visit<input className={inp} value={v.p} onChange={e => set('p', e.target.value)} /></label>
        <label className={lbl}>Work carried out / service remarks<textarea className={inp} value={v.w} onChange={e => set('w', e.target.value)} /></label>
        <label className={lbl}>Next visit date<input className={inp} type="date" value={v.n} onChange={e => set('n', e.target.value)} /></label>
        {err && <p className="text-sm text-danger">{err}</p>}<button className="btn btn-primary" onClick={saveVisit}>Save visit</button></div></Modal>}
      {m === 'renew' && <Modal title="Renew AMC" onClose={() => setM('')}><div className="space-y-3">
        <p className="text-xs text-muted">This adds a new contract period. Earlier periods and visits stay as they are.</p>
        <label className={lbl}>New start date*<input className={inp} type="date" value={v.s} onChange={e => set('s', e.target.value)} /></label>
        <label className={lbl}>New renewal / expiry date*<input className={inp} type="date" value={v.e} onChange={e => set('e', e.target.value)} /></label>
        <label className={lbl}>Total visits included*<input className={inp} type="number" min="0" value={v.t} onChange={e => set('t', e.target.value)} /></label>
        {err && <p className="text-sm text-danger">{err}</p>}<button className="btn btn-primary" onClick={renew}>Renew contract</button></div></Modal>}
    </div>)
}

export default function AMC({ openId, onOpen, onCustomer, onGen }: { openId: string | null; onOpen: (id: string | null) => void; onCustomer: (id: string) => void; onGen: (mg: string) => void }) {
  const [rows, setRows] = useState<AmcRow[]>([]), [up, setUp] = useState<Up[]>([]), [tab, setTab] = useState<(typeof TABS)[number][0]>('register'), [q, setQ] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState(''), [form, setForm] = useState(false)
  useEffect(() => {
    if (openId) return
    sb.from('amc_summary').select('*').then(({ data, error }) => error ? setErr(error.message) : setRows(data as AmcRow[]))
    sb.from('amc_upcoming').select('*').then(({ data }) => setUp(((data as Up[]) ?? []).sort((a, b) => a.next_visit.localeCompare(b.next_visit))))
  }, [openId])
  const ql = q.toLowerCase(), qd = q.replace(/\D/g, '')
  const match = (a: AmcRow) => !q || (a.amc_no + a.customer_name + (a.mg_no ?? '') + (a.site ?? '')).toLowerCase().includes(ql) || (qd.length >= 3 && a.mobile.replace(/\D/g, '').includes(qd))
  const reg = useMemo(() => rows.filter(a => match(a) && (!st || a.status === st)).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)), [rows, q, st])
  const ren = useMemo(() => rows.filter(a => a.status !== 'Active' && match(a)).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)), [rows, q])
  if (openId) return <Detail id={openId} onBack={() => onOpen(null)} onCustomer={onCustomer} onGen={onGen} />
  const T = (a: AmcRow) => <button className="link font-semibold" onClick={() => onOpen(a.id)}>{a.amc_no}</button>
  return (
    <div>
      <PageHeading title="AMC" subtitle="Maintenance contracts, service visits and renewals" actions={<button className="btn btn-primary" onClick={() => setForm(true)}>+ New AMC</button>} />
      {err && <p className="text-danger text-sm mb-2">{err}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 mb-4">
        <MetricCard label="Total AMCs" value={rows.length} /><MetricCard label="Active AMCs" tone="ok" value={rows.filter(a => a.status !== 'Expired').length} />
        <MetricCard label="Renewals due within 30 days" tone="warn" value={rows.filter(a => a.status === 'Renewal Due').length} /><MetricCard label="Expired AMCs" tone="danger" value={rows.filter(a => a.status === 'Expired').length} />
        <MetricCard label="Upcoming service visits" tone="info" value={up.length} />
      </div>
      <div className="filters flex flex-wrap gap-2 mb-3">
        {TABS.map(([k, l]) => <button key={k} className={`btn btn-sm ${tab === k ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(k)}>{l}</button>)}
        <input className={inp + ' sm:w-64'} placeholder="Search AMC no., customer, mobile or MG No." value={q} onChange={e => setQ(e.target.value)} />
        {tab === 'register' && <select className={inp + ' sm:w-40'} value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option>{['Active', 'Renewal Due', 'Expired'].map(s => <option key={s}>{s}</option>)}</select>}
      </div>
      {tab === 'register' && <DataTable head={['AMC', 'Customer', 'Contact', 'Site', 'kVA', 'MG No.', 'Start', 'Renewal', 'Visits', 'Done', 'Left', 'Status']} empty={reg.length ? undefined : 'No AMC contracts found.'}>
        {reg.map(a => <tr key={a.id}><td className="px-3 py-2">{T(a)}</td><td className="px-3 py-2">{a.customer_name}</td><td className="px-3 py-2 mono">{a.mobile}</td><td className="px-3 py-2">{a.site}</td><td className="px-3 py-2 mono">{a.kva}</td><td className="px-3 py-2">{a.mg_no}</td>
          <td className="px-3 py-2 mono">{dmy(a.start_date)}</td><td className="px-3 py-2 mono">{dmy(a.expiry_date)}</td><td className="px-3 py-2 mono">{a.total_visits}</td><td className="px-3 py-2 mono">{a.visits_done}</td><td className="px-3 py-2 mono">{a.visits_left}</td><td className="px-3 py-2"><StatusBadge s={a.status} /></td></tr>)}</DataTable>}
      {tab === 'renewals' && <DataTable head={['AMC', 'Customer', 'Contact', 'Renewal date', 'Days', 'Visits done', 'Remaining', 'Status']} empty={ren.length ? undefined : 'No renewals due within 30 days and no expired AMCs.'}>
        {ren.map(a => <tr key={a.id}><td className="px-3 py-2">{T(a)}</td><td className="px-3 py-2">{a.customer_name}</td><td className="px-3 py-2 mono">{a.mobile}</td><td className="px-3 py-2 mono">{dmy(a.expiry_date)}</td>
          <td className="px-3 py-2 mono">{daysBetween(a.expiry_date, today())}</td><td className="px-3 py-2 mono">{a.visits_done}</td><td className="px-3 py-2 mono">{a.visits_left}</td><td className="px-3 py-2"><StatusBadge s={a.status} /></td></tr>)}</DataTable>}
      {tab === 'visits' && <DataTable head={['Next visit', 'In days', 'AMC', 'Customer', 'Contact', 'Site', 'MG No.']} empty={up.length ? undefined : 'No upcoming service visits are planned.'}>
        {up.filter(u => !q || (u.amc_no + u.customer_name + (u.mg_no ?? '')).toLowerCase().includes(ql) || (qd.length >= 3 && u.mobile.replace(/\D/g, '').includes(qd))).map(u => {
          const d = daysBetween(u.next_visit, today()); return (
            <tr key={u.amc_id}><td className="px-3 py-2 mono">{dmy(u.next_visit)}</td><td className="px-3 py-2">{d < 0 ? <span className="badge badge-danger">{-d} days late</span> : <span className="mono">{d}</span>}</td>
              <td className="px-3 py-2"><button className="link font-semibold" onClick={() => onOpen(u.amc_id)}>{u.amc_no}</button></td><td className="px-3 py-2">{u.customer_name}</td><td className="px-3 py-2 mono">{u.mobile}</td><td className="px-3 py-2">{u.site}</td><td className="px-3 py-2">{u.mg_no}</td></tr>) })}</DataTable>}
      {form && <AmcForm onClose={() => setForm(false)} onCreated={id => { setForm(false); onOpen(id) }} />}
    </div>)
}
