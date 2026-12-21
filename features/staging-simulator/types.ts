/**
 * Simulador de STG (api/staging-simulator, Procedures). Fabrica en la base las evidencias que normalmente salen
 * del SAT —acuse leído, línea de captura, pago, comprobante— para probar el modo secuencial 612 y los adeudos sin
 * presentar nada. Solo existe en STG: en Producción el backend responde 404.
 */

export type StripeMode = 'test' | 'live' | 'unknown'

/** Ambiente y a qué le pega de verdad cada cosa. */
export interface StagingSimulatorStatus {
  enabled: boolean
  /** Por qué quedó apagado aunque la bandera esté en true (ambiente Production o cadena SQL con "prod"). */
  disabledReason: string | null
  environmentName: string
  /** Solo el nombre de la base. */
  database: string | null
  stripeMode: StripeMode
  scraperHost: string | null
  /** El host del scraper dice "prod": una tarea encolada aquí le pegaría al SAT real. */
  scraperLooksLikeProduction: boolean
  syntheticRfcEnabled: boolean
  emailRedirected: boolean
  sequenceEnabled: boolean
  sequenceReleaseEnabled: boolean
  sequenceWatcherEnabled: boolean
}

export type SequenceChoice = 'Sequential' | 'AllAtOnce'

export interface SimulatedGate {
  canAdvance: boolean
  /** Nombre de `SequenceBlockReason`; null si puede avanzar. */
  reason: string | null
  blockingFiscalYear: number | null
  blockingMonth: number | null
  blockingDeclarationId: number | null
  choice: SequenceChoice | null
}

export interface SimulatedHold {
  reason: string
  message: string
  blockingDeclarationId: number | null
  blockingFiscalYear: number | null
  blockingMonth: number | null
}

export interface SimulatedDeclaration {
  id: number
  fiscalYear: number
  month: number
  taxRegimeId: number | null
  complementNumber: number
  isCurrent: boolean
  statusId: number
  statusLabel: string
  /** 0 no verificado, 1 pagada, 2 no pagada. */
  paymentStatus: number
  operationNumber: string | null
  /** La presentación/pago de la fila los fabricó el simulador (se puede revertir). */
  simulated: boolean
  acknowledgmentRead: boolean
  acknowledgmentFailed: boolean
  hadBalanceDue: boolean
  /** El acuse leído trae las cifras del ISR (acuse completo); sin ellas es el de recibo corto. */
  acknowledgmentHasIsrFigures: boolean
  /** yyyy-MM-dd */
  paymentLineValidUntil: string | null
  gate: SimulatedGate | null
  hold: SimulatedHold | null
}

export interface SimulatedTaxpayer {
  taxpayerId: number
  rfc: string
  legalName: string | null
  declarations: SimulatedDeclaration[]
}

export interface SimulatePresentationInput {
  /** Saldo a pagar del acuse; 0 = sin saldo (sin línea de captura). */
  amountDue: number
  amountInFavor: number
  /** Vigencia de la línea de captura en días desde hoy (negativo = ya vencida). */
  captureLineValidDays: number
  /** false = el acuse queda como lectura fallida. */
  acknowledgmentReadable: boolean
  /** Presentada por fuera de la plataforma. */
  external: boolean
  /** false = acuse de recibo corto del robot (sin cifras del ISR): el mes siguiente espera el acuse completo. */
  isrFiguresIncluded: boolean
}

export interface SimulationResult {
  declarationId: number
  statusId: number
  paymentStatus: number
  message: string
  releasedDeclarationIds: number[]
}

export interface SequenceReleaseSummary {
  dryRun: boolean
  candidates: number
  chains: number
  released: number
  lostRace: number
  errors: number
  partial: boolean
  stillBlockedByReason: Record<string, number>
  releasedIds: number[]
}

export interface SequenceWatcherSummary {
  dryRun: boolean
  enabled: boolean
  chains: number
  readyToRelease: number
  declScrapes: number
  paymentChecks: number
  acknowledgmentReads: number
  alreadyQueuedOrCooling: number
  notApplicable: number
  errors: number
  partial: boolean
  byReason: Record<string, number>
  enqueued: number
}

export interface StagingSimulatorError {
  statusCode: number
  message: string
  code?: string
}
