import { createClient } from '@supabase/supabase-js'
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const dmy = (d?: string | null) => (d ? d.split('-').reverse().join('-') : '—')
export const inr = (n: number | string | null | undefined) => '₹' + (Number(n) || 0).toLocaleString('en-IN')
