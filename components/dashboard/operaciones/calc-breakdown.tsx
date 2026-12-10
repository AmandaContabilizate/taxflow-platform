'use client'

import type { ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MONO } from '../constants'

/** Una línea del desglose: `op` va antes del valor ("− $180.00"); `highlight` la resalta. */
export interface BreakdownRow {
  label: string
  value: string
  op?: '−' | '+' | '×' | '='
  highlight?: boolean
}

export interface BreakdownSpec {
  title: string
  rows: BreakdownRow[]
  /** Línea final ("= ISR a cargo"). */
  result?: { label: string; value: string }
  /** Texto libre debajo (fórmula aplicada, tramo, aclaraciones). */
  note?: string
}

// El tooltip es `bg-foreground text-background` (cambia con el tema): el resalte se
// deriva del color de texto en vez de fijar uno.
const HIGHLIGHT = 'color-mix(in srgb, currentColor 20%, transparent)'

/**
 * Subraya con puntos el contenido y, al pasar el cursor (o enfocarlo con teclado), muestra cómo se
 * obtuvo la cifra. Sin `spec` no envuelve nada: se puede usar siempre y decide el dato.
 */
export function BreakdownTooltip({
  spec,
  children,
  align = 'inherit',
}: {
  spec: BreakdownSpec | null | undefined
  children: ReactNode
  align?: 'inherit' | 'end'
}) {
  if (!spec) return <>{children}</>

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="cursor-help underline decoration-dotted underline-offset-4"
          style={align === 'end' ? { textAlign: 'right' } : undefined}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[340px] min-w-[240px] text-left">
        <div className="font-bold pb-1">{spec.title}</div>
        <div className="flex flex-col gap-0.5">
          {spec.rows.map((row, i) => (
            <div
              key={`${row.label}-${i}`}
              className={`flex items-baseline justify-between gap-4 rounded px-1.5 py-0.5 ${row.highlight ? 'font-bold' : ''}`}
              style={row.highlight ? { background: HIGHLIGHT } : undefined}
            >
              <span>{row.label}</span>
              <span className="whitespace-nowrap" style={MONO}>
                {row.op ? `${row.op} ` : ''}
                {row.value}
              </span>
            </div>
          ))}
        </div>
        {spec.result && (
          <div
            className="flex items-baseline justify-between gap-4 px-1.5 pt-1 mt-1 font-extrabold"
            style={{ borderTop: '1px solid color-mix(in srgb, currentColor 35%, transparent)' }}
          >
            <span>{spec.result.label}</span>
            <span className="whitespace-nowrap" style={MONO}>
              = {spec.result.value}
            </span>
          </div>
        )}
        {spec.note && <div className="pt-1.5 opacity-90 leading-snug">{spec.note}</div>}
      </TooltipContent>
    </Tooltip>
  )
}
