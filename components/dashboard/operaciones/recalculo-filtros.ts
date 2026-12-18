import type { DeclarationPeriodInvoice } from '@/features/declarations/types'
import { sumaIvaSinPpd } from './iva-filas'

export type SubTabRecalculo = 0 | 1

export type FiltrosRecalculo = {
  origen: '' | 'true' | 'false'
  tipo: string
  clasificada: '' | 'true' | 'false' | 'deduccion'
}

// Clasificaciones 15 a 23; el prefijo del nombre solo respalda si la fila no trae el id.
const esDeduccionPersonal = (i: DeclarationPeriodInvoice) =>
  i.classificationId != null
    ? i.classificationId >= 15 && i.classificationId <= 23
    : Boolean(i.classification?.startsWith('Deducción personal'))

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
    if (clasificada === 'deduccion' && !esDeduccionPersonal(i)) return false
    return true
  })
}

export function totalesRecalculo(list: DeclarationPeriodInvoice[]) {
  const sum = (items: DeclarationPeriodInvoice[]) => ({
    count: items.length,
    subTotal: items.reduce((acc, i) => acc + (i.subTotal ?? 0), 0),
    iva: sumaIvaSinPpd(items, (i) => i.tipoComprobante === 1),
    total: items.reduce((acc, i) => acc + (Number.isFinite(i.total) ? i.total : 0), 0),
  })
  const computables = list.filter(
    (i) => !i.isOtherRegime && !i.isPpdWithoutComplement && !i.requiresRegimeAssignment,
  )
  return {
    clasificadas: sum(computables.filter((i) => i.isDeductible != null)),
    sinClasificar: sum(computables.filter((i) => i.isDeductible == null)),
    conjunto: sum(computables),
    otroRegimen: sum(list.filter((i) => i.isOtherRegime)),
    sinRegimen: sum(list.filter((i) => i.requiresRegimeAssignment)),
  }
}
