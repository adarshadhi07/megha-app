// Pure helpers that turn report rows into Excel cells or CSV text (no browser needed, so they can be tested).
export type Kind = 'text' | 'date' | 'money' | 'num' | 'pct' | 'status'
export type Col = { key: string; label: string; kind?: Kind; sum?: boolean }
export type Row = Record<string, string | number | boolean | null>
const dmy = (d: string) => d.split('-').reverse().join('-')
const empty = (v: unknown) => v === null || v === undefined || v === ''

export function buildSheet(cols: Col[], rows: Row[]) {
  const head = cols.map(c => ({ value: c.label, fontWeight: 'bold' as const, backgroundColor: '#D9EAE8' }))
  const body = rows.map(r => cols.map(c => {
    const v = r[c.key]; if (empty(v)) return null
    if (c.kind === 'date') { const [y, m, d] = String(v).split('-').map(Number); return { value: new Date(Date.UTC(y, m - 1, d)), format: 'dd-mm-yyyy' } }
    if (c.kind === 'money') return { value: Number(v), format: '"₹"#,##0.00' }
    if (c.kind === 'pct') return { value: Number(v), format: '0.0"%"' }
    if (c.kind === 'num') return Number(v)
    return String(v)
  }))
  return [head, ...body]
}

export function toCsv(cols: Col[], rows: Row[]) {
  const q = (s: string) => '"' + s.replace(/"/g, '""') + '"'
  const cell = (c: Col, v: unknown) => empty(v) ? '' : c.kind === 'date' ? dmy(String(v)) : c.kind === 'money' ? Number(v).toFixed(2) : String(v)
  return '\ufeff' + [cols.map(c => q(c.label)), ...rows.map(r => cols.map(c => q(cell(c, r[c.key]))))].map(l => l.join(',')).join('\r\n')
}
