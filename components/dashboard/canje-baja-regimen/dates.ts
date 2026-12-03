/**
 * Fecha del SAT sin hora ("2026-09-17"). `fmtDate` hace `new Date(iso)`, que interpreta una fecha sola como
 * medianoche UTC y en México la mostraría un día antes; aquí se arma el día calendario tal cual.
 */
export function fmtSatDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!m) return isoDate
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}
