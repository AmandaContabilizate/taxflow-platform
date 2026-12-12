'use client'

import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { type Json, num } from './calc-read'

/**
 * RESICO PF (626), art. 113-E LISR: el ISR mensual nunca da saldo a favor. Si las retenciones
 * superan al causado, el ISR del mes se presenta en 0 y el excedente solo se acredita en la anual.
 */
export const ISR_626_SIN_SALDO_A_FAVOR = 'En tu régimen no se presenta saldo a favor.'

export interface Isr626 {
  causado: number | null
  retenciones: number | null
  /** Nunca negativo. */
  cargo: number | null
  /** Retenciones > causado: el ISR del mes es 0 y no hay saldo a favor que presentar. */
  sinSaldoAFavor: boolean
}

/**
 * Lee el ISR del 626 desde el JSON del cálculo y lo netea aquí en vez de confiar en
 * `ISR.retentionToPay`: las filas calculadas antes del 8-dic-2026 lo guardaron como
 * abs(causado − retenido) (ej. decl 509188: 144 − 180 → "a cargo 36").
 * Sin causado o sin retenciones no hay nada que netear y se usa lo guardado.
 */
export function readIsr626(isr: Json | null): Isr626 {
  const causado = num(isr, ['ISR.taxeBeforeRetentions'])
  const retenciones = num(isr, ['ISR.isrRetentions'])
  if (causado == null || retenciones == null) {
    return { causado, retenciones, cargo: num(isr, ['ISR.retentionToPay']), sinSaldoAFavor: false }
  }
  // Centavos: el JSON trae 6 decimales y la comparación debe coincidir con lo que se ve en pantalla.
  const neto = Math.round((causado - retenciones) * 100) / 100
  return { causado, retenciones, cargo: Math.max(neto, 0), sinSaldoAFavor: neto < 0 }
}

/** Ícono ⓘ con tooltip; mismo patrón que PostingReadinessIcon. */
export function InfoHint({ text, label = 'Información' }: { text: string; label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={label}
          className="inline-flex items-center cursor-help align-middle ml-1.5"
        >
          <Info size={14} style={{ color: 'var(--sky)' }} />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[300px] text-left">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}
