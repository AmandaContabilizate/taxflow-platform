import type { DeclarationPeriodInvoice } from '@/features/declarations/types'

export type SubTabRecalculo = 0 | 1

export type FiltrosRecalculo = {
  origen: '' | 'true' | 'false'
  tipo: string
  clasificada: '' | 'true' | 'false'
}

export const esRetencion = (i: DeclarationPeriodInvoice) => i.typeId === 'R'

export function particionarPorSubTab(invoices: DeclarationPeriodInvoice[]) {
  const retenciones: DeclarationPeriodInvoice[] = []
  const normales: DeclarationPeriodInvoice[] = []
  for (const i of invoices) (esRetencion(i) ? retenciones : normales).push(i)
  return { normales, retenciones }
}

// REQ-005 CA5: en Retenciones no aplica "Tipo de comprobante", igual que en Comprobantes.
export function filtrarPorSeleccion(
  list: DeclarationPeriodInvoice[],
  { origen, tipo, clasificada }: FiltrosRecalculo,
  subTab: SubTabRecalculo,
) {
  return list.filter((i) => {
    if (origen && i.isIssued !== (origen === 'true')) return false
    if (subTab === 0 && tipo && i.tipoComprobante !== Number(tipo)) return false
    const sinClasificar = i.isDeductible == null
    if (clasificada === 'true' && sinClasificar) return false
    if (clasificada === 'false' && !sinClasificar) return false
    return true
  })
}
