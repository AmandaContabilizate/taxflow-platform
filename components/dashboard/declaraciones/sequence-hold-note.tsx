'use client'

import { Lock } from 'lucide-react'
import type { SequenceHold } from '@/features/declarations/types'
import { useUrlState } from '../url-state'

/**
 * Motivo por el que una declaración está "En espera" (modo secuencial 612). El texto ya viene armado del back
 * (`sequenceHold.message`). Si la línea de captura del mes anterior venció sin pago, la única salida es comprar su
 * complementaria: con `allowBuyComplement` (vista del cliente, no la espejo de staff) se ofrece el atajo a "Mi plan".
 */
export function SequenceHoldNote({
  hold,
  allowBuyComplement = false,
}: {
  hold?: SequenceHold | null
  allowBuyComplement?: boolean
}) {
  const { setParams } = useUrlState()
  if (!hold) return null

  const overdue = hold.reason === 'PaymentOverdue'

  return (
    <div className="mt-1 flex items-start gap-1.5 text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
      <Lock size={12} className="mt-[3px] flex-shrink-0" aria-hidden />
      <span>
        {hold.message}
        {overdue && allowBuyComplement && (
          <>
            {' '}
            <button
              type="button"
              onClick={() => setParams({ s: 'plan', decl: null })}
              className="font-bold underline"
              style={{ color: 'var(--violet-ink)' }}
            >
              Ir a Mi plan
            </button>
          </>
        )}
      </span>
    </div>
  )
}
