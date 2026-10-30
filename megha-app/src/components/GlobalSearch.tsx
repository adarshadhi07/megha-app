import { useEffect, useState } from 'react'
import { sb } from '../supabase'
export type Hit = { kind: 'customer' | 'generator' | 'rental' | 'amc'; id: string; label: string; sub: string }
export default function GlobalSearch({ onPick }: { onPick: (h: Hit) => void }) {
  const [q, setQ] = useState(''), [hits, setHits] = useState<Hit[]>([])
  useEffect(() => {
    const t = q.replace(/[,()%*]/g, '').trim()
    if (t.length < 2) { setHits([]); return }
    const h = setTimeout(async () => {
      const dg = t.replace(/\D/g, '')
      const cf = dg.length >= 4 ? `mobile_key.ilike.%${dg}%,name.ilike.%${t}%` : `name.ilike.%${t}%`
      const [c, g, rn, am] = await Promise.all([
        sb.from('customers').select('id,name,mobile').is('merged_into', null).or(cf).limit(6),
        sb.from('generators').select('mg_no,kva,status').ilike('mg_no', `%${t}%`).limit(4),
        sb.from('rentals').select('id,rental_no,customers(name)').ilike('rental_no', `%${t}%`).limit(4),
        sb.from('amcs').select('id,amc_no,customers(name)').ilike('amc_no', `%${t}%`).limit(4)])
      setHits([
        ...((am.data as unknown as { id: string; amc_no: string; customers: { name: string } }[]) ?? []).map(x => ({ kind: 'amc' as const, id: x.id, label: x.amc_no, sub: x.customers.name })),
        ...((rn.data as unknown as { id: string; rental_no: string; customers: { name: string } }[]) ?? []).map(x => ({ kind: 'rental' as const, id: x.id, label: x.rental_no, sub: x.customers.name })),
        ...(c.data ?? []).map(x => ({ kind: 'customer' as const, id: x.id, label: x.name, sub: x.mobile })),
        ...(g.data ?? []).map(x => ({ kind: 'generator' as const, id: x.mg_no, label: x.mg_no, sub: `${x.kva} kVA · ${x.status}` }))])
    }, 250)
    return () => clearTimeout(h)
  }, [q])
  return (
    <div className="relative mb-4 max-w-xl no-print">
      <input className="w-full field" placeholder="Search mobile number, customer name or MG No." value={q} onChange={e => setQ(e.target.value)} />
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full bg-card rounded-lg border border-line shadow max-h-80 overflow-auto">
          {hits.map(h => (
            <li key={h.kind + h.id}><button className="w-full text-left px-3 py-2 text-sm hover:bg-card/5" onClick={() => { setQ(''); setHits([]); onPick(h) }}>
              <span className="text-xs text-muted mr-2">{h.kind === 'customer' ? 'Customer' : h.kind === 'rental' ? 'Rental' : h.kind === 'amc' ? 'AMC' : 'Generator'}</span><b>{h.label}</b> <span className="text-muted">{h.sub}</span></button></li>))}
        </ul>)}
    </div>)
}
