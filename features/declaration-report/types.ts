/**
 * Reporte público de la declaración (microservicio Procedures,
 * `apiType: "declaration_report"`).
 *
 * El cliente recibe por correo un enlace a `/reporte?t={token}`. El token es un
 * string AES cifrado (Base64 url-safe) generado por el backend: es la única
 * credencial del flujo, el front no lo interpreta y lo reenvía tal cual.
 */

/** Decimales de .NET: llegan como number, o como string cuando el clasificador los serializa. */
export type Money = number | string | null

/** Tope de `DeclarationReportCommentRequestDto.Comment` en el backend. */
export const REPORT_COMMENT_MAX_LENGTH = 500

/**
 * Días hábiles que el cliente tiene para autorizar o rebotar antes de que el worker
 * `UpdateExpiredClientReviewDeclarationsCommand` la pase sola a PorPresentar (11).
 * Espejo de `DeclarationClientReview:DaysToWaitForAction` del backend.
 */
export const CLIENT_REVIEW_CALENDAR_DAYS = 2

/** Estatus de `Declarations.StatusDeclaration` relevantes para este flujo. */
export const DECLARATION_STATUS = {
  SUBMITTED: 3,
  CLIENT_REVIEW: 9,
  CLIENT_REJECTED: 10,
  TO_SUBMIT: 11,
  IN_PROCESS: 15,
  /** Reabierta por el contador: se trabaja igual que En proceso, solo cambia el estatus que se pinta. */
  REOPENED: 17,
} as const

/** Desglose de un impuesto en "Si pagas hoy" (pesos enteros). */
export interface LatePaymentTax {
  tax: number
  update: number
  surcharges: number
  total: number
}

/** Estimado de actualización y recargos si se paga hoy; null cuando no aplica. */
export interface LatePayment {
  /** yyyy-MM-dd */
  paymentDate: string
  /** yyyy-MM-dd */
  dueDate: string
  updateFactor: number
  surchargeMonths: number
  surchargeRate: number
  isr: LatePaymentTax | null
  iva: LatePaymentTax | null
  totalTax: number
  totalUpdate: number
  totalSurcharges: number
  totalToPay: number
  warnings: string[]
}

/** Espejo de `DeclarationReportDto`. */
export interface DeclarationReport {
  declarationId: number
  rfc: string
  legalName: string | null
  fiscalYear: number
  periodValueId: number | null
  /** 1-12 en mensuales; null en bimestrales/anuales. */
  month: number | null
  /** Etiqueta lista para pintar: "Julio 2026". */
  periodLabel: string | null
  periodicityId: number | null
  periodicity: string | null
  taxRegimeId: number | null
  regimeSatCode: string | null
  regimeName: string | null
  /** Primera actividad económica activa del contribuyente en ese régimen. */
  activity: string | null
  activities: string[]
  statusId: number
  statusCode: string | null
  statusLabel: string | null
  /** true solo con statusId === 9: única situación en que los botones tienen efecto. */
  canAuthorize: boolean
  /** ISR a cargo del periodo, ya neto de retenciones. */
  isrCargo: Money
  /** ISR a cargo + IVA a cargo. */
  totalDeclaration: Money
  income: Money
  ivaFavor: Money
  ivaCargo: Money
  ivaIngresos: Money
  ivaGastos: Money
  ivaRetenido: Money
  isrRetenido: Money
  personalDeductions: Money
  /** 612 médico: servicios exentos de IVA; el IVA no se muestra. */
  ivaNoAplica?: boolean
  ivaNoAplicaActividad?: string | null
  /** `DeclarationSummary.RawIvaJson` deserializado. Sin tipar: cambia por régimen. */
  ivaDetail: unknown
  /** `DeclarationSummary.RawIsrJson` deserializado. Sin tipar: cambia por régimen. */
  isrDetail: unknown
  submittedAt: string | null
  /** Acuse del SAT (solo si ya se presentó); NO es el reporte de esta pantalla. */
  acknowledgmentPdfUrl: string | null
  latePayment?: LatePayment | null
}

/** Espejo de `DeclarationReportActionResultDto`. */
export interface DeclarationReportActionResult {
  declarationId: number
  statusId: number
  statusCode: string | null
  statusLabel: string | null
  /** false cuando la declaración ya estaba en el estatus destino. */
  changed: boolean
}

export interface DeclarationReportError {
  statusCode: number
  message: string
  /**
   * errorCode del backend (`extensions.errorCode` del ProblemDetails):
   * REPORT_TOKEN_INVALID | DECLARATION_NOT_FOUND | INVALID_STATUS_TRANSITION |
   * INVALID_REQUEST | UPDATE_FAILED.
   */
  code?: string
}

export type ReportRowFormat = 'money' | 'percent'
export type ReportRowEmphasis = 'normal' | 'sub' | 'total'
export type ReportRowTone = 'neutral' | 'positive' | 'negative'

/** Renglón del desglose, ya normalizado desde el JSON crudo del clasificador. */
export interface ReportDetailRow {
  label: string
  amount: Money
  format: ReportRowFormat
  emphasis: ReportRowEmphasis
  tone: ReportRowTone
}

/** Bloque del desglose (IVA, ISR, o un servicio del 625). */
export interface ReportDetailBlock {
  key: string
  title: string
  tag: string | null
  rows: ReportDetailRow[]
}
