// Shared UI kit. Every page (including future AMC and Reports pages) should use these.
import { createContext, useContext, useState, type ReactNode } from 'react'

const TONE: Record<string, string> = {
  'Available in Warehouse': 'ok', Active: 'ok', Reserved: 'warn', 'In Transit': 'warn', 'Due Soon': 'warn', 'Due Today': 'warn', 'Renewal Due': 'warn',
  Overdue: 'danger', Expired: 'danger', 'Under Maintenance': 'danger', 'With Customer': 'info', Completed: 'neutral' }
export function StatusBadge({ s }: { s: string }) { return <span className={`badge badge-${TONE[s] ?? 'neutral'}`}>{s}</span> }

export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4 pb-3 border-b border-line">
      <div><h2 className="text-2xl font-bold">{title}</h2>{subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>)
}

const VAL = { default: 'text-text', ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', info: 'text-info' }
export function MetricCard({ label, value, tone = 'default', hint }: { label: string; value: ReactNode; tone?: keyof typeof VAL; hint?: string }) {
  return (
    <div className="panel p-4">
      <div className="flabel">{label}</div>
      <div className={`mono text-2xl sm:text-3xl font-semibold mt-2 ${VAL[tone]}`}>{value}</div>
      {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
    </div>)
}

export function DataTable({ head, children, empty }: { head: string[]; children: ReactNode; empty?: string }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap"><thead><tr>{head.map(h => <th key={h} className="px-3 py-2.5 text-left">{h}</th>)}</tr></thead><tbody>{children}</tbody></table>
      {empty && <EmptyState text={empty} />}
    </div>)
}
export const EmptyState = ({ text }: { text: string }) => <p className="p-6 text-sm text-muted text-center">{text}</p>
export const Spinner = ({ text = 'Loading…' }: { text?: string }) => <p className="p-6 text-sm text-muted flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full border-2 border-cyan border-t-transparent animate-spin" />{text}</p>
export const Field = ({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) => <label className={`flabel ${className}`}>{label}{children}</label>

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel }: { title: string; message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="modal-back p-4 z-40 grid place-items-center"><div className="modal-box p-5 max-w-sm w-full">
      <h3 className="font-bold mb-2">{title}</h3><p className="text-sm text-muted mb-4">{message}</p>
      <div className="flex gap-2"><button className="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button><button className="btn btn-secondary" onClick={onCancel}>Cancel</button></div>
    </div></div>)
}

type Toast = { id: number; kind: 'ok' | 'err'; msg: string }
const Ctx = createContext<{ ok: (m: string) => void; err: (m: string) => void }>({ ok: () => {}, err: () => {} })
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [ts, setTs] = useState<Toast[]>([])
  const push = (kind: Toast['kind'], msg: string) => { const id = Date.now() + Math.random(); setTs(x => [...x, { id, kind, msg }]); setTimeout(() => setTs(x => x.filter(t => t.id !== id)), 4500) }
  return (
    <Ctx.Provider value={{ ok: m => push('ok', m), err: m => push('err', m) }}>
      {children}
      <div className="fixed bottom-4 left-4 right-4 z-50 space-y-2 sm:left-auto sm:max-w-sm">{ts.map(t => (
        <div key={t.id} className={`panel px-4 py-3 text-sm border-l-4 ${t.kind === 'ok' ? 'border-l-ok' : 'border-l-danger'}`}>{t.msg}</div>))}</div>
    </Ctx.Provider>)
}
