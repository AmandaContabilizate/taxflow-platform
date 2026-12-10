'use client'

import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { BreakdownSpec } from './calc-breakdown'
import { type Json, money, num, percent } from './calc-read'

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

/* -------------------------------------------------------------------------- */
/*  Desgloses para el hover ("cómo se calculó")                                */
/* -------------------------------------------------------------------------- */

/**
 * Tarifa del art. 113-E LISR para pagos mensuales: (límite superior de ingresos del mes, tasa).
 * Misma tabla que el clasificador (`app/domain/fiscal/tarifas/resico_art113e.py`, sin cambios desde
 * 2022). El JSON del 626 no trae los límites, así que el tramo se deriva aquí; si algún día
 * `ISR.lowerLimit/upperLimit` llegan en el JSON, tienen prioridad (ver `tramoResico`).
 */
export const TARIFA_RESICO_113E: ReadonlyArray<readonly [limite: number, tasa: number]> = [
  [25_000.0, 0.01],
  [50_000.0, 0.011],
  [83_333.33, 0.015],
  [208_333.33, 0.02],
  [3_500_000.0, 0.025],
]

export interface TramoResico {
  /** Límite inferior exclusivo del tramo (0 en el primero). */
  desde: number
  /** Límite superior inclusivo. */
  hasta: number
  tasa: number
}

/** Tramo de la tarifa que le toca a `ingresos` (último tramo si los rebasa, como el clasificador). */
export function tramoResico(ingresos: number, isr?: Json | null): TramoResico {
  const lower = num(isr ?? null, ['ISR.lowerLimit'])
  const upper = num(isr ?? null, ['ISR.upperLimit'])
  const tasaJson = num(isr ?? null, ['ISR.porcentage'])
  if (upper != null && tasaJson != null) return { desde: lower ?? 0, hasta: upper, tasa: tasaJson }

  let previo = 0
  for (const [limite, tasa] of TARIFA_RESICO_113E) {
    if (ingresos <= limite) return { desde: previo, hasta: limite, tasa }
    previo = limite
  }
  const [limite, tasa] = TARIFA_RESICO_113E[TARIFA_RESICO_113E.length - 1]
  return { desde: TARIFA_RESICO_113E[TARIFA_RESICO_113E.length - 2][0], hasta: limite, tasa }
}

const fmtMoney = (n: number | null) => (n == null ? '—' : money(n))

/**
 * "ISR a cargo" = causado [− pagos provisionales] − retenciones. El causado y las retenciones van
 * resaltados con su signo para que se vea qué se resta. Sirve a 626, 625 y 612.
 */
export function isrCargoBreakdown(d: {
  causado: number | null
  retenciones: number | null
  cargo: number | null
  /** Solo 612. */
  pagosPrevios?: number | null
  /** Solo 626: retenciones > causado. */
  sinSaldoAFavor?: boolean
}): BreakdownSpec | null {
  if (d.causado == null || d.retenciones == null) return null

  const rows: BreakdownSpec['rows'] = [{ label: 'ISR causado', value: fmtMoney(d.causado), highlight: true }]
  if (d.pagosPrevios != null) rows.push({ label: 'Pagos provisionales anteriores', value: fmtMoney(d.pagosPrevios), op: '−' })
  rows.push({ label: 'Retención de ISR', value: fmtMoney(d.retenciones), op: '−', highlight: true })

  const exceso = d.retenciones - d.causado
  return {
    title: 'Cómo se obtiene el ISR a cargo',
    rows,
    result: { label: 'ISR a cargo', value: fmtMoney(d.cargo) },
    note: d.sinSaldoAFavor
      ? `Las retenciones superan al ISR causado por ${money(exceso)}. ${ISR_626_SIN_SALDO_A_FAVOR} El ISR del mes se presenta en $0.00.`
      : undefined,
  }
}

/** "ISR causado" del 626 = ingresos del periodo × tasa del tramo de la tarifa. */
export function isrCausadoBreakdown626(d: {
  ingresos: number | null
  causado: number | null
  isr: Json | null
}): BreakdownSpec | null {
  if (d.ingresos == null || d.causado == null) return null
  const tramo = tramoResico(d.ingresos, d.isr)
  return {
    title: 'Cómo se obtiene el ISR causado',
    rows: [
      { label: 'Ingresos del periodo', value: fmtMoney(d.ingresos), highlight: true },
      { label: `Tasa del tramo`, value: percent(tramo.tasa), op: '×', highlight: true },
    ],
    result: { label: 'ISR causado', value: fmtMoney(d.causado) },
    note:
      `Tarifa RESICO (art. 113-E LISR): ingresos del mes de ${tramo.desde > 0 ? `más de ${money(tramo.desde)} y ` : ''}` +
      `hasta ${money(tramo.hasta)} → ${percent(tramo.tasa)}. ISR causado = ingresos × tasa.`,
  }
}

/** "Ingresos del periodo" del 626: bases por tasa de IVA + exentos, y cuántos CFDI las forman. */
export function ingresosBreakdown626(d: {
  iva: Json | null
  ingresos: number | null
  cfdis: number | null
}): BreakdownSpec | null {
  if (d.ingresos == null) return null
  const partes: Array<[label: string, key: string]> = [
    ['Gravados al 16%', 'subtotalIncome16'],
    ['Gravados al 8%', 'subtotalIncome8'],
    ['Gravados al 0%', 'subtotalIncome0'],
    ['Exentos', 'subtotalIncomeExento'],
  ]
  const rows: BreakdownSpec['rows'] = []
  for (const [label, key] of partes) {
    const v = num(d.iva, [key])
    if (v != null && v !== 0) rows.push({ label, value: fmtMoney(v), op: rows.length ? '+' : undefined })
  }
  const suma = rows.length
    ? partes.reduce((acc, [, key]) => acc + (num(d.iva, [key]) ?? 0), 0)
    : null
  // Ingresos capturados a mano: no están en las bases de IVA del JSON; la diferencia se muestra.
  const manual = suma != null ? Math.round((d.ingresos - suma) * 100) / 100 : null
  if (manual != null && Math.abs(manual) >= 0.01) {
    rows.push({ label: 'Diferencia no desglosada', value: fmtMoney(manual), op: '+' })
  }
  if (rows.length === 0) return null

  return {
    title: 'De qué se forman los ingresos',
    rows,
    result: { label: 'Ingresos del periodo', value: fmtMoney(d.ingresos) },
    note:
      d.cfdis == null
        ? undefined
        : `${d.cfdis} CFDI en el periodo. Solo cuentan los ingresos vigentes emitidos con régimen 626 (más los ingresos manuales capturados).`,
  }
}
