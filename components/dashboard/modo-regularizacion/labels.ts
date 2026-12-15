import type { ModeChangeAction, RegularizationModeName } from '@/features/regularizationModes/types'

export const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

export const monthLabel = (year: number, month: number) => `${MONTHS[month - 1] ?? month} ${year}`

export const MODE_LABEL: Record<RegularizationModeName, string> = {
  Sequential: 'Esperar (mes por mes)',
  AllAtOnce: 'De golpe',
}

/** El modo al que se cambiaría desde `mode`. */
export const otherMode = (mode: RegularizationModeName): RegularizationModeName =>
  mode === 'Sequential' ? 'AllAtOnce' : 'Sequential'

/** Estatus de declaración que pueden aparecer en la vista previa (Catalogs.StatusDeclaration). */
export const STATUS_LABEL: Record<number, string> = {
  3: 'Presentada',
  5: 'Presentada (manual)',
  6: 'Enviando al SAT',
  7: 'Presentada (periodo previo)',
  8: 'Presentada (externa)',
  9: 'En revisión del cliente',
  10: 'Rebotada por el cliente',
  11: 'Por presentar',
  14: 'No presentada',
  15: 'En proceso',
  17: 'Reabierta',
  20: 'En espera',
}

export const ACTION_LABEL: Record<ModeChangeAction, string> = {
  Hold: 'Se frena (vuelve a espera)',
  Release: 'Deja de esperar',
  AlreadyOnHold: 'Ya está en espera',
  Presented: 'Ya presentada',
  Blocked: 'No se puede frenar',
  NotAffected: 'Sin cambio',
}

export const NOTE_LABEL: Record<string, string> = {
  PostingInProgress: 'El robot ya la está presentando',
  PostingSent: 'El robot ya la presentó y espera el acuse',
  Sending: 'Se está enviando al SAT',
  StatusChanged: 'Cambió de estatus mientras se aplicaba el cambio',
}

/**
 * Por qué importa el orden de las declaraciones. Va en las ventanas de AMBOS sentidos y en el correo al cliente
 * (mismo texto que el backend): sin los meses anteriores no hay IVA ni ISR acumulado correctos.
 */
export const WHY_PREVIOUS_MONTHS =
  'Para calcular el IVA (saldos a favor) y el ISR acumulado de cada mes se necesitan las declaraciones de los meses anteriores. ' +
  'Sin esos datos la declaración puede salir errónea, y eso genera problemas con el SAT y un gasto extra por pagar declaraciones complementarias.'

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
