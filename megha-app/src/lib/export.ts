import { buildSheet, toCsv, type Col, type Row } from './sheet'

const widths = (cols: Col[]) => cols.map(c => ({ width: c.kind === 'date' ? 13 : c.kind === 'money' ? 16 : Math.max(12, Math.min(34, c.label.length + 6)) }))
export const exportExcel = async (name: string, cols: Col[], rows: Row[]) =>
  (await import('write-excel-file/browser')).default(buildSheet(cols, rows) as never, { columns: widths(cols), stickyRowsCount: 1 } as never).toFile(`${name}.xlsx`)
export function exportCsv(name: string, cols: Col[], rows: Row[]) {
  const url = URL.createObjectURL(new Blob([toCsv(cols, rows)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = `${name}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
