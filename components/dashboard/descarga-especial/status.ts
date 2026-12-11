import type { SpecialDownloadAttemptStatus, SpecialDownloadDetail } from '@/features/specialDownloads/types'
import type { BadgeKind } from '../ui'

export interface AttemptStatusUi {
  label: string
  kind: BadgeKind
  hint: string
}

export const ATTEMPT_STATUS_UI: Record<SpecialDownloadAttemptStatus, AttemptStatusUi> = {
  Awaiting: { label: 'En cola', kind: 'default', hint: 'Espera su turno para enviarse a Fispal.' },
  Enqueued: { label: 'En cola', kind: 'default', hint: 'Ya se asignó a un robot y está por arrancar.' },
  Running: { label: 'En ejecución', kind: 'sky', hint: 'Se está enviando la solicitud a Fispal.' },
  Completed: {
    label: 'Enviada a Fispal',
    kind: 'brand',
    hint: 'Fispal aceptó la solicitud. No confirma que la descarga ya haya terminado.',
  },
  Failed: { label: 'Reintentando', kind: 'amber', hint: 'Un intento falló; el sistema lo vuelve a intentar solo.' },
  Aborted: { label: 'Fallida', kind: 'danger', hint: 'Se agotaron los reintentos o el error no se puede recuperar.' },
}

export const NO_STATUS_UI: AttemptStatusUi = {
  label: 'Sin información',
  kind: 'default',
  hint: 'El sistema ya no conserva el intento de esta tarea.',
}

const SEVERITY: Record<SpecialDownloadAttemptStatus, number> = {
  Aborted: 5,
  Failed: 4,
  Running: 3,
  Enqueued: 2,
  Awaiting: 2,
  Completed: 1,
}

export function statusUi(status: SpecialDownloadAttemptStatus | null): AttemptStatusUi {
  return status ? ATTEMPT_STATUS_UI[status] : NO_STATUS_UI
}

export function overallStatus(details: SpecialDownloadDetail[]): AttemptStatusUi {
  let worst: SpecialDownloadAttemptStatus | null = null
  for (const d of details) {
    if (d.attemptStatus && (worst == null || SEVERITY[d.attemptStatus] > SEVERITY[worst])) worst = d.attemptStatus
  }
  return statusUi(worst)
}
