import { useEffect, useMemo, useState } from 'react'
import { dmy, inr } from '../supabase'
import { DEFS } from '../lib/reports'
import { exportCsv, exportExcel } from '../lib/export'
import type { Col, Row } from '../lib/sheet'
import { today } from '../lib/rentals'
import { EmptyState, PageHeading, Spinner, StatusBadge, useToast } from '../components/ui'
import { inp } from '../components/Modal'

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
const cell = (c: Col, v: unknown) => v === null || v === undefined || v === '' ? '—' : c.kind === 'date' ? dmy(String(v)) : c.kind === 'money' ? inr(v as number) : c.kind === 'pct' ? `${v}%` : c.kind === 'status' ? <StatusBadge s={String(v)} /> : String(v)
const mono = (c: Col) => c.kind === 'date' || c.kind === 'money' || c.kind === 'num' || c.kind === 'pct'

export default function Reports() {
  const toast = useToast()
  const [id, setId] = useState(DEFS[0].id), def = DEFS.find(d => d.id === id)!
  const [range, setRange] = useState({ from: '', to: '' }), [q, setQ] = useState(''), [kva, setKva] = useState(''), [st, setSt] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState(''), [sort, setSort] = useState<{ k: string; d: 1 | -1 } | null>(null)
  const pick = (x: string) => {
    const d = DEFS.find(r => r.id === x)!
    setId(x); setQ(''); setKva(''); setSt(''); setSort(null); setRows(null); setErr('')
    setRange(d.needsRange ? { from: addDays(today(), -29), to: today() } : { from: '', to: '' })
  }
  const key = def.needsRange ? range.from + range.to : ''
  useEffect(() => {
    let live = true; setRows(null); setErr('')
    if (def.needsRange && (!range.from || !range.to || range.to < range.from)) { setRows([]); return }
    def.load(range).then(r => live && setRows(r)).catch(e => live && setErr(e.message))
    return () => { live = false }
  }, [id, key])

  const stKey = def.cols.find(c => c.kind === 'status')?.key, hasKva = def.cols.some(c => c.key === 'kva')
  const shown = useMemo(() => {
    let r = rows ?? []
    if (def.dateKey && (range.from || range.to)) r = r.filter(x => { const d = x[def.dateKey!] as string | null; return !!d && (!range.from || d >= range.from) && (!range.to || d <= range.to) })
    const ql = q.trim().toLowerCase(), qd = q.replace(/\D/g, '')
    if (ql) r = r.filter(x => { const hay = def.cols.filter(c => c.kind === 'text' || c.kind === 'status').map(c => String(x[c.key] ?? '')).join(' ').toLowerCase(); return hay.includes(ql) || (qd.length >= 3 && hay.replace(/\D/g, '').includes(qd)) })
    if (kva) r = r.filter(x => String(x.kva) === kva)
    if (st && stKey) r = r.filter(x => x[stKey] === st)
    if (sort) r = [...r].sort((a, b) => { const x = a[sort.k], y = b[sort.k]; if (x === y) return 0; if (x === null || x === '') return 1; if (y === null || y === '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sort.d })
    return r
  }, [rows, q, kva, st, sort, range.from, range.to, id])
  const kvas = useMemo(() => [...new Set((rows ?? []).map(r => r.kva).filter(v => v !== null && v !== undefined))].sort((a, b) => Number(a) - Number(b)), [rows])
  const stats = useMemo(() => [...new Set((rows ?? []).map(r => (stKey ? r[stKey] : null)).filter(Boolean))] as string[], [rows])
  const sums = def.cols.filter(c => c.sum)
  const name = `Megha_${def.title.replace(/\W+/g, '_')}_${today()}`
  const run = (f: () => unknown) => { try { Promise.resolve(f()).catch(e => toast.err(String(e))) } catch (e) { toast.err(String(e)) } }
  const filt = [range.from && `from ${dmy(range.from)}`, range.to && `to ${dmy(range.to)}`, q && `search “${q}”`, kva && `${kva} kVA`, st && st].filter(Boolean).join(', ')

  return (
    <div className="print-area">
      <div className="no-print"><PageHeading title="Reports" subtitle="Live from your saved records. Filter, sort, export or print." /></div>
      <div className="no-print flex gap-2 mb-3 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">{DEFS.map(d => <button key={d.id} className={`btn btn-sm shrink-0 whitespace-nowrap ${d.id === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => pick(d.id)}>{d.title}</button>)}</div>
      <h3 className="font-bold text-lg">{def.title}</h3><p className="text-sm text-muted mb-3">{def.desc}</p>
      <div className="print-only mb-3 text-sm">Megha Generators · {filt || 'All records'} · Generated {dmy(today())}</div>
      <div className="no-print filters flex flex-wrap items-end gap-2 mb-3">
        {(def.dateKey || def.needsRange) && <>
          <label className="flabel">From<input className={inp + ' sm:w-40'} type="date" value={range.from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))} /></label>
          <label className="flabel">To<input className={inp + ' sm:w-40'} type="date" value={range.to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))} /></label></>}
        <label className="flabel max-sm:basis-full">Search<input className={inp + ' sm:w-64'} placeholder="Customer, mobile number, MG No.…" value={q} onChange={e => setQ(e.target.value)} /></label>
        {hasKva && <label className="flabel">Capacity<select className={inp + ' sm:w-32'} value={kva} onChange={e => setKva(e.target.value)}><option value="">All kVA</option>{kvas.map(k => <option key={String(k)}>{String(k)}</option>)}</select></label>}
        {stKey && <label className="flabel">Status<select className={inp + ' sm:w-44'} value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option>{stats.map(s => <option key={s}>{s}</option>)}</select></label>}
        {(range.from || range.to || q || kva || st) && !def.needsRange && <button className="btn btn-secondary btn-sm" onClick={() => { setRange({ from: '', to: '' }); setQ(''); setKva(''); setSt('') }}>Clear filters</button>}
        <div className="ml-auto flex w-full flex-wrap gap-2 sm:w-auto">
          <button className="btn btn-primary flex-1 justify-center whitespace-nowrap sm:flex-none" disabled={!shown.length} onClick={() => run(async () => { await exportExcel(name, def.cols, shown); toast.ok('Excel file downloaded') })}>Export Excel</button>
          <button className="btn btn-secondary flex-1 justify-center whitespace-nowrap sm:flex-none" disabled={!shown.length} onClick={() => run(() => { exportCsv(name, def.cols, shown); toast.ok('CSV file downloaded') })}>Export CSV</button>
          <button className="btn btn-secondary flex-1 justify-center whitespace-nowrap sm:flex-none" onClick={() => window.print()}>Print</button></div>
      </div>
      {err && <p className="text-danger text-sm mb-2">{err}</p>}
      {rows === null && !err ? <Spinner text="Loading report…" /> : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead><tr>{def.cols.map(c => <th key={c.key} className="px-3 py-2.5 text-left cursor-pointer select-none" onClick={() => setSort(s => ({ k: c.key, d: s?.k === c.key && s.d === 1 ? -1 : 1 }))}>{c.label}{sort?.k === c.key ? (sort.d === 1 ? ' ▲' : ' ▼') : ''}</th>)}</tr></thead>
            <tbody>{shown.map((r, i) => <tr key={i}>{def.cols.map(c => <td key={c.key} className={`px-3 py-2 ${mono(c) ? 'mono' : ''}`}>{cell(c, r[c.key])}</td>)}</tr>)}</tbody>
            {sums.length > 0 && shown.length > 0 && <tfoot><tr className="font-semibold">{def.cols.map((c, i) => <td key={c.key} className="px-3 py-2 mono border-t border-line">{c.sum ? inr(shown.reduce((s, r) => s + Number(r[c.key] || 0), 0)) : i === 0 ? 'Total' : ''}</td>)}</tr></tfoot>}
          </table>
          {!shown.length && <EmptyState text={def.needsRange && (!range.from || !range.to || range.to < range.from) ? 'Choose a valid From and To date.' : 'No records match these filters.'} />}
        </div>)}
      <p className="text-xs text-muted mt-2">{shown.length} row(s){rows && shown.length !== rows.length ? ` of ${rows.length}` : ''}</p>
    </div>)
}
