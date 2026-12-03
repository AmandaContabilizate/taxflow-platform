/**
 * Espejo de los DTOs del canje de SAC por baja de régimen (`api/regime-cancellations`, Procedures).
 * Una declaración en estatus 18 respaldada por un paquete pagado es un crédito que se le debe al
 * cliente hasta que SAC lo canjea (una sola vez).
 */

/** `Catalogs.RegimeCancellationRedemptionType`. */
export const REDEMPTION_TYPE = {
  REFUND: 1,
  OTHER_REGIME: 2,
  EXTRA_PROCEDURE: 3,
  REGULARIZATION: 4,
  COMPLEMENTARY: 5,
} as const

export type RegimeCancellationStatusFilter = 'pending' | 'redeemed' | 'all'

export interface RegimeCancellationsError {
  statusCode: number
  message: string
  code?: string
}

/** Fila del maestro: un contribuyente con créditos cancelados por baja de régimen. */
export interface RegimeCancellationTaxpayer {
  taxpayerId: number
  rfc: string | null
  legalName: string | null
  ownerEmail: string | null
  ownerFullName: string | null
  pendingCount: number
  redeemedCount: number
  /** Cuándo el sistema detectó la baja (no es la fecha de la baja). */
  oldestPendingCancelledAt: string | null
  /** Baja más antigua ante el SAT entre los regímenes con crédito pendiente (fecha sin hora, yyyy-MM-dd). */
  oldestPendingRegimeEndDate: string | null
  pendingRegimeSatCodes: string[]
}

export interface RegimeCancellationTaxpayersPage {
  items: RegimeCancellationTaxpayer[]
  total: number
  page: number
  pageSize: number
  pendingTaxpayers: number
  redeemedTaxpayers: number
}

export interface RegimeCancellationRedemption {
  id: number
  redemptionTypeId: number
  redemptionTypeCode: string
  redemptionTypeDescription: string
  newDeclarationId: number | null
  newDeclarationTaxRegimeSatCode: string | null
  newDeclarationFiscalYear: number | null
  newDeclarationPeriodValueId: number | null
  newDeclarationComplementNumber: number | null
  refundAmount: number | null
  externalReference: string | null
  note: string | null
  createdAt: string
  createdByEmail: string | null
}

/** Un crédito (declaración en 18) del contribuyente. */
export interface RegimeCancellationItem {
  declarationId: number
  fiscalYear: number
  periodValueId: number
  month: number
  taxRegimeId: number | null
  taxRegimeSatCode: string | null
  taxRegimeName: string | null
  taxpayerId: number
  saleId: number
  saleItemId: number
  packageAmount: number
  packageCredits: number
  /** Cuándo el sistema detectó la baja y canceló (no es la fecha de la baja). */
  cancelledAt: string | null
  cancellationNote: string | null
  isRedeemed: boolean
  redemption: RegimeCancellationRedemption | null
  /** Fecha de la baja del régimen ante el SAT (fecha sin hora, yyyy-MM-dd). */
  regimeEndDate: string | null
}

export interface RegimeCancellationsPage {
  items: RegimeCancellationItem[]
  total: number
  pendingTotal: number
  redeemedTotal: number
}

export interface RegimeCancellationMonthOption {
  fiscalYear: number
  month: number
  /** 2 = otro régimen / mes por vencer; 4 = regularización (mes vencido). Lo fija el back. */
  redemptionTypeId: number
  isOverdue: boolean
}

export interface RegimeCancellationRegimeOption {
  taxRegimeId: number
  satCode: string | null
  name: string | null
  isCancelledRegime: boolean
  months: RegimeCancellationMonthOption[]
}

export interface RegimeCancellationComplementTarget {
  declarationId: number
  fiscalYear: number
  periodValueId: number | null
  taxRegimeId: number | null
  taxRegimeSatCode: string | null
  complementNumber: number
  statusId: number
}

/** Lo que el back aceptará hoy para canjear esa declaración. */
export interface RegimeCancellationOptions {
  declarationId: number
  taxpayerId: number
  cancelledFiscalYear: number
  cancelledMonth: number
  cancelledRegimeId: number | null
  cancelledBeforeRegimeStart: boolean
  packageAmount: number
  packageCredits: number
  suggestedRefundAmount: number
  regimes: RegimeCancellationRegimeOption[]
  complementTargets: RegimeCancellationComplementTarget[]
}

export interface RedeemRegimeCancellationResult {
  redemptionId: number
  cancelledDeclarationId: number
  redemptionTypeId: number
  newDeclarationId: number | null
}
