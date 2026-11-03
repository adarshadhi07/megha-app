// Report definitions. Every report reads real saved data from Supabase. Add a new report by adding one entry to DEFS.
import { sb } from '../supabase'
import { daysBetween, today } from './rentals'
import type { Col, Row } from './sheet'

export type Range = { from: string; to: string }
export type Def = { id: string; title: string; desc: string; cols: Col[]; dateKey?: string; needsRange?: boolean; load: (r: Range) => Promise<Row[]> }
const num = (v: unknown) => Number(v) || 0
const byMg = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
const due = (exp: string) => { const d = daysBetween(exp, today()); return d < 0 ? 'Overdue' : d === 0 ? 'Due Today' : d <= 7 ? 'Due Soon' : 'Active' }

// Supabase returns at most 1000 rows per request, so read page by page.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function all(make: () => any): Promise<any[]> {
  const out: unknown[] = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await make().range(i, i + 999)
    if (error) throw new Error(error.message)
    out.push(...data); if (data.length < 1000) break
  }
  return out
}
const rentals = () => all(() => sb.from('rentals').select('id,rental_no,start_date,dispatch_date,expected_return,site,total_amount,customers(name,mobile),rental_items(mg_no,returned_on,generators(kva)),payments(amount,paid_on,mode)').order('dispatch_date', { ascending: false }))
const amcs = () => all(() => sb.from('amc_summary').select('*').order('amc_no'))

// One row per generator per rental, with the rental's money figures.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const itemRows = (rs: any[]): Row[] => rs.flatMap(r => {
  const pays = [...r.payments].sort((a, b) => a.paid_on.localeCompare(b.paid_on)), paid = pays.reduce((s, p) => s + num(p.amount), 0), adv = pays[0] ? num(pays[0].amount) : 0
  return r.rental_items.map((i: { mg_no: string; returned_on: string | null; generators: { kva: number } | null }) => ({
    rental: r.rental_no, customer: r.customers.name, mobile: r.customers.mobile, mg: i.mg_no, kva: i.generators?.kva ?? null, start: r.start_date, disp: r.dispatch_date, exp: r.expected_return, ret: i.returned_on,
    site: r.site, days: daysBetween(i.returned_on ?? today(), r.dispatch_date), left: daysBetween(r.expected_return, today()), total: num(r.total_amount), adv, add: paid - adv, bal: num(r.total_amount) - paid,
    status: i.returned_on ? 'Completed' : due(r.expected_return), open: !i.returned_on }))
})

const C = (key: string, label: string, kind: Col['kind'] = 'text', sum = false): Col => ({ key, label, kind, sum })
export const DEFS: Def[] = [
  { id: 'inventory', title: 'Generator Inventory', desc: 'Where every generator is and its current status.',
    cols: [C('mg', 'MG No'), C('kva', 'Capacity (KVA)', 'num'), C('brand', 'Brand'), C('model', 'Model'), C('loc', 'Current Location'), C('status', 'Status', 'status')],
    load: async () => (await all(() => sb.from('generators').select('*'))).sort((a, b) => byMg(a.mg_no, b.mg_no)).map(g => ({ mg: g.mg_no, kva: g.kva, brand: g.brand, model: g.model, loc: g.location, status: g.status })) },
  { id: 'current', title: 'Current Rentals', desc: 'Every generator currently out with a customer. Advance and balance are for the whole rental.',
    cols: [C('customer', 'Customer'), C('mobile', 'Contact'), C('rental', 'Rental'), C('mg', 'MG No.'), C('kva', 'kVA', 'num'), C('site', 'Site'), C('disp', 'Dispatch', 'date'), C('exp', 'Expected Return', 'date'), C('days', 'Days Out', 'num'), C('adv', 'Advance', 'money'), C('bal', 'Outstanding', 'money'), C('status', 'Status', 'status')],
    dateKey: 'disp', load: async () => itemRows(await rentals()).filter(r => r.open) },
  { id: 'customer', title: 'Customer Rental History', desc: 'All rentals. Type a contact number or customer name in the search box.',
    cols: [C('rental', 'Rental'), C('customer', 'Customer'), C('mobile', 'Contact'), C('mg', 'MG No.'), C('kva', 'kVA', 'num'), C('start', 'Start', 'date'), C('disp', 'Dispatch', 'date'), C('ret', 'Return', 'date'), C('days', 'Days', 'num'), C('site', 'Site'), C('total', 'Total', 'money'), C('adv', 'Advance', 'money'), C('add', 'Additional', 'money'), C('bal', 'Balance', 'money'), C('status', 'Status', 'status')],
    dateKey: 'disp', load: async () => itemRows(await rentals()) },
  { id: 'generator', title: 'Generator Rental History', desc: 'Every customer who rented each generator. Type an MG No. in the search box.',
    cols: [C('mg', 'MG No.'), C('kva', 'kVA', 'num'), C('customer', 'Customer'), C('mobile', 'Contact'), C('rental', 'Rental'), C('disp', 'Dispatch', 'date'), C('ret', 'Return', 'date'), C('days', 'Days', 'num'), C('site', 'Site'), C('status', 'Status', 'status')],
    dateKey: 'disp', load: async () => itemRows(await rentals()).sort((a, b) => byMg(String(a.mg), String(b.mg)) || String(b.disp).localeCompare(String(a.disp))) },
  { id: 'due', title: 'Due and Overdue Rentals', desc: 'Overdue, due today and due within 7 days, with contact details for follow-up.',
    cols: [C('customer', 'Customer'), C('mobile', 'Contact'), C('mg', 'MG No.'), C('kva', 'kVA', 'num'), C('site', 'Site'), C('rental', 'Rental'), C('exp', 'Expected Return', 'date'), C('left', 'Days Left (− = overdue)', 'num'), C('status', 'Status', 'status')],
    load: async () => itemRows(await rentals()).filter(r => r.open && Number(r.left) <= 7).sort((a, b) => Number(a.left) - Number(b.left)) },
  { id: 'payments', title: 'Payments', desc: 'Payments received in the selected date range. Outstanding is the balance of that rental.',
    cols: [C('date', 'Payment Date', 'date'), C('customer', 'Customer'), C('mobile', 'Contact'), C('rental', 'Rental'), C('mgs', 'MG No.'), C('mode', 'Mode'), C('amount', 'Amount Received', 'money', true), C('bal', 'Outstanding', 'money')],
    dateKey: 'date', load: async () => (await rentals()).flatMap(r => {
      const paid = r.payments.reduce((s: number, p: { amount: number }) => s + num(p.amount), 0)
      return r.payments.map((p: { paid_on: string; mode: string; amount: number }) => ({ date: p.paid_on, customer: r.customers.name, mobile: r.customers.mobile, rental: r.rental_no, mgs: r.rental_items.map((i: { mg_no: string }) => i.mg_no).join(', '), mode: p.mode, amount: num(p.amount), bal: num(r.total_amount) - paid })) }).sort((a, b) => String(b.date).localeCompare(String(a.date))) },
  { id: 'amc', title: 'AMC Contracts', desc: 'All AMC contracts with their current period and visit counts.',
    cols: [C('amc', 'AMC'), C('customer', 'Customer'), C('mobile', 'Contact'), C('site', 'Site'), C('kva', 'kVA', 'num'), C('mg', 'MG No.'), C('start', 'Start', 'date'), C('exp', 'Renewal', 'date'), C('total', 'Visits Included', 'num'), C('done', 'Completed', 'num'), C('left', 'Remaining', 'num'), C('status', 'Status', 'status')],
    dateKey: 'start', load: async () => (await amcs()).map(a => ({ amc: a.amc_no, customer: a.customer_name, mobile: a.mobile, site: a.site, kva: a.kva, mg: a.mg_no, start: a.start_date, exp: a.expiry_date, total: a.total_visits, done: a.visits_done, left: a.visits_left, status: a.status })) },
  { id: 'visits', title: 'AMC Service Visits', desc: 'Service visits in the selected date range.',
    cols: [C('customer', 'Customer'), C('mobile', 'Contact'), C('mg', 'MG No.'), C('amc', 'AMC'), C('date', 'Visit Date', 'date'), C('purpose', 'Purpose'), C('work', 'Work Carried Out'), C('next', 'Next Visit', 'date')],
    dateKey: 'date', load: async () => (await all(() => sb.from('amc_visits').select('visit_date,purpose,work_done,next_visit,amc_contracts(amcs(amc_no,mg_no,customers(name,mobile)))').order('visit_date', { ascending: false }))).map(v => { const a = v.amc_contracts.amcs; return { customer: a.customers.name, mobile: a.customers.mobile, mg: a.mg_no, amc: a.amc_no, date: v.visit_date, purpose: v.purpose, work: v.work_done, next: v.next_visit } }) },
  { id: 'renewals', title: 'AMC Renewals', desc: 'AMCs expiring within 30 days and AMCs that have already expired.',
    cols: [C('amc', 'AMC'), C('customer', 'Customer'), C('mobile', 'Contact'), C('site', 'Site'), C('mg', 'MG No.'), C('exp', 'Renewal Date', 'date'), C('days', 'Days (− = expired)', 'num'), C('done', 'Visits Done', 'num'), C('left', 'Remaining', 'num'), C('status', 'Status', 'status')],
    load: async () => (await amcs()).filter(a => a.status !== 'Active').sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)).map(a => ({ amc: a.amc_no, customer: a.customer_name, mobile: a.mobile, site: a.site, mg: a.mg_no, exp: a.expiry_date, days: daysBetween(a.expiry_date, today()), done: a.visits_done, left: a.visits_left, status: a.status })) },
  { id: 'utilisation', title: 'Generator Utilisation', desc: 'Days each generator was out with customers in the selected period, from recorded dispatch and return dates.', needsRange: true,
    cols: [C('mg', 'MG No.'), C('kva', 'kVA', 'num'), C('type', 'Type'), C('rentals', 'Rentals in Period', 'num'), C('days', 'Days Rented', 'num'), C('span', 'Days in Period', 'num'), C('pct', 'Utilisation', 'pct'), C('status', 'Current Status', 'status')],
    load: async ({ from, to }) => {
      const [gs, its] = await Promise.all([all(() => sb.from('generators').select('mg_no,kva,gen_type,status')), all(() => sb.from('rental_items').select('mg_no,returned_on,rentals(dispatch_date)'))])
      const span = Math.max(1, daysBetween(to, from) + 1)
      return gs.sort((a, b) => byMg(a.mg_no, b.mg_no)).map(g => {
        let days = 0, n = 0
        for (const i of its.filter(x => x.mg_no === g.mg_no)) {
          const s = i.rentals.dispatch_date, e = i.returned_on ?? today(), lo = s > from ? s : from, hi = e < to ? e : to, ov = Math.max(0, daysBetween(hi, lo) + 1)
          if (ov > 0) { days += ov; n++ } }
        return { mg: g.mg_no, kva: g.kva, type: g.gen_type, rentals: n, days, span, pct: Math.round((days / span) * 1000) / 10, status: g.status } }) } },
]
