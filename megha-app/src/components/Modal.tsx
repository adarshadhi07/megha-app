import type { ReactNode } from 'react'
export const inp = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'
export const lbl = 'text-xs text-slate-500'
export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 bg-black/40 overflow-auto p-4 z-30">
      <div className={`bg-white rounded-2xl p-5 mx-auto ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="flex justify-between mb-3"><h3 className="font-bold">{title}</h3><button className="text-slate-500" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>)
}
