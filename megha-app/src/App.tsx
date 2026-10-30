import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { sb } from './supabase'
import Dashboard from './pages/Dashboard'
import Generators from './pages/Generators'
import Customers from './pages/Customers'
import Rentals from './pages/Rentals'
import AMC from './pages/AMC'
import Reports from './pages/Reports'
import GlobalSearch from './components/GlobalSearch'
import Layout, { type NavItem } from './components/Layout'
import { Spinner, ToastProvider } from './components/ui'

type Profile = { name: string; role: 'owner' | 'staff'; can_reports: boolean; active: boolean }
// Add a page: build it, give it an id here, flip `soon` off, and render it below. AMC and Reports plug in the same way.
const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' }, { id: 'generators', label: 'Generators', icon: 'bolt' },
  { id: 'customers', label: 'Customers', icon: 'users' }, { id: 'rentals', label: 'Rentals', icon: 'truck' },
  { id: 'amc', label: 'AMC', icon: 'wrench' }, { id: 'reports', label: 'Reports', icon: 'chart' }]
type Page = 'dashboard' | 'generators' | 'customers' | 'rentals' | 'amc' | 'reports'

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw })
    if (error) setErr('Wrong email or password'); setBusy(false)
  }
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={go} className="panel w-full max-w-sm p-6 space-y-4 border-t-2 border-t-cyan">
        <div><h1 className="text-xl font-bold">MEGHA <span className="text-cyan">GENERATORS</span></h1><p className="mono text-[10px] tracking-[.18em] text-muted uppercase mt-1">Rental &amp; AMC Management</p></div>
        <label className="flabel">Email<input className="field" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required /></label>
        <label className="flabel">Password<input className="field" type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" required /></label>
        {err && <p className="text-sm text-danger">{err}</p>}
        <button disabled={busy} className="btn btn-primary w-full justify-center">{busy ? 'Signing in…' : 'Log in'}</button>
      </form>
    </div>)
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null), [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null), [page, setPage] = useState<Page>('dashboard')
  const [custId, setCustId] = useState<string | null>(null), [genId, setGenId] = useState<string | null>(null), [rentalId, setRentalId] = useState<string | null>(null), [amcId, setAmcId] = useState<string | null>(null)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    setProfile(null)
    if (session) sb.from('profiles').select('name,role,can_reports,active').eq('id', session.user.id).maybeSingle().then(({ data }) => setProfile(data as Profile | null))
  }, [session])
  const nav = (p: Page, o: { c?: string; g?: string; r?: string; a?: string } = {}) => { setPage(p); setCustId(o.c ?? null); setGenId(o.g ?? null); setRentalId(o.r ?? null); setAmcId(o.a ?? null) }
  if (!ready) return <Spinner />
  if (!session) return <Login />
  if (!profile) return <div className="p-6"><Spinner text="Loading your account…" /><button className="link text-sm" onClick={() => sb.auth.signOut()}>Log out</button></div>
  if (!profile.active) return <div className="p-6 text-sm">This login is switched off. Please contact the owner. <button className="link" onClick={() => sb.auth.signOut()}>Log out</button></div>
  return (
    <ToastProvider>
      <Layout nav={NAV.filter(n => n.id !== 'reports' || profile.role === 'owner' || profile.can_reports)} active={page} onNav={id => nav(id as Page)} title={NAV.find(n => n.id === page)?.label ?? ''} user={profile} onLogout={() => sb.auth.signOut()}>
        <GlobalSearch onPick={h => h.kind === 'customer' ? nav('customers', { c: h.id }) : h.kind === 'generator' ? nav('generators', { g: h.id }) : h.kind === 'amc' ? nav('amc', { a: h.id }) : nav('rentals', { r: h.id })} />
        {page === 'dashboard' ? <Dashboard onCustomer={c => nav('customers', { c })} onGen={g => nav('generators', { g })} onRental={r => nav('rentals', { r })} onAmc={a => nav('amc', { a })} />
          : page === 'generators' ? <Generators openId={genId} onOpen={setGenId} onRental={r => nav('rentals', { r })} onCustomer={c => nav('customers', { c })} onAmc={a => nav('amc', { a })} />
          : page === 'customers' ? <Customers role={profile.role} openId={custId} onOpen={setCustId} onOpenRental={r => nav('rentals', { r })} onOpenAmc={a => nav('amc', { a })} />
          : page === 'amc' ? <AMC openId={amcId} onOpen={setAmcId} onCustomer={c => nav('customers', { c })} onGen={g => nav('generators', { g })} />
          : page === 'reports' ? <Reports />
          : <Rentals openId={rentalId} onOpen={setRentalId} onCustomer={c => nav('customers', { c })} onGen={g => nav('generators', { g })} />}
      </Layout>
    </ToastProvider>)
}
