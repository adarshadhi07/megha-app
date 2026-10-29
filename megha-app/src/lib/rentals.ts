export type Pay = { amount: number | string; paid_on: string }
export type Item = { mg_no: string; rental_type: string; returned_on: string | null; generators: { kva: number } | null }
export type Rental = { id: string; rental_no: string; start_date: string; dispatch_date: string; expected_return: string; site: string; total_amount: number | string; remarks: string | null; rental_items: Item[]; payments: Pay[] }
export const today = () => new Date().toLocaleDateString('en-CA') // local date, YYYY-MM-DD
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5)
export const isOpen = (r: Rental) => r.rental_items.some(i => !i.returned_on)
export function status(r: Rental, t = today()) {
  if (!isOpen(r)) return 'Completed'
  const d = daysBetween(r.expected_return, t)
  return d < 0 ? 'Overdue' : d <= 7 ? 'Due Soon' : 'Active'
}
export function money(r: Rental) {
  const pays = [...r.payments].sort((a, b) => a.paid_on.localeCompare(b.paid_on))
  const paid = pays.reduce((s, p) => s + Number(p.amount), 0), advance = pays[0] ? Number(pays[0].amount) : 0
  return { paid, advance, additional: paid - advance, balance: Number(r.total_amount) - paid }
}
export const returnDate = (r: Rental) => (isOpen(r) ? null : r.rental_items.map(i => i.returned_on as string).sort().pop() ?? null)
export const duration = (r: Rental, t = today()) => daysBetween(returnDate(r) ?? t, r.dispatch_date)
export const newestFirst = (rs: Rental[]) => [...rs].sort((a, b) => b.dispatch_date.localeCompare(a.dispatch_date))
export const RENTAL_SELECT = '*, rental_items(mg_no, rental_type, returned_on, generators(kva)), payments(amount, paid_on)'
