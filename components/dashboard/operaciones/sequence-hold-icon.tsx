'use client'

import { Hourglass } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { SequenceHold } from '@/features/declarations/types'

/** Dónde se destraba cada motivo, para el staff (el texto del cliente no lo dice). */
const STAFF_HINT: Record<string, string> = {
  WaitingPaymentEvidence:
    'Sube el comprobante de pago en "Comprobantes SAT" de la declaración que la bloquea (periodos ≤2024).',
  AcknowledgmentUnreadable: 'Revisa el acuse de la declaración que la bloquea y súbelo de nuevo si hace falta.',
  PaymentOverdue: 'El cliente debe comprar la complementaria de ese periodo; no hay forma de saltarse la espera.',
  NoChoice: 'Esperando que el contribuyente elija "esperar" o "de golpe"; el staff no elige por él.',
}

/**
 * ⌛ junto al estatus de una declaración "En espera" (20, modo secuencial 612). El tooltip dice por qué espera y, si
 * aplica, cuál es la declaración que la bloquea. Mismo molde que `PostingReadinessIcon`.
 */
export function SequenceHoldIcon({ hold }: { hold?: SequenceHold | null }) {
  if (!hold) return null

  const hint = STAFF_HINT[hold.reason]

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label="En espera por el modo secuencial"
          className="inline-flex items-center cursor-help align-middle ml-1.5"
        >
          <Hourglass size={16} style={{ color: 'var(--amber)' }} />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[340px] text-left">
        <div className="py-0.5">
          <div className="font-bold">Modo secuencial (612)</div>
          <div>{hold.message}</div>
          {hold.blockingDeclarationId != null && (
            <div className="mt-1">Declaración que la bloquea: #{hold.blockingDeclarationId}</div>
          )}
          {hint && <div className="mt-1">{hint}</div>}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
