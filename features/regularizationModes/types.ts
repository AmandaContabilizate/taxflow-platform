/**
 * Espejo de los DTOs del modo de regularización 612 que ve y cambia SAC (`api/regularization-modes`, Procedures).
 * La primera decisión es del contribuyente; aquí solo se cambia una elección ya hecha.
 */

export type RegularizationModeName = 'Sequential' | 'AllAtOnce'

export interface RegularizationModesError {
  statusCode: number
  message: string
  code?: string
}

/** Una venta y régimen con elección: modo vigente y cuántos meses hay en cada situación. */
export interface RegularizationModeItem {
  choiceId: number
  saleId: number
  taxpayerId: number
  rfc: string
  legalName: string | null
  taxRegimeId: number
  taxRegimeName: string
  mode: RegularizationModeName
  chosenAt: string
  changedAt: string | null
  changedByName: string | null
  changes: number
  months: number
  /** En 20 "En espera". */
  onHold: number
  /** En 15, 9, 10 u 11: se están trabajando. */
  inFlight: number
  presented: number
}

export interface RegularizationModePage {
  items: RegularizationModeItem[]
  total: number
  page: number
  pageSize: number
}

export interface HeldMonth {
  declarationId: number
  fiscalYear: number
  month: number
}

/** Ventas con meses en espera cuyo cliente todavía no eligió: NO se están ejecutando. */
export interface PendingChoice {
  saleId: number
  taxpayerId: number
  rfc: string
  legalName: string | null
  taxRegimeId: number
  taxRegimeName: string
  saleDate: string | null
  waitingSince: string | null
  waitingDays: number
  months: HeldMonth[]
}

export type ModeChangeAction = 'Hold' | 'Release' | 'AlreadyOnHold' | 'Presented' | 'Blocked' | 'NotAffected'

export interface ModeChangeMonth {
  declarationId: number
  fiscalYear: number
  month: number
  statusId: number
  action: ModeChangeAction
  /** PostingInProgress | PostingSent | Sending | StatusChanged (solo con action = Blocked). */
  note: string | null
}

export interface ModeChangeImpact {
  saleId: number
  taxpayerId: number
  rfc: string
  taxRegimeId: number
  currentMode: RegularizationModeName
  targetMode: RegularizationModeName
  toHold: number
  toRelease: number
  alreadyOnHold: number
  presented: number
  blocked: number
  notAffected: number
  months: ModeChangeMonth[]
}

export interface ModeChangeResult {
  changeId: number
  fromMode: RegularizationModeName
  toMode: RegularizationModeName
  heldCount: number
  releasedCount: number
  skippedCount: number
  impact: ModeChangeImpact
  /** Se mandó el correo al cliente con el cambio y su porqué (solo si el back lo informa). */
  clientNotified?: boolean
}

export interface ModeChangeEntry {
  id: number
  fromMode: RegularizationModeName
  toMode: RegularizationModeName
  reason: string
  heldCount: number
  releasedCount: number
  skippedCount: number
  changedAt: string
  changedBy: string
  changedByName: string | null
}

export interface ModeHistory {
  saleId: number
  taxRegimeId: number
  currentMode: RegularizationModeName
  /** El modo que eligió el contribuyente (antes del primer cambio). */
  originalMode: RegularizationModeName
  chosenAt: string
  changes: ModeChangeEntry[]
}
