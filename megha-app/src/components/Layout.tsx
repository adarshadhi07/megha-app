import { useEffect, useState, type ReactNode } from 'react'
import { dmy } from '../supabase'

const ICONS = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  truck: 'M1 3h13v13H1zM14 8h4l3 3v5h-7zM5.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  wrench: 'M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.5 2.5-2.2-.6-.6-2.2z', chart: 'M3 3v18h18M7 15v3M12 10v8M17 6v12' }
export type NavItem = { id: string; label: string; icon: keyof typeof ICONS; soon?: boolean }
const Icon = ({ n }: { n: keyof typeof ICONS }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>

export default function Layout({ nav, active, onNav, title, user, onLogout, children }: { nav: NavItem[]; active: string; onNav: (id: string) => void; title: string; user: { name: string; role: string }; onLogout: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false), [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  // Mobile drawer: Escape closes it, it closes if the window grows to desktop size, and the page behind cannot scroll while it is open.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const mq = window.matchMedia('(min-width: 1024px)'), onMq = () => { if (mq.matches) setOpen(false) }
    document.addEventListener('keydown', onKey); mq.addEventListener('change', onMq)
    const html = document.documentElement.style.overflow, body = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); mq.removeEventListener('change', onMq); document.documentElement.style.overflow = html; document.body.style.overflow = body }
  }, [open])
  const side = (
    <div className="flex flex-col h-full p-3">
      <div className="flabel px-3 py-3">Navigation</div>
      <nav className="space-y-1">{nav.map(n => (
        <button key={n.id} disabled={n.soon} onClick={() => { onNav(n.id); setOpen(false) }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 max-lg:min-h-[44px] rounded-lg text-sm text-left transition-colors ${active === n.id ? 'bg-cyan text-[#032321] font-semibold' : n.soon ? 'text-muted/50 cursor-not-allowed' : 'text-text hover:bg-white/5'}`}>
          <Icon n={n.icon} /><span className="flex-1">{n.label}</span>{n.soon && <span className="mono text-[10px] uppercase tracking-wider">Soon</span>}
        </button>))}</nav>
      <div className="mt-auto border-t border-line pt-3 px-3 space-y-2">
        <div className="flabel">Signed in</div><div className="text-sm font-semibold">{user.name}</div>
        <div className="mono text-xs text-muted uppercase">{user.role}</div>
        <button className="btn btn-secondary btn-sm w-full justify-center" onClick={onLogout}>Logout</button>
      </div>
    </div>)
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 h-14 flex items-center gap-3 px-4 bg-side border-b-2 border-[#5b5a1f]">
        <button className="lg:hidden grid place-items-center h-11 w-11 -ml-2 text-cyan text-2xl" onClick={() => setOpen(true)} aria-label="Menu" aria-expanded={open}>☰</button>
        <div className="flex items-center gap-2"><span className="grid place-items-center h-8 w-8 rounded-lg bg-cyan text-[#032321]"><Icon n="bolt" /></span>
          <div><div className="font-bold leading-4">MEGHA <span className="text-cyan">GENERATORS</span></div><div className="mono text-[10px] tracking-[.18em] text-muted uppercase hidden sm:block">Rental &amp; AMC Management</div></div></div>
        <span className="mono text-xs uppercase tracking-wider text-muted border-l border-line pl-3 ml-1 hidden md:block">{title}</span>
        <div className="ml-auto flex items-center gap-4 text-xs">
          <span className="flex items-center gap-2 text-cyan mono uppercase"><span className="h-2 w-2 rounded-full bg-cyan" />Online</span>
          <span className="mono text-muted hidden sm:block">{dmy(now.toLocaleDateString('en-CA'))} {now.toLocaleTimeString('en-GB')}</span>
        </div>
      </header>
      <div className="flex">
        <aside className="hidden lg:block w-60 shrink-0 bg-side border-r border-line sticky top-14 h-[calc(100vh-3.5rem)]">{side}</aside>
        {open && (
          <div className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Navigation">
            {/* The backdrop is a plain dark layer (no blur) and sits UNDER the drawer, so the menu stays sharp and tappable. */}
            <div className="drawer-back absolute inset-0" onClick={() => setOpen(false)} />
            <aside className="drawer absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-side border-r border-line overflow-y-auto overscroll-contain">{side}</aside>
          </div>)}
        <main className="flex-1 min-w-0 p-4 md:p-6">{children}</main>
      </div>
    </div>)
}
