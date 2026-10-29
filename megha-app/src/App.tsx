import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { sb } from './supabase'
import Dashboard from './pages/Dashboard'
import Generators from './pages/Generators'
import Customers from './pages/Customers'
import GlobalSearch from './components/GlobalSearch'

type Profile = { name: string; role: 'owner' | 'staff'; can_reports: boolean; active: boolean }
const PAGES = { dashboard: 'Dashboard', generators: 'Generators', customers: 'Customers' } as const
type Page = keyof typeof PAGES
const inp = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw })
    if (error) setErr('Wrong email or password'); setBusy(false)
  }
  return (
    <div className="min-h-screen grid place-items-center bg-slate-100 p-4">
      <form onSubmit={go} className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-3">
        <h1 className="text-xl font-bold text-orange-700">Megha Generators</h1>
        <input className={inp} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
        <input className={inp} type="password" placeholder="Password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" required />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-orange-700 text-white py-2 font-semibold disabled:opacity-60">{busy ? 'Signing in…' : 'Log in'}</button>
      </form>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null), [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null), [page, setPage] = useState<Page>('dashboard'), [custId, setCustId] = useState<string | null>(null), [genQ, setGenQ] = useState('')
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    setProfile(null)
    if (session) sb.from('profiles').select('name,role,can_reports,active').eq('id', session.user.id).maybeSingle().then(({ data }) => setProfile(data as Profile | null))
  }, [session])
  if (!ready) return <p className="p-6 text-slate-500">Loading…</p>
  if (!session) return <Login />
  if (!profile) return <p className="p-6 text-slate-500">Loading your account… <button className="underline" onClick={() => sb.auth.signOut()}>Log out</button></p>
  if (!profile.active) return <p className="p-6">This login is switched off. Please contact the owner. <button className="underline" onClick={() => sb.auth.signOut()}>Log out</button></p>
  return (
    <div className="min-h-screen md:flex bg-slate-100 text-slate-900">
      <nav className="md:w-52 bg-white md:border-r border-b border-slate-200 p-3 flex md:block flex-wrap gap-1">
        <h1 className="w-full font-bold text-orange-700 px-2 mb-1 md:mb-4">Megha Generators</h1>
        {(Object.keys(PAGES) as Page[]).map(p => (
          <button key={p} onClick={() => { setPage(p); setCustId(null); setGenQ('') }} className={`md:block md:w-full text-left px-3 py-2 rounded-lg text-sm ${page === p ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50'}`}>{PAGES[p]}</button>
        ))}
        <button onClick={() => sb.auth.signOut()} className="md:block md:w-full text-left px-3 py-2 rounded-lg text-sm text-slate-500 hover:bg-slate-50">Logout ({profile.name})</button>
      </nav>
      <main className="flex-1 min-w-0 p-4">
        <GlobalSearch onPick={h => { if (h.kind === 'customer') { setCustId(h.id); setPage('customers') } else { setGenQ(h.id); setPage('generators') } }} />
        {page === 'dashboard' ? <Dashboard /> : page === 'generators' ? <Generators key={genQ} initialQ={genQ} /> : <Customers role={profile.role} openId={custId} onOpen={setCustId} />}</main>
    </div>
  )
}
