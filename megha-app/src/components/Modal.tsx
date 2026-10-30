import type { ReactNode } from 'react'
export const inp = 'field'
export const lbl = 'flabel'
export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back overflow-auto p-4 z-30">
      <div className={`modal-box p-5 mx-auto ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-lg">{title}</h3><button className="text-muted hover:text-text p-2 -m-2" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>)
}
