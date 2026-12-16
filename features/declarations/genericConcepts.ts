import type { ClientDeclarationInvoice } from './types'

export const UMBRAL_CONCEPTOS_GENERICOS = 5

// Estatus 4, 15, 16 y 17 (REQ-025): intervención manual, en proceso, en proceso Legacy y reabierta.
const ESTATUS_CON_AVISO = new Set(['IntervencionManual', 'EnProceso', 'DelegatedLegacy', 'Reopened'])

export function debeAvisarGenericos(
  invoices: Pick<ClientDeclarationInvoice, 'genericConceptCount'>[],
  statusCode: string | null | undefined,
): boolean {
  if (!statusCode || !ESTATUS_CON_AVISO.has(statusCode)) return false
  const total = invoices.reduce((sum, inv) => sum + (inv.genericConceptCount ?? 0), 0)
  return total >= UMBRAL_CONCEPTOS_GENERICOS
}
