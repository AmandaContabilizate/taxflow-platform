// Tips fiscales al cliente por régimen (spec-tips-fiscales §6). Espejo de Features/Tips/TipDtos.cs en Procedures.

export type TipKind = 1 | 2 | 3 | 4 // Fijo · Ausencia · Hallazgo · Comparativo
export type TipCategory = 1 | 2 | 3 | 4 // Deducciones · Cumplimiento · Ingresos · Facturación
export type TipSeverity = 1 | 2 | 3 // Info · Recomendación · Alerta
export type TaxpayerTipStatus = 1 | 2 | 3 // Vigente · Resuelto · Descartado

export const TIP_KIND_LABEL: Record<TipKind, string> = { 1: 'Fijo', 2: 'Ausencia', 3: 'Hallazgo', 4: 'Comparativo' }
export const TIP_CATEGORY_LABEL: Record<TipCategory, string> = {
  1: 'Deducciones',
  2: 'Cumplimiento',
  3: 'Ingresos',
  4: 'Facturación',
}
export const TIP_SEVERITY_LABEL: Record<TipSeverity, string> = { 1: 'Info', 2: 'Recomendación', 3: 'Alerta' }
export const TIP_STATUS_LABEL: Record<TaxpayerTipStatus, string> = { 1: 'Vigente', 2: 'Resuelto', 3: 'Descartado' }

export interface TipCfdi {
  uuid: string
  emisor: string | null
  rfc: string | null
  serie: string | null
  folio: string | null
  fecha: string
  total: number
  formaPago: string | null
  metodoPago: string | null
  usoCfdi: string | null
  emitida: boolean
}

/** PayloadJson del tip: lo que sustenta el texto (foto del momento de la evaluación). */
export interface TipPayload {
  cfdis?: TipCfdi[]
  plataformas?: string[]
  categorias?: string[]
  periodos?: string[]
  lineas?: string[]
  huecos?: Record<string, string>
}

export interface TaxpayerTip {
  id: number
  tipCatalogId: number
  code: string
  kind: TipKind
  category: TipCategory
  severity: TipSeverity
  title: string
  text: string
  actionLabel: string | null
  actionScreen: string | null
  periodKey: string
  status: TaxpayerTipStatus
  firstSeenAt: string
  lastEvaluatedAt: string
  dismissedAt: string | null
  payload: TipPayload | null
}

export interface TipCatalogRegime {
  taxRegimeId: number
  satCode: string
  /** 0 todos · 1 Terrestre · 2 Hospedaje · 3 Enajenación (solo 625). */
  platformKind: 0 | 1 | 2 | 3
}

export interface TipCatalogRule {
  id: number
  ruleType: string
  paramsJson: string
}

export interface TipCatalogItem {
  id: number
  code: string
  kind: TipKind
  category: TipCategory
  severity: TipSeverity
  title: string
  template: string
  actionLabel: string | null
  actionScreen: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string | null
  regimes: TipCatalogRegime[]
  rules: TipCatalogRule[]
  activeTaxpayers: number
}

export interface SaveTipCatalogInput {
  id?: number | null
  code: string
  kind: TipKind
  category: TipCategory
  severity: TipSeverity
  title: string
  template: string
  actionLabel: string | null
  actionScreen: string | null
  sortOrder: number
  isActive: boolean
  regimes: { satCode: string; platformKind: 0 | 1 | 2 | 3 }[]
  rules: { ruleType: string; paramsJson: string }[]
}

export interface TipCatalogOptions {
  regimes: { id: number; satCode: string; name: string }[]
  ruleTypes: string[]
  categories: string[]
  screens: string[]
  placeholders: string[]
}

export interface TipEvaluationResult {
  taxpayerId: number
  regimes: string[]
  platformKinds: number[]
  windowMonths: string[]
  evaluated: number
  skipped: number
  vigentes: number
  nuevos: number
  resueltos: number
  notified: boolean
  vigentesCodes: string[]
}

export interface TipsError {
  statusCode: number
  errorCode?: string
  message: string
}

export const PLATFORM_KIND_LABEL: Record<0 | 1 | 2 | 3, string> = {
  0: 'Todos',
  1: 'Transporte terrestre',
  2: 'Hospedaje',
  3: 'Enajenación',
}

/** Qué significa cada tipo de regla, para el formulario del catálogo. */
export const RULE_TYPE_HINT: Record<string, string> = {
  Siempre: 'Recordatorio fijo: siempre se muestra al régimen.',
  DiaDelMes: 'Fijo mensual: se muestra desde el día "desde" hasta fin de mes.',
  AusenciaCategoria: 'No hay CFDIs recibidos de esas categorías del clasificador en los últimos "meses". "modo":"alguna" = falta al menos una.',
  AusenciaClaveProdServ: 'No hay conceptos con esas claves ProdServ (por prefijo) en los últimos "meses".',
  HallazgoFormaPago: 'Hay CFDIs de esas categorías pagados con esas formas de pago (01 efectivo).',
  HallazgoPpdSinComplemento: 'CFDIs PPD sin complemento de pago que los cubra. "emitidos":true revisa los que emitió el cliente.',
  HallazgoCanceladas: 'Facturas emitidas canceladas de importe alto sin sustituta vigente.',
  HallazgoNoDeducibles: 'Al menos "minCfdis" recibidos no deducibles o de esas categorías.',
  HallazgoPlataformas: 'Constancias de retención de al menos "min" plataformas distintas.',
  HallazgoPlataformaSinCfdiComision: 'Hay constancia de una plataforma pero ningún CFDI recibido de ella.',
  HallazgoUsoCfdi: 'CFDIs de esas categorías con uso distinto a "usoEsperado".',
  HallazgoRetencionPersonaMoral: 'Facturas emitidas a persona moral (RFC de 12) sin retención de ISR.',
  HallazgoDeclaracionesPendientes: 'Al menos "min" declaraciones en esos estatus (14 no presentada, 1 pendiente de pago).',
  HallazgoEfirma: 'Sin e.Firma vigente o vence en menos de "diasAviso" días.',
  HallazgoRetencionesPlataformaEnRegimen: 'Hay constancias de retención de plataformas en el año (RESICO).',
  ComparativoTopeAnual: 'Ingresos del año ≥ "pctAviso" × "tope".',
  InvoicingWarnings: 'El clasificador reportó diferencias plataforma vs facturado ≥ "minDiferencia".',
  TipsVigentes: 'Se activa si alguno de los tips en "codes" está vigente.',
  ComparativoIngresosVsGastos: 'Fase 2: todavía no se evalúa.',
  ComparativoVentasVsCompras: 'Fase 2: todavía no se evalúa.',
}
