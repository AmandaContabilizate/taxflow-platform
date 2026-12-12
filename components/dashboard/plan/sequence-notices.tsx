'use client'

import { Lock, Info } from 'lucide-react'
import type { BlockedPlan } from '@/features/account/types'

/**
 * Avisos inline (ámbar) del modo secuencial 612 en el carrito. Sin Toaster: todo feedback va en el flujo.
 * Los textos salen de `sequenceCartNotices` (features/account/sequenceNotices.ts).
 */
export function SequenceNotices({ notices }: { notices: string[] }) {
  if (notices.length === 0) return null
  return (
    <>
      {notices.map((text) => (
        <div
          key={text}
          role="note"
          className="flex items-start gap-2 text-[12.5px] font-semibold px-3 py-2 rounded-xl leading-snug"
          style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)' }}
        >
          <Info size={14} className="flex-shrink-0 mt-0.5" />
          <span>{text}</span>
        </div>
      ))}
    </>
  )
}

/**
 * Planes a futuro que hoy no se pueden comprar, con el motivo. Se muestran en vez de ocultarse para que el
 * cliente entienda por qué no aparece su plan (backend: `blockedFuturePlans`).
 */
export function BlockedPlans({ items }: { items: BlockedPlan[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-2" data-testid="blocked-plans">
      {items.map(({ plan, reason }) => (
        <div
          key={plan.id}
          className="rounded-2xl p-3.5 flex items-start gap-3"
          style={{ background: 'var(--card-muted)', border: '1.5px dashed var(--border-strong)' }}
        >
          <Lock size={15} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--ink-500)' }} />
          <div className="min-w-0">
            <div className="font-bold text-[13.5px] leading-snug" style={{ color: 'var(--ink-700)' }}>
              {plan.name}
            </div>
            <div className="text-[12px] mt-1 leading-snug" style={{ color: 'var(--ink-500)' }}>
              {reason}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
